/**
 * Toshihiko - Query class
 * Toshihiko - 查询类
 * 
 * 提供链式查询构建器，支持 where、fields、limit、order 等操作
 * Provides a chainable query builder supporting where, fields, limit, order, etc.
 */

import _ from "lodash";

import { promisify } from "./util/common";
import { Yukari } from "./yukari";
import { ObjStatic, ResultCallback, FindOptions, PromisifiedCallback, DatabaseConnection, IfError } from "./types";
import type { ToshihikoModel } from "./model";
import type { Toshihiko } from "./toshihiko";
import type { BaseAdapter } from "./adapters/base";
import type { CacheInstance } from "./types";
import type { ToshihikoField } from "./field";

/** 支持的字段级操作符 / Supported field-level operators */
const FIELD_OPERATORS = new Set([
    "$eq", "===", "$neq", "!==",
    "$lt", "<", "$gt", ">",
    "$lte", "<=", "$gte", ">=",
    "$like", "$in", "$between",
    "$and", "$or",
]);

/**
 * 校验单个值是否符合字段类型 / Validate whether a single value matches the field type
 * @param field 字段对象 / Field object
 * @param value 待校验的值 / Value to validate
 * @param fieldName 字段名（用于报错）/ Field name (for error message)
 * @param operator 操作符（用于报错）/ Operator (for error message)
 */
function validateFieldValue(field: ToshihikoField, value: unknown, fieldName: string, operator?: string): void {
    // null 仅在 allowNull 时允许 / null is only allowed when allowNull is true
    if (value === null) {
        if (!field.allowNull) {
            throw new Error(
                `Field "${fieldName}" does not allow null value` +
                (operator ? ` in operator "${operator}"` : "") + "."
            );
        }
        return;
    }

    const typeName: string = field.type.name;

    switch (typeName) {
        case "Integer":
        case "Float": {
            if (typeof value !== "number" || Number.isNaN(value)) {
                throw new Error(
                    `Field "${fieldName}" expects type "number" (${typeName})` +
                    (operator ? ` in operator "${operator}"` : "") +
                    `, but got ${typeof value === "number" ? "NaN" : `${typeof value} (${JSON.stringify(value)})`}.`
                );
            }
            if (typeName === "Integer" && !Number.isInteger(value)) {
                throw new Error(
                    `Field "${fieldName}" expects an integer` +
                    (operator ? ` in operator "${operator}"` : "") +
                    `, but got float ${value}.`
                );
            }
            break;
        }
        case "String":
        case "_String": {
            if (typeof value !== "string") {
                throw new Error(
                    `Field "${fieldName}" expects type "string"` +
                    (operator ? ` in operator "${operator}"` : "") +
                    `, but got ${typeof value} (${JSON.stringify(value)}).`
                );
            }
            break;
        }
        case "_Boolean": {
            if (typeof value !== "boolean" && value !== 0 && value !== 1) {
                throw new Error(
                    `Field "${fieldName}" expects type "boolean" (or 0/1)` +
                    (operator ? ` in operator "${operator}"` : "") +
                    `, but got ${typeof value} (${JSON.stringify(value)}).`
                );
            }
            break;
        }
        case "Datetime": {
            if (!(value instanceof Date) && typeof value !== "string" && typeof value !== "number") {
                throw new Error(
                    `Field "${fieldName}" expects type "Date", "string" or "number"` +
                    (operator ? ` in operator "${operator}"` : "") +
                    `, but got ${typeof value} (${JSON.stringify(value)}).`
                );
            }
            break;
        }
        // Json 和其他类型不做严格校验 / Json and other types are not strictly validated
        default:
            break;
    }
}

/**
 * 校验字段级条件 / Validate field-level condition
 * @param model 模型实例 / Model instance
 * @param propertyKey class 属性名 / Class property name
 * @param condition 条件值 / Condition value
 */
