/**
 * Toshihiko - Model class
 * Toshihiko - 模型类
 * 
 * 表示数据库表，提供 CRUD 操作和查询构建
 * Represents a database table, providing CRUD operations and query building
 */

import createDebug from "debug";
import { EventEmitter2 } from "eventemitter2";

import { promisify } from "./util/common";
import { ToshihikoField } from "./field";
import { ToshihikoQuery } from "./query";
import { Yukari } from "./yukari";
import { getColumnsMetadata } from "./decorators";
import { ObjStatic, SchemaDefinition, ModelOptions, ResultCallback, FindOptions, PromisifiedCallback, CacheInstance, DatabaseConnection } from "./types";
import type { Toshihiko } from "./toshihiko";

const debug = createDebug("toshihiko:model");

/**
 * 模型类 / Model class
 * 
 * 用法示例 / Usage example:
 * ```javascript
 * const model = toshihiko.define("users", [
 *     { name: "id", type: Type.Integer, primaryKey: true, autoIncrement: true },
 *     { name: "name", type: Type.String }
 * ]);
 * const user = await model.where({ id: 1 }).findOne();
 * ```
 */
export class ToshihikoModel extends EventEmitter2 {
    /** 自动递增字段 / Auto-increment field */
    public ai: ToshihikoField | null = null;
    /** 主键字段数组 / Array of primary key fields */
    public readonly primaryKeys: ToshihikoField[] = [];
    /** 表名 / Table name */
    public readonly name: string;
    /** 父级 Toshihiko 实例 / Parent Toshihiko instance */
    public readonly parent: Toshihiko;
    /** 原始 Schema 定义 / Original schema definition */
    public readonly originalSchema: SchemaDefinition[];
    /** 模型选项 / Model options */
    public readonly options: ModelOptions;
    /** 字段数组 / Array of fields */
    public readonly schema: ToshihikoField[];
    /** 缓存实例 / Cache instance */
    public readonly cache: CacheInstance | null;

    /** 关联的数据类（可选）/ Associated data class (optional) */
    public $dataClass: Function | undefined;

    /** 字段名到列名的映射 / Field name to column name mapping */
    public readonly nameToColumn: Record<string, string> = {};
    /** 列名到字段名的映射 / Column name to field name mapping */
    public readonly columnToName: Record<string, string> = {};
    /** 列名到字段对象的映射 / Column name to field object mapping */
    public readonly fieldColumnsMap: Record<string, ToshihikoField> = {};
    /** 字段名到字段对象的映射 / Field name to field object mapping */
    public readonly fieldNamesMap: Record<string, ToshihikoField> = {};
    /** class 属性名到字段对象的映射 / Class property name to field object mapping */
    public readonly propertyNamesMap: Record<string, ToshihikoField> = {};
    /** class 属性名到字段名的映射 / Class property name to field name mapping */
    public readonly propertyToFieldName: Record<string, string> = {};
    /** 字段名到 class 属性名的映射 / Field name to class property name mapping */
    public readonly fieldNameToProperty: Record<string, string> = {};

    /** 兼容 0.x 版本 / Compatibility with 0.x */
    public readonly _fieldsKeyMap: {
        n2c: Record<string, string>;
        c2n: Record<string, string>;
        name: Record<string, ToshihikoField>;
        column: Record<string, ToshihikoField>;
    };

    /**
     * 创建模型 / Create a model
     * @param collectionName 表名 / Table name
     * @param toshihiko Toshihiko 实例 / Toshihiko instance
     * @param schema 字段定义数组 / Array of field definitions
     * @param dataClass 关联的数据类 / Associated data class
     * @param options 模型选项 / Model options
     */
    constructor(collectionName: string, toshihiko: Toshihiko, schema: SchemaDefinition[], dataClass?: Function, options?: ModelOptions) {
        super();

        this.name = collectionName;
        this.parent = toshihiko;
        this.originalSchema = schema;
        this.$dataClass = dataClass;
        this.options = options || {};

        // 初始化字段 / Initialize fields
        this.schema = schema.map((opts) => {
            const field = new ToshihikoField(opts);
            if (field.primaryKey) {
                this.primaryKeys.push(field);
            }

            if (field.autoIncrement) this.ai = field;

            return field;
        });

        if (!this.primaryKeys.length) {
            this.emit("log", `!!! WARNING: YOU'D BETTER ADD PRIMARY KEY(S) IN MODEL ${this.name} !!!`);
        }

        // 指定缓存 / Specify cache
        const Toshihiko = require("./toshihiko").default;
        if (this.options.cache) {
            this.cache = Toshihiko.createCache(this.options.cache);
        } else if (this.parent.cache && this.options.cache === undefined) {
            this.cache = this.parent.cache;
        } else {
            this.cache = null;
        }

        // 构建键映射 / Build key maps
        this.schema.forEach((field) => {
            this.nameToColumn[field.name] = field.column;
            this.columnToName[field.column] = field.name;
            this.fieldColumnsMap[field.column] = field;
            this.fieldNamesMap[field.name] = field;
        });

        // 构建 class 属性名映射 / Build class property name maps
        if (dataClass) {
            const columns = getColumnsMetadata(dataClass);
            columns.forEach((col) => {
                const fieldName = col.options.name || col.propertyKey;
                const field = this.fieldNamesMap[fieldName];
                if (field) {
                    this.propertyNamesMap[col.propertyKey] = field;
                    this.propertyToFieldName[col.propertyKey] = fieldName;
                    this.fieldNameToProperty[fieldName] = col.propertyKey;
                }
            });
        }

        // 兼容 0.x 版本 / Compatibility with 0.x
        this._fieldsKeyMap = {
            n2c: this.nameToColumn,
            c2n: this.columnToName,
            name: this.fieldNamesMap,
            column: this.fieldColumnsMap,
        };

        debug(`"${this.name}" created.`, this);
    }

