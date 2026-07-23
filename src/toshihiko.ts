/**
 * Toshihiko - Main class
 * Toshihiko - 主类
 * 
 * ORM 的核心入口，负责初始化适配器、缓存和定义模型
 * Core entry point of the ORM, responsible for initializing adapters, cache, and defining models
 */

import _ from "lodash";
import { EventEmitter2 } from "eventemitter2";

import { getParamNames, promisify } from "./util/common";
import { ToshihikoModel } from "./model";
import { ObjStatic, ToshihikoOptions, SchemaDefinition, ModelOptions, CacheOptions, CacheInstance, ResultCallback, PromisifiedCallback } from "./types";
import { extractSchemaFromClass, getTableMetadata } from "./decorators";
import { generateModels, scanModelClasses, InitModelOptions } from "./model_generator";

/**
 * Toshihiko 主类 / Toshihiko main class
 * 
 * 用法示例 / Usage example:
 * ```javascript
 * const toshihiko = new Toshihiko("mysql", {
 *     host: "localhost",
 *     username: "root",
 *     password: "",
 *     database: "test"
 * });
 * const model = toshihiko.define("users", [...]);
 * ```
 */
export class Toshihiko extends EventEmitter2 {
    /** 配置选项 / Configuration options */
    public options: ToshihikoOptions;
    /** 数据库适配器 / Database adapter */
    public adapter: any;
    /** 缓存实例 / Cache instance */
    public cache: CacheInstance | null;
    /** 已注册的模型映射 / Registered models map */
    public models: Map<string, ToshihikoModel> = new Map();

    /**
     * 创建 Toshihiko 实例 / Create a Toshihiko instance
     * @param Adapter 适配器类或名称 / Adapter class or name
     * @param options 配置选项 / Configuration options
     */
    constructor(Adapter: any, options?: ToshihikoOptions) {
        super();

        this.options = options || {};
        const opt = _.cloneDeep(this.options);

        // 创建适配器 / Create the adapter
        if (typeof Adapter === "string") {
            Adapter = require(`./adapters/${Adapter}`).default;
        }
        this.adapter = new Adapter(this, options);

        // 初始化缓存 / Initialize cache
        if (opt.cache) {
            this.cache = Toshihiko.createCache(opt.cache as CacheOptions);
        } else {
            this.cache = null;
        }

        // 如果配置了 modelPath，自动扫描并加载模型类
        // If modelPath is configured, auto-scan and load model classes
        if (this.options.modelPath) {
            this.loadModelsFromPath(this.options.modelPath);
        }
    }

    /**
     * 获取数据库名称 / Get database name
     */
    get database(): string {
        return this.adapter.getDBName();
    }

    /**
     * 执行原始 SQL / Execute raw SQL
     * @param args SQL 语句和回调 / SQL statement and callback
     * @returns Promise 结果 / Promise result
     */
    execute(...args: any[]): Promise<any> {
        let trueCallback: Function = function () {};
        let cbIdx: number | undefined;

        for (let i = 0; i < args.length; i++) {
            if (typeof args[i] === "function") {
                trueCallback = args[i];
                cbIdx = i;
            }
        }

        const promisifiedCallback = promisify(trueCallback) as PromisifiedCallback;
        if (cbIdx === undefined) {
            args.push(promisifiedCallback);
        } else {
            args[cbIdx] = promisifiedCallback;
        }

        this.adapter.execute.apply(this.adapter, args);

        return promisifiedCallback.promise;
    }

    /**
     * 从指定路径加载所有模型类并自动注册
     * Load all model classes from the specified path and auto-register them
     * @param modelPath 模型文件目录 / Model files directory
     */
    loadModelsFromPath(modelPath: string): void {
        const classes = scanModelClasses(modelPath);
        for (const cls of classes) {
            const tableName = getTableMetadata(cls);
            if (tableName && !this.models.has(tableName)) {
                const model = this.define(cls);
                this.models.set(tableName, model);
            }
        }
    }