function validateFieldCondition(model: ToshihikoModel, propertyKey: string, condition: unknown): void {
    // 优先查找 class 属性名映射，回退到字段名映射（兼容旧版 API）
    // Prefer class property name map, fallback to field name map (backward compatible)
    const field = model.propertyNamesMap[propertyKey] || model.fieldNamesMap[propertyKey];
    if (!field) {
        const validKeys = Object.keys(model.propertyNamesMap).length
            ? Object.keys(model.propertyNamesMap).join(", ")
            : Object.keys(model.fieldNamesMap).join(", ");
        throw new Error(
            `Unknown property "${propertyKey}" in where condition of model "${model.name}". ` +
            `Valid properties: ${validKeys}.`
        );
    }

    // 直接值：{ name: "Alice" } / Direct value: { name: "Alice" }
    if (condition === null || typeof condition !== "object" || condition instanceof Date) {
        validateFieldValue(field, condition, propertyKey);
        return;
    }

    // 数组形式（不应该出现在字段级）/ Array form (should not appear at field level directly)
    if (Array.isArray(condition)) {
        for (const item of condition) {
            validateFieldCondition(model, propertyKey, item);
        }
        return;
    }

    // 判断对象是否为操作符对象（键以 $ 开头）或直接值（如 JSON 字段）
    // Determine if the object is an operator object (keys start with $) or a direct value (e.g. JSON field)
    const condObj = condition as Record<string, unknown>;
    const keys = Object.keys(condObj);
    const hasOperator = keys.some((k) => k.startsWith("$"));
    if (!hasOperator) {
        // 没有操作符键，视为直接值（如 JSON 对象）/ No operator keys, treat as direct value (e.g. JSON object)
        validateFieldValue(field, condition, propertyKey);
        return;
    }
    for (const op of Object.keys(condObj)) {
        const opLower = op.toLowerCase();

        if (!FIELD_OPERATORS.has(opLower)) {
            throw new Error(
                `Unknown operator "${op}" for property "${propertyKey}" in model "${model.name}". ` +
                `Supported operators: ${[...FIELD_OPERATORS].join(", ")}.`
            );
        }

        const opValue = condObj[op];

        switch (opLower) {
            case "$and":
            case "$or": {
                // 字段级 $and/$or：{ age: { $and: [{ $gt: 1 }, { $lt: 10 }] } }
                // Field-level $and/$or
                const items = Array.isArray(opValue) ? opValue : [opValue];
                for (const item of items) {
                    validateFieldCondition(model, propertyKey, item);
                }
                break;
            }
            case "$in": {
                if (!Array.isArray(opValue)) {
                    throw new Error(
                        `Operator "$in" for property "${propertyKey}" expects an array, but got ${typeof opValue}.`
                    );
                }
                for (const item of opValue) {
                    validateFieldValue(field, item, propertyKey, "$in");
                }
                break;
            }
            case "$between": {
                if (!Array.isArray(opValue) || opValue.length !== 2) {
                    throw new Error(
                        `Operator "$between" for property "${propertyKey}" expects an array of 2 elements, ` +
                        `but got ${Array.isArray(opValue) ? `array of ${opValue.length}` : typeof opValue}.`
                    );
                }
                validateFieldValue(field, opValue[0], propertyKey, "$between");
                validateFieldValue(field, opValue[1], propertyKey, "$between");
                break;
            }
            default: {
                // $eq, $neq, $lt, $gt, $lte, $gte, $like 等
                // $eq, $neq, $lt, $gt, $lte, $gte, $like, etc.
                if (Array.isArray(opValue)) {
                    for (const item of opValue) {
                        validateFieldValue(field, item, propertyKey, op);
                    }
                } else {
                    validateFieldValue(field, opValue, propertyKey, op);
                }
                break;
            }
        }
    }
}

/**
 * 校验 where 条件对象 / Validate where condition object
 * @param model 模型实例 / Model instance
 * @param condition 条件对象 / Condition object
 */