    /**
     * 兼容 0.x - 获取字段数组 / Compatibility with 0.x - get fields array
     */
    get _fields(): ToshihikoField[] {
        return this.schema;
    }

    /**
     * 兼容 0.x - 获取 Toshihiko 实例 / Compatibility with 0.x - get Toshihiko instance
     */
    get toshihiko(): Toshihiko {
        return this.parent;
    }

    /**
     * 开始事务 / Begin transaction
     * @param callback 回调函数 / Callback function
     * @returns Promise 连接对象 / Promise connection object
     */
    beginTransaction(callback?: ResultCallback): Promise<DatabaseConnection> {
        if (undefined === callback) callback = function () {};
        const promisifiedCallback = promisify(callback) as PromisifiedCallback<DatabaseConnection>;

        this.parent.adapter.beginTransaction(promisifiedCallback);
        return promisifiedCallback.promise;
    }

    /**
     * 提交事务 / Commit transaction
     * @param conn 连接对象 / Connection object
     * @param callback 回调函数 / Callback function
     */
    commit(conn: DatabaseConnection, callback?: ResultCallback): Promise<void> {
        if (undefined === callback) callback = function () {};
        const promisifiedCallback = promisify(callback) as PromisifiedCallback<void>;

        this.parent.adapter.commit(conn, promisifiedCallback);
        return promisifiedCallback.promise;
    }

    /**
     * 回滚事务 / Rollback transaction
     * @param conn 连接对象 / Connection object
     * @param callback 回调函数 / Callback function
     */
    rollback(conn: DatabaseConnection, callback?: ResultCallback): Promise<void> {
        if (undefined === callback) callback = function () {};
        const promisifiedCallback = promisify(callback) as PromisifiedCallback<void>;

        this.parent.adapter.rollback(conn, promisifiedCallback);
        return promisifiedCallback.promise;
    }

    /**
     * 构建新的 Yukari 对象 / Build a new Yukari object
     * @param fields 字段数据 / Field data
     * @returns Yukari 实例 / Yukari instance
     */
    build(fields: ObjStatic): Yukari {
        const yukari = new Yukari(this, "new");
        yukari.buildNewRow(fields);
        return yukari;
    }

    /**
     * 设置查询条件 / Set where condition
     * @param condition 查询条件对象 / Where condition object
     * @returns 查询对象 / Query object
     */
    where(condition: ObjStatic): ToshihikoQuery {
        return (new ToshihikoQuery(this)).where(condition);
    }

    /**
     * 设置查询字段（同 fields）/ Set fields (same as fields)
     * @param fields 字段名 / Field names
     * @returns 查询对象 / Query object
     */
    field(fields: string | string[]): ToshihikoQuery {
        return (new ToshihikoQuery(this)).fields(fields);
    }

    /**
     * 设置查询字段（同 field）/ Set fields (same as field)
     * @param fields 字段名 / Field names
     * @returns 查询对象 / Query object
     */
    fields(fields: string | string[]): ToshihikoQuery {
        return (new ToshihikoQuery(this)).fields(fields);
    }

    /**
     * 设置分页限制 / Set limit
     * @param limit 限制数量或 [offset, count] / Limit count or [offset, count]
     * @param second 第二个参数（可选）/ Second parameter (optional)
     * @returns 查询对象 / Query object
     */
    limit(limit: number | string | Array<number | string>, second?: number | string): ToshihikoQuery {
        if (arguments.length <= 1) return (new ToshihikoQuery(this)).limit(limit as any);
        const query = new ToshihikoQuery(this);
        return query.limit.apply(query, arguments as any);
    }

    /**
     * 设置强制索引 / Set force index
     * @param idx 索引名 / Index name
     * @returns 查询对象 / Query object
     */
    index(idx: string): ToshihikoQuery {
        return (new ToshihikoQuery(this)).index(idx);
    }

    /**
     * 设置排序（同 orderBy）/ Set order (same as orderBy)
     * @param order 排序规则 / Order rules
     * @returns 查询对象 / Query object
     */
    order(order: string | ObjStatic | Array<string | ObjStatic>): ToshihikoQuery {
        return (new ToshihikoQuery(this)).order(order);
    }