    /**
     * 初始化模型文件 / Initialize model files
     *
     * 从数据库读取所有表结构，在配置的 modelPath 路径下生成对应的 class 文件。
     * 仅在表结构变更时需要调用。
     * Reads all table structures from the database and generates class files at the configured modelPath.
     * Only needs to be called when table structure changes.
     *
     * @param options 生成选项（是否覆盖已有文件）/ Generation options (whether to overwrite existing files)
     * @returns 生成的文件列表 / List of generated files
     *
     * @example
     * ```typescript
     * // 首次生成（不覆盖已有文件）/ First generation (don't overwrite existing)
     * await toshihiko.initModel();
     *
     * // 表结构变更后重新生成（覆盖）/ Regenerate after table changes (overwrite)
     * await toshihiko.initModel({ overwrite: true });
     * ```
     */
    async initModel(options?: InitModelOptions): Promise<string[]> {
        const modelPath = this.options.modelPath;
        if (!modelPath) {
            throw new Error(
                'No "modelPath" configured in Toshihiko options. ' +
                'Please set modelPath before calling initModel().'
            );
        }

        const generatedFiles = await generateModels(this.adapter, modelPath, options);

        // 生成完毕后重新加载模型 / Reload models after generation
        this.loadModelsFromPath(modelPath);

        return generatedFiles;
    }

    /**
     * 定义模型 / Define a model
     *
     * 支持两种方式 / Supports two ways:
     * 1. define(tableName, schema[], options?) - 传统方式 / Traditional way
     * 2. define(Class, options?) - 通过装饰器类 / Via decorated class
     * 3. define(tableName, Class, options?) - 指定表名 + 类 / Explicit table name + class
     *
     * @param collectionNameOrClass 表名或类 / Table name or class
     * @param schemaOrClassOrOptions Schema 数组、类或选项 / Schema array, class, or options
     * @param options 模型选项 / Model options
     * @returns 模型实例 / Model instance
     */
    define(collectionNameOrClass: string | Function, schemaOrClassOrOptions?: SchemaDefinition[] | Function | ModelOptions, options?: ModelOptions): ToshihikoModel {
        let collectionName: string;
        let schema: SchemaDefinition[];
        let dataClass: Function | null = null;

        // 情况 1: define(Class) 或 define(Class, options)
        // Case 1: define(Class) or define(Class, options)
        if (typeof collectionNameOrClass === "function") {
            dataClass = collectionNameOrClass;
            const tableName = getTableMetadata(dataClass);
            if (!tableName) {
                throw new Error(
                    `Class "${dataClass.name}" has no @Table decorator. ` +
                    `Either add @Table("tableName") to the class or use define("tableName", Class).`
                );
            }
            collectionName = tableName;
            schema = extractSchemaFromClass(dataClass);
            options = (schemaOrClassOrOptions as ModelOptions) || undefined;
        }
        // 情况 2: define(tableName, Class) 或 define(tableName, Class, options)
        // Case 2: define(tableName, Class) or define(tableName, Class, options)
        else if (typeof schemaOrClassOrOptions === "function") {
            collectionName = collectionNameOrClass;
            dataClass = schemaOrClassOrOptions;
            schema = extractSchemaFromClass(dataClass);
        }
        // 情况 3: define(tableName, schema[], options?) - 传统方式
        // Case 3: define(tableName, schema[], options?) - Traditional way
        else {
            collectionName = collectionNameOrClass;
            schema = schemaOrClassOrOptions as SchemaDefinition[];
        }

        const model = new ToshihikoModel(collectionName, this, schema, options);
        if (dataClass) {
            model.$dataClass = dataClass;
        }

        // 注册到 models 映射 / Register in models map
        this.models.set(collectionName, model);

        return model;
    }

    /**
     * 创建缓存对象 / Create a cache object
     * @param param 缓存配置或实例 / Cache options or instance
     * @returns 缓存实例 / Cache instance
     */
    static createCache(param: CacheOptions | CacheInstance): CacheInstance | null {
        // 如果参数本身就是缓存实例 / If param itself is a cache instance
        if (typeof (param as CacheInstance).deleteData === "function" &&
            typeof (param as CacheInstance).deleteKeys === "function" &&
            typeof (param as CacheInstance).setData === "function" &&
            typeof (param as CacheInstance).getData === "function") {
            return param as CacheInstance;
        }

        const cacheParam = param as CacheOptions;
        let path: string | undefined;
        if (cacheParam.module) {
            path = "$$$";
        } else if (cacheParam.path) {
            path = cacheParam.path;
        } else if (cacheParam.name) {
            path = `toshihiko-${cacheParam.name}`;
        } else {
            return null;
        }

        const m = cacheParam.module ? cacheParam.module : require(path!);
        const func = m.create;
        const keys = getParamNames(func);

        // 填充参数到 Cache.create / Fill param to Cache.create
        return func.apply(undefined, keys.map((key: string) => (cacheParam as ObjStatic)[key]));
    }
}

export default Toshihiko;