function validateWhereCondition(model: ToshihikoModel, condition: unknown): void {
    if (Array.isArray(condition)) {
        // 数组形式：[{ ... }, { ... }] 表示 AND
        // Array form: [{ ... }, { ... }] means AND
        for (const item of condition) {
            validateWhereCondition(model, item);
        }
        return;
    }

    if (typeof condition !== "object" || condition === null) {
        throw new Error(`Where condition expected to be an object or array, but got ${typeof condition}.`);
    }

    for (const key of Object.keys(condition)) {
        const value = (condition as Record<string, unknown>)[key];

        switch (key) {
            case "$and":
            case "$or": {
                // 顶层逻辑操作符 / Top-level logical operators
                if (Array.isArray(value)) {
                    for (const item of value) {
                        validateWhereCondition(model, item);
                    }
                } else if (typeof value === "object" && value !== null) {
                    validateWhereCondition(model, value);
                } else {
                    throw new Error(
                        `Operator "${key}" expects an array or object, but got ${typeof value}.`
                    );
                }
                break;
            }
            default: {
                // 字段条件（使用 class 属性名）/ Field condition (using class property name)
                validateFieldCondition(model, key, value);
                break;
            }
        }
    }
}

/**
 * 将 where 条件中的 class 属性名翻译为字段名
 * Translate class property names in where condition to field names
 * @param model 模型实例 / Model instance
 * @param condition 条件对象 / Condition object
 * @returns 翻译后的条件对象 / Translated condition object
 */
function translateConditionKeys(model: ToshihikoModel, condition: unknown): ObjStatic {
    if (Array.isArray(condition)) {
        return condition.map((item) => translateConditionKeys(model, item)) as unknown as ObjStatic;
    }

    if (typeof condition !== "object" || condition === null) {
        return condition as ObjStatic;
    }

    const result: ObjStatic = {};
    for (const key of Object.keys(condition)) {
        const value = (condition as ObjStatic)[key];

        switch (key) {
            case "$and":
            case "$or": {
                if (Array.isArray(value)) {
                    result[key] = value.map((item: unknown) => translateConditionKeys(model, item));
                } else if (typeof value === "object" && value !== null) {
                    result[key] = translateConditionKeys(model, value);
                } else {
                    result[key] = value;
                }
                break;
            }
            default: {
                // 将 class 属性名翻译为字段名 / Translate class property name to field name
                const fieldName = model.propertyToFieldName[key] || key;
                result[fieldName] = value;
                break;
            }
        }
    }
    return result;
}

/**
 * 查询类 / Query class
 * 
 * 用法示例 / Usage example:
 * ```javascript
 * const results = await model.where({ age: { $gt: 18 } })
 *     .fields(["name", "age"])
 *     .order({ age: -1 })
 *     .limit(10)
 *     .find();
 * ```
 */
export class ToshihikoQuery {
    /** Toshihiko 实例 / Toshihiko instance */
    public readonly toshihiko: Toshihiko;
    /** 数据库适配器 / Database adapter */
    public readonly adapter: BaseAdapter;
    /** 模型实例 / Model instance */
    public readonly model: ToshihikoModel;
    /** 缓存实例 / Cache instance */
    public readonly cache: CacheInstance | null;

    /** 查询字段 / Fields to select */
    public _fields: string[];
    /** 分页限制 / Limit pagination */
    public _limit: number[];
    /** 排序规则 / Order rules */
    public _order: ObjStatic[];
    /** 更新数据 / Update data */
    public _updateData: ObjStatic;
    /** 查询条件 / Where conditions */
    public _where: ObjStatic;
    /** 强制索引 / Force index */
    public _index: string;
    /** 数据库连接 / Database connection */
    public _conn: DatabaseConnection;

    /** 别名：field -> fields / Alias: field -> fields */
    public field: (fields: string | string[]) => ToshihikoQuery;
    /** 别名：orderBy -> order / Alias: orderBy -> order */
    public orderBy: (order: string | ObjStatic | Array<string | ObjStatic>) => ToshihikoQuery;

