/**
 * Toshihiko - Yukari (Record) class
 * Toshihiko - Yukari（记录）类
 * 
 * 表示数据库中的一条记录，提供增删改查操作
 * Represents a single record in the database, providing CRUD operations
 */

import _ from "lodash";
import async from "async";

import { promisify } from "./util/common";
import FieldType from "./field_type";
import { ObjStatic, OnlyErrorCallback, ResultCallback, AdapterData, PromisifiedCallback, CacheInstance, DatabaseConnection, IfError } from "./types";
import type { ToshihikoModel } from "./model";
import type { Toshihiko } from "./toshihiko";
import type { ToshihikoField } from "./field";
import type { BaseAdapter } from "./adapters/base";

/** Yukari 来源类型 / Yukari source type */
export type YukariSource = "new" | "query" | "delete";

/**
 * Yukari 记录类 / Yukari record class
 * 
 * 用法示例 / Usage example:
 * ```javascript
 * // 创建新记录 / Create new record
 * const user = model.build({ name: "Alice", age: 25 });
 * await user.insert();
 * 
 * // 更新记录 / Update record
 * user.age = 26;
 * await user.update();
 * 
 * // 删除记录 / Delete record
 * await user.delete();
 * ```
 */
export class Yukari {
    [key: string]: any;

    /** 模型实例 / Model instance */
    public $model: ToshihikoModel;
    /** Toshihiko 实例 / Toshihiko instance */
    public $toshihiko: Toshihiko;
    /** Schema 字段数组 / Schema fields array */
    public $schema: ToshihikoField[];
    /** 原始数据 / Original data */
    public $origData: ObjStatic;
    /** 数据来源 / Data source */
    public $source: YukariSource;
    /** 数据库名 / Database name */
    public $dbName: string;
    /** 表名 / Table name */
    public $tableName: string;
    /** 缓存实例 / Cache instance */
    public $cache: CacheInstance | null;
    /** 是否来自缓存 / Whether from cache */
    public $fromCache: boolean;
    /** 数据库适配器 / Database adapter */
    public $adapter: BaseAdapter;
    /** 关联的数据类（可选）/ Associated data class (optional) */
    public $dataClass: Function | undefined;

    /** 兼容别名：_initRow / Compatibility alias: _initRow */
    public _initRow: (row: ObjStatic, rowInOrigName?: boolean) => void;
    /** 兼容别名：_buildRow / Compatibility alias: _buildRow */
    public _buildRow: (row: ObjStatic, rowInOrigName?: boolean) => void;
    /** 兼容别名：_fieldAt / Compatibility alias: _fieldAt */
    public _fieldAt: (name: string) => number;

    /**
     * 创建 Yukari 实例 / Create a Yukari instance
     * @param model 模型实例 / Model instance
     * @param source 数据来源 / Data source
     */
    constructor(model: ToshihikoModel, source: YukariSource) {
        this.$model = model;
        this.$toshihiko = model.parent;
        this.$schema = model.schema;
        this.$origData = {};
        this.$source = source;
        this.$dbName = model.parent.database;
        this.$tableName = model.name;
        this.$cache = model.cache;
        this.$fromCache = false;
        this.$adapter = model.parent.adapter;
        this.$dataClass = model.$dataClass;

        // 设置兼容别名 / Set compatibility aliases
        this._initRow = this.fillRowFromSource.bind(this);
        this._buildRow = this.buildNewRow.bind(this);
        this._fieldAt = this.fieldIndex.bind(this);
    }

    /**
     * 从数据源填充行数据 / Fill row from source
     * @param row 行数据 / Row data
     * @param rowInOrigName 是否使用原始列名 / Whether using original column names
     */
    fillRowFromSource(row: ObjStatic, rowInOrigName?: boolean): void {
        this.$origData = {};
        for (let i = 0; i < this.$schema.length; i++) {
            const field = this.$schema[i];
            const colName = rowInOrigName ? field.column : field.name;

            if (undefined === row[colName]) continue;

            this.$origData[field.name] = {
                fieldIdx: i,
                data: row[colName] === null ? null : field.type.parse(row[colName]),
            };
        }

        for (const key in this.$origData) {
            if (!Object.prototype.hasOwnProperty.call(this.$origData, key)) continue;
            Object.defineProperty(this, key, {
                enumerable: true,
                configurable: false,
                writable: true,
                value: _.cloneDeep(this.$origData[key].data),
            });
        }

        if (row.$fromCache) {
            this.$fromCache = true;
        }
    }

