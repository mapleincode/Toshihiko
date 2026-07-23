/**
 * Toshihiko - Field type index
 * Toshihiko - 字段类型索引
 * 
 * 导出所有内置字段类型：String, Boolean, Integer, Float, Json, Datetime
 * Exports all built-in field types: String, Boolean, Integer, Float, Json, Datetime
 */

import _Boolean from "./boolean";
import _String from "./string";
import Datetime from "./datetime";
import Float from "./float";
import Integer from "./integer";
import Json from "./json";

/**
 * 字段类型集合 / Field type collection
 * 
 * 用法示例 / Usage example:
 * ```javascript
 * const Type = require("toshihiko").Type;
 * const schema = [
 *     { name: "id", type: Type.Integer, primaryKey: true },
 *     { name: "name", type: Type.String },
 *     { name: "active", type: Type.Boolean },
 *     { name: "score", type: Type.Float },
 *     { name: "data", type: Type.Json },
 *     { name: "created", type: Type.Datetime }
 * ];
 * ```
 */
const FieldType = {
    /** 字符串类型 / String type */
    String: _String,
    /** 布尔类型 / Boolean type */
    Boolean: _Boolean,
    /** 整数类型 / Integer type */
    Integer: Integer,
    /** 浮点数类型 / Float type */
    Float: Float,
    /** JSON 类型 / JSON type */
    Json: Json,
    /** 日期时间类型 / Datetime type */
    Datetime: Datetime,

    /**
     * 默认相等比较函数 / Default equality comparison function
     * @param a 第一个值 / First value
     * @param b 第二个值 / Second value
     * @returns 是否相等 / Whether equal
     */
    $equal(a: unknown, b: unknown): boolean {
        return a === b;
    },
};

export default FieldType;
export { _Boolean, _String, Datetime, Float, Integer, Json };