    /**
     * 创建查询 / Create a query
     * @param model 模型实例 / Model instance
     */
    constructor(model: ToshihikoModel) {
        this.toshihiko = model.parent;
        this.adapter = model.parent.adapter;
        this.model = model;
        this.cache = model.cache;

        this._fields = this.model.schema.map((field: ToshihikoField) => field.name);
        this._limit = [];
        this._order = [];
        this._updateData = {};
        this._where = {};
        this._index = "";
        this._conn = null;

        // 设置别名 / Set aliases
        this.field = this.fields;
        this.orderBy = this.order;
    }

    /**
     * 设置强制索引 / Set index key
     * @param idx 索引名 / Index name
     * @returns this
     */
    index(idx: string): ToshihikoQuery {
        this._index = idx;
        return this;
    }

    /**
     * 设置查询条件 / Set where condition
     *
     * 参数 key 必须为 class 的属性名，值必须符合对应字段类型
     * 包括 $and/$or 内的嵌套条件也会被校验
     * Condition keys must be class property names, values must match field types
     * Including nested conditions in $and/$or
     *
     * @param condition 条件对象（key 为 class 属性名）/ Condition object (keys are class property names)
     * @returns this
     */
    where(condition: ObjStatic): ToshihikoQuery {
        if (typeof condition !== "object") {
            throw new Error(`query condition expected to be an object but got ${typeof condition} ${condition}.`);
        }

        // 校验条件合法性（使用 class 属性名）/ Validate condition (using class property names)
        validateWhereCondition(this.model, condition);

        // 将 class 属性名翻译为字段名供适配器使用 / Translate property names to field names for adapter
        this._where = translateConditionKeys(this.model, condition);
        return this;
    }

    /**
     * 设置查询字段 / Set fields
     * @param fields 字段名或数组 / Field name(s) or array
     * @returns this
     */
    fields(fields: string | string[]): ToshihikoQuery {
        if (typeof fields === "string") {
            fields = _.compact(fields.split(",").map((field) => field.trim()));
        }

        if (!Array.isArray(fields)) {
            throw new Error(`query fields expected to be an array or string but got ${typeof fields} ${fields}.`);
        }

        this._fields = fields;
        return this;
    }

    /**
     * 设置分页限制 / Set limit
     * @param limit 限制数量或 [offset, count] / Limit count or [offset, count]
     * @param second 第二个参数（可选）/ Second parameter (optional)
     * @returns this
     */
    limit(limit: number | string | Array<number | string>, second?: number | string): ToshihikoQuery {
        if (arguments.length >= 2) {
            this._limit = [parseInt(arguments[0] as string, 10) || 0, parseInt(arguments[1] as string, 10) || 0];
            return this;
        } else if (typeof limit === "number") {
            this._limit = [limit];
            return this;
        } else if (typeof limit === "string") {
            if ((limit as string).trim() !== "") {
                limit = (limit as string).split(",");
            } else {
                limit = [];
            }
        }

        if (!Array.isArray(limit)) {
            throw new Error(`query limit expected to be an array, number or string but got ${typeof limit} ${limit}.`);
        }

        if (limit.length > 2) limit = [limit[0], limit[1]];

        this._limit = (limit as Array<number | string>).map((l) => parseInt(l as string, 10) || 0);
        return this;
    }

    /**
     * 设置排序 / Set order
     * @param order 排序规则 / Order rules
     * @returns this
     */
    order(order: string | ObjStatic | Array<string | ObjStatic>): ToshihikoQuery {
        let result: ObjStatic[];

        if (typeof order === "string") {
            result = _.compact((order as string).split(",").map((order) => {
                const res: ObjStatic = {};

                const parts = _.compact(order.split(" "));
                if (!parts.length) return null;
                res[parts[0].trim()] = ((parts[1] || "ASC").trim().toUpperCase() === "ASC") ? 1 : -1;
                return res;
            }));
        } else if (Array.isArray(order)) {
            result = (order as Array<string | ObjStatic>).map((order) => {
                const res: ObjStatic = {};

                if (typeof order === "string") {
                    const parts = order.split(" ");
                    res[parts[0].trim()] = ((parts[1] || "ASC").trim().toUpperCase() === "ASC") ? 1 : -1;
                    return res;
                }

                Object.keys(order).forEach((key) => {
                    res[key.trim()] = (typeof order[key] === "number")
                        ? order[key]
                        : ((order[key] as string).toUpperCase() === "ASC" ? 1 : -1);
                });
                return res;
            });
        } else {
            result = Object.keys(order as ObjStatic).map((key) => {
                const res: ObjStatic = {};
                res[key.trim()] = (typeof (order as ObjStatic)[key] === "number")
                    ? (order as ObjStatic)[key]
                    : (((order as ObjStatic)[key] as string).toUpperCase() === "ASC" ? 1 : -1);
                return res;
            });
        }

        this._order = result;
        return this;
    }