    /**
     * 构建新行数据 / Build a new row
     * @param row 行数据 / Row data
     * @param rowInOrigName 是否使用原始列名 / Whether using original column names
     */
    buildNewRow(row: ObjStatic, rowInOrigName?: boolean): void {
        this.$origData = {};

        for (let i = 0; i < this.$schema.length; i++) {
            const field = this.$schema[i];
            let value = row[rowInOrigName ? field.column : field.name];

            if (undefined === value && undefined !== field.defaultValue) {
                value = field.defaultValue;
            }

            if (undefined === value) continue;

            Object.defineProperty(this, field.name, {
                enumerable: true,
                configurable: false,
                writable: true,
                value: _.cloneDeep(value),
            });
        }

        if (row.$fromCache) {
            this.$fromCache = true;
        }
    }

    /**
     * 获取字段索引 / Get field's index
     * @param name 字段名 / Field name
     * @returns 字段索引，未找到返回 -1 / Field index, -1 if not found
     */
    fieldIndex(name: string): number {
        if (this.$source !== "new" && this.$origData[name]) {
            return this.$origData[name].fieldIdx;
        } else if (this.$source === "new") {
            for (let i = 0; i < this.$schema.length; i++) {
                if (this.$schema[i].name === name) {
                    return i;
                }
            }
        }
        return -1;
    }

    /**
     * 验证单个字段 / Validate one column
     * @param name 字段名 / Field name
     * @param value 字段值 / Field value
     * @param callback 回调函数 / Callback function
     */
    validateOne(name: string, value: unknown, callback: OnlyErrorCallback): void {
        const self = this;
        const fieldIdx = this.fieldIndex(name);
        if (-1 === fieldIdx) {
            return callback(new Error(`No such field ${name}`));
        }

        const field = this.$schema[fieldIdx];

        if (null === value) {
            return callback(field.allowNull ? undefined : new Error(`Field ${name} can't be null.`));
        }

        if (!field.validators.length) {
            return callback();
        }

        let err: Error | undefined;
        let i = 0;
        async.whilst(
            function (cb: (err: null, truthy: boolean) => void) { cb(null, !err && i < field.validators.length); },
            function (cb: (err?: Error) => void) {
                const validator = field.validators[i++];
                if (validator.length <= 1) {
                    const result = validator.bind(self.$model)(value);
                    if (typeof result === "string" && result.length) {
                        err = new Error(result);
                        return cb(err);
                    }
                } else {
                    return validator.bind(self.$model)(value, function (_err: Error | string | undefined) {
                        if (_err) {
                            err = typeof _err === "string" ? new Error(_err) : _err;
                        }
                        return cb(err);
                    });
                }
                cb();
            },
            function () {
                return callback(err);
            }
        );
    }

    /**
     * 验证所有字段 / Validate all columns
     * @param callback 回调函数 / Callback function
     */
    validateAll(callback: OnlyErrorCallback): void {
        const self = this;
        async.eachLimit(Object.keys(this), 10, function (key, cb) {
            if (!Object.prototype.hasOwnProperty.call(self, key)) return cb();
            if (key && (key[0] === "$" || typeof self[key] === "function" || self.fieldIndex(key) === -1)) {
                return cb();
            }

            self.validateOne(key, self[key], function (err) {
                return cb(err);
            });
        }, function (err) {
            return callback(err as Error | undefined);
        });
    }

