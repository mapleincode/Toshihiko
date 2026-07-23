/**
 * Toshihiko - Decorators
 * Toshihiko - 装饰器
 *
 * 提供 @Table 和 @Column 装饰器，支持通过 class 定义模型
 * Provides @Table and @Column decorators for defining models via classes
 *
 * 用法示例 / Usage example:
 * ```typescript
 * import { Table, Column, Type } from "toshihiko";
 *
 * @Table("users")
 * class User {
 *     @Column({ type: Type.Integer, primaryKey: true, autoIncrement: true })
 *     id!: number;
 *
 *     @Column({ type: Type.String })
 *     name!: string;
 *
 *     @Column({ type: Type.Integer, allowNull: true })
 *     age!: number;
 * }
 *
 * const model = toshihiko.define(User);
 * // 或 / or
 * const model = toshihiko.define("users", User);
 * ```
 */

import "reflect-metadata";
import { FieldOptions, SchemaDefinition } from "./types";

/** 元数据存储键 / Metadata storage key */
const COLUMNS_METADATA_KEY = Symbol("toshihiko:columns");
const TABLE_METADATA_KEY = Symbol("toshihiko:table");

/**
 * 列装饰器选项 / Column decorator options
 * 继承 FieldOptions 但 name 可选（默认使用属性名）
 * Extends FieldOptions but name is optional (defaults to property name)
 */
export interface ColumnOptions extends Omit<FieldOptions, "name"> {
    /** 字段名称（默认使用属性名）/ Field name (defaults to property name) */
    name?: string;
}

/**
 * 存储的列元数据 / Stored column metadata
 */
interface ColumnMetadata {
    /** 属性名 / Property name */
    propertyKey: string;
    /** 字段选项 / Field options */
    options: ColumnOptions;
}

/**
 * 获取类的列元数据 / Get column metadata for a class
 * @param target 目标类 / Target class
 * @returns 列元数据数组 / Array of column metadata
 */
export function getColumnsMetadata(target: Function): ColumnMetadata[] {
    return Reflect.getMetadata(COLUMNS_METADATA_KEY, target) || [];
}

/**
 * 获取类的表名元数据 / Get table name metadata for a class
 * @param target 目标类 / Target class
 * @returns 表名 / Table name
 */
export function getTableMetadata(target: Function): string | undefined {
    return Reflect.getMetadata(TABLE_METADATA_KEY, target);
}

/**
 * 从 class 生成 SchemaDefinition 数组 / Generate SchemaDefinition array from a class
 * @param target 目标类 / Target class
 * @returns Schema 定义数组 / Array of schema definitions
 */
export function extractSchemaFromClass(target: Function): SchemaDefinition[] {
    const columns: ColumnMetadata[] = getColumnsMetadata(target);

    if (!columns.length) {
        throw new Error(
            `No @Column decorators found on class "${target.name}". ` +
            `Please annotate at least one property with @Column().`
        );
    }

    return columns.map((col) => {
        const schema: SchemaDefinition = {
            name: col.options.name || col.propertyKey,
            ...col.options,
        };
        return schema;
    });
}

/**
 * @Table 类装饰器 / @Table class decorator
 *
 * 用于指定类对应的数据库表名
 * Used to specify the database table name for a class
 *
 * @param tableName 表名 / Table name
 * @returns 类装饰器 / Class decorator
 *
 * @example
 * ```typescript
 * @Table("users")
 * class User {
 *     @Column({ type: Type.Integer, primaryKey: true })
 *     id!: number;
 * }
 * ```
 */
export function Table(tableName: string): ClassDecorator {
    return function (target: Function) {
        Reflect.defineMetadata(TABLE_METADATA_KEY, tableName, target);
    };
}

/**
 * @Column 属性装饰器 / @Column property decorator
 *
 * 用于标注类属性为数据库字段
 * Used to annotate a class property as a database field
 *
 * @param options 字段配置选项 / Field configuration options
 * @returns 属性装饰器 / Property decorator
 *
 * @example
 * ```typescript
 * class User {
 *     @Column({ type: Type.Integer, primaryKey: true, autoIncrement: true })
 *     id!: number;
 *
 *     @Column({ type: Type.String })
 *     name!: string;
 *
 *     @Column({ type: Type.Float, allowNull: true, defaultValue: 0 })
 *     score!: number;
 * }
 * ```
 */
export function Column(options?: ColumnOptions): PropertyDecorator {
    return function (target: Object, propertyKey: string | symbol) {
        const constructor = target.constructor;
        const columns: ColumnMetadata[] = Reflect.getMetadata(COLUMNS_METADATA_KEY, constructor) || [];

        columns.push({
            propertyKey: propertyKey as string,
            options: options || {},
        });

        Reflect.defineMetadata(COLUMNS_METADATA_KEY, columns, constructor);
    };
}