    /**
     * 执行计数查询 / Do count
     * @param callback 回调函数 / Callback function
     * @returns Promise 计数结果 / Promise count result
     */
    count(callback?: ResultCallback): Promise<number> {
        const promisifiedCallback = promisify(callback) as PromisifiedCallback<number>;
        this.adapter.count(this, function (err: IfError, count: unknown, extra: unknown) {
            return promisifiedCallback(err, count, extra);
        });
        return promisifiedCallback.promise;
    }

    /**
     * 执行查询 / Do find
     * @param callback 回调函数 / Callback function
     * @param toJSON 是否转为 JSON / Whether to convert to JSON
     * @param options 查询选项 / Find options
     * @returns Promise 查询结果 / Promise find result
     */
    find(callback?: ResultCallback | boolean | FindOptions, toJSON?: boolean | FindOptions, options?: FindOptions): Promise<Yukari | Yukari[] | ObjStatic | ObjStatic[] | null> {
        // 解析灵活参数 / Parse flexible arguments
        for (let i = 0; i < arguments.length; i++) {
            switch (typeof arguments[i]) {
                case "function": callback = arguments[i] as ResultCallback; break;
                case "boolean": toJSON = arguments[i] as boolean; break;
                case "object": options = arguments[i] as FindOptions; break;
                default: break;
            }
        }

        if (typeof callback !== "function") callback = function () {};
        if (typeof toJSON !== "boolean") toJSON = false;
        if (typeof options !== "object") options = {};
        options = options || {};

        const promisifiedCallback = promisify(callback as Function) as PromisifiedCallback<Yukari | Yukari[] | ObjStatic | ObjStatic[] | null>;
        const self = this;

        this.adapter.find(this, function (err: IfError, row: unknown, extra: unknown) {
            if ((options as FindOptions).single && row) {
                if (row instanceof Yukari && toJSON) {
                    row = row.toJSON();
                } else if (!(row instanceof Yukari)) {
                    const yukari = new Yukari(self.model, "query");
                    yukari.fillRowFromSource(row as ObjStatic, true);
                    row = toJSON ? yukari.toJSON() : yukari;
                }
            } else if (!(options as FindOptions).single) {
                if (row && (row as ObjStatic[]).length) {
                    row = (row as ObjStatic[]).map((row: ObjStatic) => {
                        if (row instanceof Yukari) return toJSON ? row.toJSON() : row;

                        const yukari = new Yukari(self.model, "query");
                        yukari.fillRowFromSource(row, true);
                        return toJSON ? yukari.toJSON() : yukari;
                    });
                }
            }

            return promisifiedCallback(err, row, extra);
        }, {
            single: !!(options as FindOptions).single,
            noCache: !!(options as FindOptions).noCache,
        });

        return promisifiedCallback.promise;
    }