    /**
     * 删除此记录 / Delete this object
     * @param conn 数据库连接（可选）/ Database connection (optional)
     * @param callback 回调函数 / Callback function
     * @returns Promise 删除结果 / Promise delete result
     */
    delete(conn?: DatabaseConnection | ResultCallback, callback?: ResultCallback): Promise<boolean> {
        if (typeof conn === "function") {
            callback = conn;
            conn = null;
        }
        if (callback === undefined) callback = function () {};

        const promisifiedCallback = promisify(callback) as PromisifiedCallback<boolean>;
        if (this.$source === "new") {
            promisifiedCallback(new Error("You can't call this function via a new Yukari object."));
            return promisifiedCallback.promise;
        }

        // 获取主键值 / Get primary key values
        let pk: ObjStatic;
        if (this.$model.primaryKeys.length) {
            pk = this.$model.primaryKeys.reduce((pks: ObjStatic, field: ToshihikoField) => {
                if (this.$origData[field.name]) {
                    pks[field.name] = this.$origData[field.name].data;
                }
                return pks;
            }, {});
        } else {
            pk = Object.keys(this.$origData).reduce((pks: ObjStatic, key) => {
                pks[key] = this.$origData[key].data;
                return pks;
            }, {});
        }

        const self = this;
        this.$model.where(pk).conn(conn as DatabaseConnection).limit("0, 1").delete(function (err: IfError, result: unknown, sql: unknown) {
            if (err) return promisifiedCallback(err);
            if (!result) return promisifiedCallback(new Error("unknown error."));
            self.$source = "delete";
            return promisifiedCallback(undefined, true, sql);
        });

        return promisifiedCallback.promise;
    }

    /**
     * 插入此记录 / Insert this object
     * @param conn 数据库连接（可选）/ Database connection (optional)
     * @param callback 回调函数 / Callback function
     * @returns Promise 插入结果 / Promise insert result
     */
    insert(conn?: DatabaseConnection | ResultCallback, callback?: ResultCallback): Promise<Yukari | null> {
        if (typeof conn === "function") {
            callback = conn;
            conn = null;
        }
        if (callback === undefined) callback = function () {};

        const promisifiedCallback = promisify(callback) as PromisifiedCallback<Yukari | null>;
        if (this.$source !== "new") {
            promisifiedCallback(new Error("You must call this function via a new Yukari object."));
            return promisifiedCallback.promise;
        }

        const self = this;
        async.waterfall([
            self.validateAll.bind(self),
            self.$adapter.insert.bind(self.$adapter, self.$model, (conn as DatabaseConnection) ?? null, Yukari.extractAdapterData(self.$model, self)),
        ], function (err: Error | undefined, row: ObjStatic, extra: unknown) {
            if (err) return promisifiedCallback(err, null, extra);

            for (const key in row) {
                if (!Object.prototype.hasOwnProperty.call(row, key)) continue;
                if (key && key[0] === "$" && key !== "$origData") {
                    continue;
                }

                if (typeof row[key] === "function") continue;

                self[key] = (key === "$origData") ? row[key] : _.cloneDeep(row[key]);
            }

            return promisifiedCallback(undefined, self, extra);
        } as any);

        return promisifiedCallback.promise;
    }

    /**
     * 更新此记录 / Update this object
     * @param conn 数据库连接（可选）/ Database connection (optional)
     * @param callback 回调函数 / Callback function
     * @returns Promise 更新结果 / Promise update result
     */
    update(conn?: DatabaseConnection | ResultCallback, callback?: ResultCallback): Promise<Yukari | null> {
        if (typeof conn === "function") {
            callback = conn;
            conn = null;
        }
        if (callback === undefined) callback = function () {};

        const promisifiedCallback = promisify(callback) as PromisifiedCallback<Yukari | null>;
        if (this.$source === "new") {
            promisifiedCallback(new Error("You must call this function via an old Yukari object."));
            return promisifiedCallback.promise;
        }

        const model = this.$model;
        let data: AdapterData[] = [];
        // 检测变更的字段 / Detect changed fields
        for (const key in this) {
            if (!Object.prototype.hasOwnProperty.call(this, key)) continue;
            if (key.length && key[0] === "$") continue;
            if (typeof this[key] === "function") continue;
            const field = model.fieldNamesMap[key];
            if (undefined === field) continue;

            const equalFunc = (undefined === field.type.equal)
                ? FieldType.$equal.bind(FieldType)
                : field.type.equal.bind(field.type);

            if ((null === this[key] || null === this.$origData[key].data) &&
                this[key] !== this.$origData[key].data && field.allowNull) {
                data.push({ field: field, value: this[key] });
                continue;
            }

            if (!equalFunc(this[key], this.$origData[key].data)) {
                data.push({ field: field, value: this[key] });
                continue;
            }
        }

        // 修复：如果没有数据变更，则更新所有数据 / FIX: if no data changed, change all data
        if (!_.size(data)) data = Yukari.extractAdapterData(model, this);

        // 获取主键值 / Get primary key values
        let pk: ObjStatic;
        if (this.$model.primaryKeys.length) {
            pk = this.$model.primaryKeys.reduce((pks: ObjStatic, field: ToshihikoField) => {
                if (this.$origData[field.name]) {
                    pks[field.name] = this.$origData[field.name].data;
                }
                return pks;
            }, {});
        } else {
            pk = Object.keys(this.$origData).reduce((pks: ObjStatic, key) => {
                pks[key] = this.$origData[key].data;
                return pks;
            }, {});
        }

        const self = this;
        async.waterfall([
            self.validateAll.bind(self),
            function (cb: (err?: Error | null) => void) {
                self.$adapter.update(self.$model, (conn as DatabaseConnection) ?? null, pk, data, cb as ResultCallback);
            },
        ], function (err: Error | null | undefined, extra: unknown) {
            if (err) return promisifiedCallback(err);

            for (const key in data) {
                if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
                const d = data[key as any];
                self.$origData[d.field.name].data = d.value;
            }
            self.$source = "query";

            promisifiedCallback(err, self, extra);
        });

        return promisifiedCallback.promise;
    }

