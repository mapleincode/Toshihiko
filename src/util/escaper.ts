/**
 * Toshihiko - SQL Escaper utilities
 * Toshihiko - SQL 转义工具
 * 
 * 提供 SQL 字符串转义功能，防止 SQL 注入攻击
 * Provides SQL string escaping to prevent SQL injection attacks
 */

/**
 * 转义 SQL 字符串 / Escape SQL string
 *
 * 安全警示 / Security note: 这是遗留的通用转义工具，未感知 mysql 连接字符集，
 * 与驱动的 SqlString.escape 实现可能不一致（ANSI_QUOTES/GBK 等场景存在绕过风险）。
 * 构造 SQL（尤其 WHERE/SET 值）时请改用 mysql 连接/驱动的 escape（SqlString），
 * 不要依赖本函数做 SQL 注入防护。
 * This legacy helper is NOT charset-aware and may diverge from the driver's
 * SqlString.escape; for building SQL use the mysql connection/driver escape instead.
 *
 * @param str 待转义的字符串 / String to escape
 * @returns 转义后的字符串 / Escaped string
 */
export function escape(str: any): any {
    if (typeof str !== "string") {
        return str;
    }

    return str.split("").reduce(function (str: string, ch: string) {
        switch (ch) {
            case "\n": str += "\\n"; break;
            case "'": str += "\\'"; break;
            case "\"": str += "\\\""; break;
            case "\t": str += "\\t"; break;
            case "\0": str += "\\0"; break;
            case "\r": str += "\\r"; break;
            case "\b": str += "\\b"; break;
            case "\x1a": str += "\\Z"; break;
            case "\\": str += "\\\\"; break;
            default: str += ch; break;
        }
        return str;
    }, "");
}

/**
 * 转义 LIKE 语句中的特殊字符 / Escape SQL string for LIKE
 * @param str 待转义的字符串 / String to escape
 * @returns 转义后的字符串 / Escaped string
 */
export function escapeLike(str: string): string {
    return str.split("").reduce(function (str: string, ch: string) {
        if (ch === "_" || ch === "%") {
            str += "\\";
        }
        str += ch;
        return str;
    }, "");
}

export default {
    escape,
    escapeLike,
};
