/**
 * Toshihiko - Yet another simple ORM for node.js
 * Toshihiko - 一个简洁的 Node.js ORM 框架
 * 
 * Type definitions / 类型定义
 */

/** 通用对象类型 / Generic object type */
export type ObjStatic = { [key: string]: any };

/** 错误类型 / Error type */
export type IfError = Error | undefined;

/** 仅错误回调 / Error-only callback */
export type OnlyErrorCallback = (err?: IfError) => void;

/** 结果回调 / Result callback */
export type ResultCallback = (err: IfError, result?: any, extra?: any) => void;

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
    restore(parsed: any): any;
    /** 将数据库值解析为 JavaScript 类型 / Parse database value to JavaScript type */
    parse(orig: any): T;

    /** 比较两个值是否相等 / Compare two values for equality */
    equal?: (a: any, b: any) => boolean;
    /** 转换为 JSON 格式 / Convert to JSON format */
    toJSON?: (a: T) => any;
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
    type?: BaseType<any>;
    /** 是否为主键 / Whether it's a primary key */
    primaryKey?: boolean;
    /** 是否自动递增 / Whether it auto-increments */
    autoIncrement?: boolean;
    /** 是否允许 NULL / Whether NULL is allowed */
    allowNull?: boolean;
    /** 默认值 / Default value */
    defaultValue?: any;
    /** 验证器 / Validators */
    validators?: ValidatorFn | ValidatorFn[];
}

/** 验证器函数类型 / Validator function type */
export type ValidatorFn = (value: any, callback?: (err?: Error | string) => void) => string | void | undefined;

/** Schema 定义（继承字段选项）/ Schema definition (extends field options) */
export interface SchemaDefinition extends FieldOptions {}

/**
 * 模型配置选项 / Model configuration options
 */
export interface ModelOptions {
    /** 缓存配置 / Cache configuration */
    cache?: CacheOptions | CacheInstance | null;
    [key: string]: any;
}

/**
 * 缓存配置选项 / Cache configuration options
 */
export interface CacheOptions {
    /** 缓存模块 / Cache module */
    module?: any;
    /** 模块路径 / Module path */
    path?: string;
    /** 缓存名称 / Cache name */
    name?: string;
    [key: string]: any;
}

/**
 * 缓存实例接口 / Cache instance interface
 */
export interface CacheInstance {
    /** 获取缓存数据 / Get cached data */
    getData(database: string, table: string, keys: any, callback: (err: IfError, data?: any[]) => void): void;
    /** 设置缓存数据 / Set cached data */
    setData(database: string, table: string, key: any, data: any, callback: (err?: IfError) => void): void;
    /** 删除单个缓存 / Delete single cache entry */
    deleteData(database: string, table: string, key: any, callback: (err?: IfError) => void): void;
    /** 批量删除缓存 / Delete multiple cache entries */
    deleteKeys(database: string, table: string, keys: any[], callback: (err?: IfError) => void): void;
}

/**
 * Toshihiko 主类配置选项 / Toshihiko main class options
 */
export interface ToshihikoOptions {
    /** 缓存配置 / Cache configuration */
    cache?: CacheOptions | CacheInstance;
    [key: string]: any;
}

/**
 * 适配器配置选项 / Adapter configuration options
 */
export interface AdapterOptions {
    /** 数据库用户名 / Database username */
    username?: string;
    /** 数据库密码 / Database password */
    password?: string;
    /** 数据库名 / Database name */
    database?: string;
    /** 主机地址 / Host address */
    host?: string;
    /** 端口号 / Port number */
    port?: number;
    /** 是否显示 SQL / Whether to show SQL */
    showSql?: boolean | ((sql: string) => void);
    /** 自定义 mysql 包 / Custom mysql package */
    package?: string;
    [key: string]: any;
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
    conn?: any;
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
export interface PromisifiedCallback extends Function {
    /** 关联的 Promise / Associated promise */
    promise: Promise<any>;
    /** 兼容 0.9 版本 / Compatible with 0.9 */
    $promise?: Promise<any>;
}

/**
 * 适配器数据接口 / Adapter data interface
 */
export interface AdapterData {
    /** 字段对象 / Field object */
    field: any;
    /** 字段值 / Field value */
    value: any;
}