    /**
     * 保存此记录（自动判断插入或更新）/ Save this object (auto-detect insert or update)
     * @param conn 数据库连接（可选）/ Database connection (optional)
     * @param callback 回调函数 / Callback function
     * @returns Promise 保存结果 / Promise save result
     */
    save(conn?: DatabaseConnection | ResultCallback, callback?: ResultCallback): Promise<Yukari | null> {
        if (typeof conn === "function") {
            callback = conn;
            conn = null;
        }
        if (undefined === callback) callback = function () {};
        if (this.$source === "new") {
            return this.insert(conn, callback);
        } else {
            return this.update(conn, callback);
        }
    }

    /**
     * 转换为 JSON / Convert to JSON
     * @param old 是否返回原始数据 / Whether to return original data
     * @returns JSON 对象 / JSON object
     */
    toJSON(old?: boolean): ObjStatic {
        const result: ObjStatic = {};
        const obj = old ? this.$origData : this;
        if (!old) {
            for (const key in obj) {
                if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
                if (key.length && key[0] !== "$" && typeof obj[key] !== "function") {
                    result[key] = obj[key];

                    const idx = this.fieldIndex(key);
                    if (idx !== -1 && typeof this.$schema[idx].type.toJSON === "function") {
                        result[key] = this.$schema[idx].type.toJSON(result[key]);
                    }
                }
            }
            return result;
        } else {
            for (const key in obj) {
                if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
                result[key] = obj[key].data;

                if (typeof this.$schema[obj[key].fieldIdx].type.toJSON === "function") {
                    result[key] = this.$schema[obj[key].fieldIdx].type.toJSON!(result[key]);
                }
            }
            return result;
        }
    }

    /**
     * 获取类型化的数据对象 / Get typed data object
     *
     * 返回模型关联 class 的实例，自动将 Yukari 数据填充到 class 对象中
     * Returns an instance of the model's associated class, automatically filling Yukari data into the class object
     *
     * @returns 类型化的数据对象 / Typed data object
     *
     * @example
     * ```typescript
     * const yukari = await model.where({ id: 1 }).findOne();
     * const user = yukari.getData();
     * console.log(user.name); // 类型安全 / Type-safe
     * ```
     */
    getData<T = any>(): T {
        const jsonData = this.toJSON();
        if (!this.$dataClass) {
            return jsonData as T;
        }
        const instance = new (this.$dataClass as any)();
        for (const key in jsonData) {
            if (Object.prototype.hasOwnProperty.call(jsonData, key)) {
                instance[key] = jsonData[key];
            }
        }
        return instance as T;
    }

    /**
     * 提取 Yukari 数据供适配器使用 / Extract yukari data for adapter
     * @param model 模型实例 / Model instance
     * @param dataInYukari Yukari 数据 / Yukari data
     * @returns 适配器数据数组 / Array of adapter data
     */
    static extractAdapterData(model: ToshihikoModel, dataInYukari: Yukari): AdapterData[] {
        return Object.keys(dataInYukari).reduce((data: AdapterData[], key) => {
            if (!Object.prototype.hasOwnProperty.call(dataInYukari, key)) return data;
            if (key.length && key[0] === "$") return data;
            const field = model.fieldNamesMap[key];
            if (undefined === field) return data;

            data.push({
                field: field,
                value: dataInYukari[key],
            });
            return data;
        }, []);
    }
}

export default Yukari;