    /**
     * 设置数据库连接 / Set database connection
     * @param conn 连接对象 / Connection object
     * @returns 查询对象 / Query object
     */
    conn(conn: DatabaseConnection): ToshihikoQuery {
        return (new ToshihikoQuery(this)).conn(conn);
    }

    /**
     * 设置排序（同 order）/ Set order (same as order)
     * @param order 排序规则 / Order rules
     * @returns 查询对象 / Query object
     */
    orderBy(order: string | ObjStatic | Array<string | ObjStatic>): ToshihikoQuery {
        return (new ToshihikoQuery(this)).orderBy(order);
    }

    /**
     * 执行计数查询 / Do count
     * @param callback 回调函数 / Callback function
     * @returns Promise 计数结果 / Promise count result
     */
    count(callback?: ResultCallback): Promise<number> {
        return (new ToshihikoQuery(this)).count(callback);
    }

    /**
     * 执行查询 / Do find
     * @param callback 回调函数 / Callback function
     * @param toJSON 是否转为 JSON / Whether to convert to JSON
     * @param options 查询选项 / Find options
     * @returns Promise 查询结果 / Promise find result
     */
    find(callback?: ResultCallback | boolean | FindOptions, toJSON?: boolean | FindOptions, options?: FindOptions): Promise<Yukari | Yukari[] | ObjStatic | ObjStatic[] | null> {
        return (new ToshihikoQuery(this)).find(callback as ResultCallback, toJSON as boolean, options);
    }

    /**
     * 根据主键查询 / Do find by primary key(s)
     * @param id 主键值 / Primary key value(s)
     * @param callback 回调函数 / Callback function
     * @param toJSON 是否转为 JSON / Whether to convert to JSON
     * @returns Promise 查询结果 / Promise find result
     */
    findById(id: unknown, callback?: ResultCallback, toJSON?: boolean): Promise<Yukari | ObjStatic | null> {
        return (new ToshihikoQuery(this)).findById(id, callback, toJSON);
    }

    /**
     * 查询单条记录 / Do find one record
     * @param callback 回调函数 / Callback function
     * @param toJSON 是否转为 JSON / Whether to convert to JSON
     * @returns Promise 查询结果 / Promise find result
     */
    findOne(callback?: ResultCallback, toJSON?: boolean): Promise<Yukari | ObjStatic | null> {
        return (new ToshihikoQuery(this)).findOne(callback, toJSON);
    }

    /**
     * 执行更新 / Do update
     * @param data 更新数据 / Update data
     * @param callback 回调函数 / Callback function
     * @returns Promise 更新结果 / Promise update result
     */
    update(data: ObjStatic, callback?: ResultCallback): Promise<unknown> {
        return (new ToshihikoQuery(this)).update(data, callback);
    }

    /**
     * 执行删除 / Do delete
     * @param callback 回调函数 / Callback function
     * @returns Promise 删除结果 / Promise delete result
     */
    delete(callback?: ResultCallback): Promise<unknown> {
        return (new ToshihikoQuery(this)).delete(callback);
    }

    /**
     * 执行原始 SQL / Do adapter's execute
     * @param args SQL 语句和回调 / SQL statement and callback
     * @returns Promise 执行结果 / Promise execute result
     */
    execute(...args: unknown[]): Promise<unknown> {
        const query = new ToshihikoQuery(this);
        return query.execute.apply(query, args);
    }

    /**
     * 将列名转换为字段名 / Convert column to name
     * @param object 列名或列名数组或对象 / Column name(s) or object
     * @returns 转换后的结果 / Converted result
     */
    convertColumnToName(object: string | string[] | ObjStatic): string | string[] | ObjStatic | undefined {
        if (typeof object === "string") {
            return this.columnToName[object];
        }

        if (Array.isArray(object)) {
            return object.map((o) => this.columnToName[o]);
        }

        if (typeof object === "object") {
            const result: ObjStatic = {};
            for (const key in object) {
                if (!Object.prototype.hasOwnProperty.call(object, key)) continue;
                const temp = this.convertColumnToName(key) as string;
                if (undefined === temp) continue;
                result[temp] = (object as ObjStatic)[key];
            }
            return result;
        }

        return undefined;
    }

    /**
     * 兼容 0.x - 获取主键名称 / Compatibility with 0.x - get primary key(s) name(s)
     * @returns 主键名称 / Primary key name(s)
     */
    getPrimaryKeysName(): string | string[] {
        if (!this.primaryKeys.length) return [];
        if (this.primaryKeys.length === 1) return this.primaryKeys[0].name;
        return this.primaryKeys.map((pri) => pri.name);
    }

    /**
     * 兼容 0.x - 获取主键列名 / Compatibility with 0.x - get primary key(s) column(s)
     * @returns 主键列名 / Primary key column(s)
     */
    getPrimaryKeysColumn(): string | string[] {
        if (!this.primaryKeys.length) return [];
        if (this.primaryKeys.length === 1) return this.primaryKeys[0].column;
        return this.primaryKeys.map((pri) => pri.column);
    }
}

export default ToshihikoModel;
