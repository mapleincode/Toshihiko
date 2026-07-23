/**
 * Toshihiko - Yet another simple ORM for node.js
 * Toshihiko - 一个简洁的 Node.js ORM 框架
 * 
 * @module toshihiko
 */

// 导出核心类 / Export core classes
export { Toshihiko } from "./toshihiko";
export { default as Type } from "./field_type";
export { escape, escapeLike } from "./util/escaper";
export { default as Escaper } from "./util/escaper";
export { BaseAdapter } from "./adapters/base";
export { MySQLAdapter } from "./adapters/mysql";
export { ToshihikoModel } from "./model";
export { ToshihikoQuery } from "./query";
export { Yukari } from "./yukari";
export { ToshihikoField } from "./field";

// 导出装饰器 / Export decorators
export { Table, Column, ColumnOptions, extractSchemaFromClass, getColumnsMetadata, getTableMetadata } from "./decorators";

// 导出模型生成器 / Export model generator
export { generateModels, scanModelClasses, InitModelOptions } from "./model_generator";

// 导出类型定义 / Export type definitions
export * from "./types";

// 适配器命名空间（兼容旧版本）/ Adapter namespace for backward compatibility
import { BaseAdapter } from "./adapters/base";
import { MySQLAdapter } from "./adapters/mysql";

export const Adapter = {
    base: BaseAdapter,
    mysql: MySQLAdapter,
};
