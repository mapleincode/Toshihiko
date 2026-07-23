/**
 * Toshihiko - Field class
 * Toshihiko - 字段类
 * 
 * 定义数据库表中的单个字段，包括类型、验证器、默认值等
 * Defines a single field in a database table, including type, validators, default values, etc.
 */

import createDebug from "debug";
import otrans from "otrans";

import FieldType from "./field_type";
import { BaseType, FieldOptions, ValidatorFn } from "./types";

const debug = createDebug("toshihiko:field");

/**
 * 字段类 / Field class
 * 
 * 表示模型中的一个字段，包含字段的所有元数据
 * Represents a field in a model, containing all field metadata
 */
export class ToshihikoField {
    /** 字段名称 / Field name */
    public readonly name: string;
    /** 数据库列名 / Database column name */
    public readonly column: string;
    /** 字段类型 / Field type */
    public readonly type: BaseType<unknown>;
    /** 验证器数组 / Array of validators */
    public readonly validators: ValidatorFn[];
    /** 是否允许 NULL / Whether NULL is allowed */
    public readonly allowNull: boolean;
    /** 是否为主键 / Whether it's a primary key */
    public readonly primaryKey: boolean;
    /** 是否自动递增 / Whether it auto-increments */
    public readonly autoIncrement: boolean;
    /** 默认值 / Default value */
    public readonly default: unknown;
    /** 相等比较函数 / Equality comparison function */
    public readonly equal: (a: unknown, b: unknown) => boolean;

    private readonly options: FieldOptions;

    /**
     * 创建字段 / Create a field
     * @param options 字段配置选项 / Field configuration options
     */
    constructor(options: FieldOptions) {
        if (!options.name) {
            throw new Error("no field name specified.");
        }

        // 转换选项为驼峰命名 / Convert options to camelCase
        this.options = otrans.toCamel(options) as FieldOptions;
        options = this.options;

        // 验证并设置字段类型 / Validate and set field type
        let type = options.type;
        if (!type || typeof type.restore !== "function" || typeof type.parse !== "function") {
            type = FieldType.String;
        }

        // 处理验证器 / Process validators
        let validators: ValidatorFn[] = [];
        if (typeof options.validators === "function") {
            options.validators = [options.validators];
        }
        if (Array.isArray(options.validators)) {
            validators = options.validators;
        }

        this.name = options.name;
        this.column = options.column || options.name;
        this.type = type;
        this.validators = validators;
        this.allowNull = !!options.allowNull;
        this.primaryKey = !!options.primaryKey;
        this.autoIncrement = options.autoIncrement !== undefined && !!options.autoIncrement;
        this.default = (options.defaultValue === undefined) ? type.defaultValue : options.defaultValue;
        this.equal = (typeof type.equal === "function") ? type.equal.bind(type) : FieldType.$equal;

        debug(`${options.name} created.`, this);
    }

    /**
     * 获取默认值 / Get default value
     */
    get defaultValue(): unknown {
        return this.default;
    }

    /**
     * 是否需要引号 / Whether this field needs quotes
     */
    get needQuotes(): boolean {
        return !!this.type.needQuotes;
    }

    /**
     * 还原值（JS -> DB）/ Restore value (JS -> DB)
     * @param value JavaScript 值 / JavaScript value
     * @returns 数据库存储值 / Database storage value
     */
    restore(value: unknown): unknown {
        return this.type.restore(value);
    }

    /**
     * 解析值（DB -> JS）/ Parse value (DB -> JS)
     * @param value 数据库值 / Database value
     * @returns JavaScript 值 / JavaScript value
     */
    parse(value: unknown): unknown {
        return this.type.parse(value);
    }
}

export default ToshihikoField;