    /**
     * 根据主键查询 / Do find by primary key(s)
     * @param _id 主键值 / Primary key value(s)
     * @param callback 回调函数 / Callback function
     * @param toJSON 是否转为 JSON / Whether to convert to JSON
     * @returns Promise 查询结果 / Promise find result
     */
    findById(_id: unknown, callback?: ResultCallback, toJSON?: boolean): Promise<Yukari | ObjStatic | null> {
        const self = this;

        let id: ObjStatic;
        if (this.model.primaryKeys.length === 1 && typeof _id !== "object") {
            id = {};
            // 使用 class 属性名 / Use class property name
            const pkFieldName = this.model.primaryKeys[0].name;
            const pkPropertyKey = this.model.fieldNameToProperty[pkFieldName] || pkFieldName;
            id[pkPropertyKey] = _id;
        } else {
            id = _id as ObjStatic;
        }

        if (typeof id !== "object" || id === null) {
            return new Promise((resolve, reject) => {
                process.nextTick(function () {
                    const err = new Error("you should pass a valid IDs object");
                    if (callback) callback(err);
                    reject(err);
                });
            });
        }

        if (this.cache) {
            // 缓存使用字段名 / Cache uses field names
            const cacheId = translateConditionKeys(this.model, id);
            return new Promise((resolve, reject) => {
                (this.cache as CacheInstance).getData(this.toshihiko.database, this.model.name, cacheId, function (err: IfError, data: ObjStatic[] | undefined) {
                    if (err) data = [];

                    if ((data as ObjStatic[]).length !== 0) {
                        const yukari = new Yukari(self.model, "query");
                        yukari.fillRowFromSource((data as ObjStatic[])[0], true);
                        const result = toJSON ? yukari.toJSON() : yukari;
                        if (callback) callback(undefined, result);
                        resolve(result);
                        return;
                    }

                    // 缓存未命中，回退到数据库查询 / Cache miss, fallback to database query
                    self.where(id).findOne(callback, toJSON).then(resolve).catch(reject);
                });
            });
        }

        return this.where(id).findOne(callback, toJSON);
    }

    /**
     * 查询单条记录 / Do find one record
     * @param callback 回调函数 / Callback function
     * @param toJSON 是否转为 JSON / Whether to convert to JSON
     * @returns Promise 查询结果 / Promise find result
     */
    findOne(callback?: ResultCallback, toJSON?: boolean): Promise<Yukari | ObjStatic | null> {
        return this.find(callback, toJSON, { single: true });
    }

    /**
     * 执行更新 / Do update
     * @param data 更新数据 / Update data
     * @param callback 回调函数 / Callback function
     * @returns Promise 更新结果 / Promise update result
     */
    update(data: ObjStatic, callback?: ResultCallback): Promise<unknown> {
        if (undefined === callback) callback = function () {};
        this._updateData = data;

        const promisifiedCallback = promisify(callback);
        this.adapter.updateByQuery(this, promisifiedCallback);
        return promisifiedCallback.promise;
    }

    /**
     * 执行删除 / Do delete
     * @param callback 回调函数 / Callback function
     * @returns Promise 删除结果 / Promise delete result
     */
    delete(callback?: ResultCallback): Promise<unknown> {
        if (undefined === callback) callback = function () {};

        const promisifiedCallback = promisify(callback);
        this.adapter.deleteByQuery(this, promisifiedCallback);
        return promisifiedCallback.promise;
    }

    /**
     * 设置数据库连接 / Set the connection
     * @param conn 连接对象 / Connection object
     * @returns this
     */
    conn(conn: DatabaseConnection): ToshihikoQuery {
        this._conn = conn;
        return this;
    }

    /**
     * 执行原始 SQL / Do adapter's execute
     * @param args SQL 语句和回调 / SQL statement and callback
     * @returns Promise 执行结果 / Promise execute result
     */
    execute(...args: unknown[]): Promise<unknown> {
        let trueCallback: Function = function () {};
        let cbIdx: number | undefined;

        for (let i = 0; i < args.length; i++) {
            if (typeof args[i] === "function") {
                trueCallback = args[i] as Function;
                cbIdx = i;
            }
        }

        const promisifiedCallback = promisify(trueCallback) as PromisifiedCallback;
        if (cbIdx === undefined) {
            args.push(promisifiedCallback);
        } else {
            args[cbIdx] = promisifiedCallback;
        }
        args.unshift(this._conn);

        this.adapter.execute.apply(this.adapter, args);

        return promisifiedCallback.promise;
    }
}

export default ToshihikoQuery;
