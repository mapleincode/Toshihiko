/**
 * Toshihiko - Yet another simple ORM for node.js
 * Toshihiko - 一个简洁的 Node.js ORM 框架
 * 
 * Type definitions / 类型定义
 */

import { PoolOptions, PoolConnection } from "mysql2";

/** 数据库连接类型 / Database connection type */
export type DatabaseConnection = PoolConnection | null;

/** 通用对象类型（用于动态行数据等）/ Generic object type (for dynamic row data, etc.) */
export type ObjStatic = Record<string, any>;

/** 错误类型 / Error type */
export type IfError = Error | undefined;

/** 仅错误回调 / Error-only callback */
export type OnlyErrorCallback = (err?: IfError) => void;

/** 结果回调 / Result callback */
export type ResultCallback = (err: IfError, result?: unknown, extra?: unknown) => void;

/**
 * 基础字段类型接口 / Base field type interface
 * 定义字段类型的行为规范 / Defines field type behavior
 */
export interface BaseType<T> {
    /** 类型名称 / Type name */
    name: string;
    /** 是否需要引号 / Whether quotes are needed */
    needQuotes?: boolean;
    /** 默认值 / Default value */
    defaultValue?: T;

    /** 将解析后的值还原为数据库存储格式 / Restore parsed value to database storage format */
    restore(parsed: unknown): unknown;
    /** 将数据库值解析为 JavaScript 类型 / Parse database value to JavaScript type */
    parse(orig: unknown): T;

    /** 比较两个值是否相等 / Compare two values for equality */
    equal?: (a: unknown, b: unknown) => boolean;
    /** 转换为 JSON 格式 / Convert to JSON format */
    toJSON?: (a: unknown) => string | number | boolean | null;
}

/**
 * 字段配置选项 / Field configuration options
 */
export interface FieldOptions {
    /** 字段名称 / Field name */
    name: string;
    /** 数据库列名（默认与 name 相同）/ Database column name (defaults to name) */
    column?: string;
    /** 字段类型 / Field type */
    type?: BaseType<unknown>;
    /** 是否为主键 / Whether it's a primary key */
    primaryKey?: boolean;
    /** 是否自动递增 / Whether it auto-increments */
    autoIncrement?: boolean;
    /** 是否允许 NULL / Whether NULL is allowed */
    allowNull?: boolean;
    /** 默认值 / Default value */
    defaultValue?: unknown;
    /** 验证器 / Validators */
    validators?: ValidatorFn | ValidatorFn[];
}

/** 验证器函数类型 / Validator function type */
export type ValidatorFn = (value: unknown, callback?: (err?: Error | string) => void) => string | void | undefined;

/** Schema 定义（继承字段选项）/ Schema definition (extends field options) */
export interface SchemaDefinition extends FieldOptions {}

/**
 * 模型配置选项 / Model configuration options
 */
export interface ModelOptions {
    /** 缓存配置 / Cache configuration */
    cache?: CacheOptions | CacheInstance | null;
}

/**
 * 缓存配置选项 / Cache configuration options
 */
export interface CacheOptions {
    /** 缓存模块 / Cache module */
    module?: { create: (...args: unknown[]) => CacheInstance };
    /** 模块路径 / Module path */
    path?: string;
    /** 缓存名称 / Cache name */
    name?: string;
    /** 其他传递给缓存模块 create 函数的参数 / Additional params passed to cache module's create function */
    [key: string]: unknown;
}

/**
 * 缓存实例接口 / Cache instance interface
 */
export interface CacheInstance {
    /** 获取缓存数据 / Get cached data */
    getData(database: string, table: string, keys: ObjStatic, callback: (err: IfError, data?: ObjStatic[]) => void): void;
    /** 设置缓存数据 / Set cached data */
    setData(database: string, table: string, key: ObjStatic, data: ObjStatic, callback: (err?: IfError) => void): void;
    /** 删除单个缓存 / Delete single cache entry */
    deleteData(database: string, table: string, key: ObjStatic, callback: (err?: IfError) => void): void;
    /** 批量删除缓存 / Delete multiple cache entries */
    deleteKeys(database: string, table: string, keys: ObjStatic[], callback: (err?: IfError) => void): void;
}

/**
 * Toshihiko 主类配置选项 / Toshihiko main class options
 * 继承 mysql2 的 PoolOptions，大部分参数直接透传给 mysql2 连接池
 * Extends mysql2 PoolOptions, most parameters are passed through to the mysql2 connection pool
 */
export interface ToshihikoOptions extends PoolOptions {
    /** 缓存配置 / Cache configuration */
    cache?: CacheOptions | CacheInstance;
    /** 数据库用户名（mysql2 中为 user）/ Database username (maps to mysql2's user) */
    username?: string;
    /** 是否显示 SQL / Whether to show SQL */
    showSql?: boolean | ((sql: string) => void);
    /** 自定义 mysql 包名 / Custom mysql package name */
    package?: string;
    /** 模型文件路径（配置后自动扫描加载 class 定义）/ Model files path (auto-scan and load class definitions when configured) */
    modelPath?: string;
}

/**
 * 适配器配置选项 / Adapter configuration options
 * 继承 mysql2 的 PoolOptions，包含连接池的所有配置
 * Extends mysql2 PoolOptions, includes all connection pool configurations
 */
export interface AdapterOptions extends PoolOptions {
    /** 数据库用户名（映射为 mysql2 的 user）/ Database username (maps to mysql2's user) */
    username?: string;
    /** 是否显示 SQL / Whether to show SQL */
    showSql?: boolean | ((sql: string) => void);
    /** 自定义 mysql 包名（如 "mysql" 或 "mysql2"）/ Custom mysql package name (e.g. "mysql" or "mysql2") */
    package?: string;
}

/**
 * 查询选项 / Find options
 */
export interface FindOptions {
    /** 是否只返回单条记录 / Whether to return single record */
    single?: boolean;
    /** 是否跳过缓存 / Whether to skip cache */
    noCache?: boolean;
}

/**
 * 查询参数选项 / Query options
 */
export interface QueryOptions {
    /** 查询字段 / Fields to select */
    fields?: string[];
    /** 查询条件 / Where conditions */
    where?: ObjStatic;
    /** 排序规则 / Order rules */
    order?: Array<ObjStatic>;
    /** 分页限制 / Limit pagination */
    limit?: number[];
    /** 更新数据 / Update data */
    update?: ObjStatic;
    /** 强制索引 / Force index */
    index?: string;
    /** 数据库连接 / Database connection */
    conn?: DatabaseConnection;
    /** 是否单条 / Whether single */
    single?: boolean;
    /** 是否跳过缓存 / Whether no cache */
    noCache?: boolean;
    /** 是否计数 / Whether count */
    count?: boolean;
}

/**
 * Promise 化回调接口 / Promisified callback interface
 */
export interface PromisifiedCallback<T = unknown> {
    /** 调用签名 / Call signature */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (...args: any[]): void;
    /** 关联的 Promise / Associated promise */
    promise: Promise<T>;
    /** 兼容 0.9 版本 / Compatible with 0.9 */
    $promise?: Promise<T>;
}

/**
 * 适配器数据接口 / Adapter data interface
 */
export interface AdapterData {
    /** 字段对象 / Field object */
    field: import("./field").ToshihikoField;
    /** 字段值 / Field value */
    value: unknown;
}

/**
 * Where 条件类型（递归）/ Where condition type (recursive)
 */
export type WhereCondition = {
    [key: string]: unknown;
};
