/**
 * Toshihiko - Common utilities
 * Toshihiko - 通用工具函数
 * 
 * 提供参数解析、对象扩展、Promise 化等工具函数
 * Provides utilities for parameter parsing, object extension, promisification, etc.
 */

import _ from "lodash";
import createDebug from "debug";
import { ObjStatic, PromisifiedCallback } from "../types";

const debug = createDebug("toshihiko:common");

/** 去除注释的正则 / Regex to strip comments */
const STRIP_COMMENTS = /((\/\/.*$)|(\/\*[\s\S]*?\*\/))/mg;
/** 匹配参数名的正则 / Regex to match argument names */
const ARGUMENT_NAMES = /([^\s,]+)/g;

/**
 * 获取函数的参数名 / Get param names for a function
 * @param func 目标函数 / Target function
 * @returns 参数名数组 / Array of parameter names
 */
export function getParamNames(func: Function): string[] {
    const fnStr = func.toString().replace(STRIP_COMMENTS, "");
    debug("function detected.", fnStr);
    const result = fnStr.slice(fnStr.indexOf("(") + 1, fnStr.indexOf(")")).match(ARGUMENT_NAMES);
    return (null === result) ? [] : result;
}

/**
 * 使用默认值扩展对象 / Extend object with defaults
 * @param _default 默认值对象 / Default values object
 * @param options 用户选项 / User options
 * @returns 合并后的对象 / Merged object
 */
export function extend(_default: ObjStatic | undefined, options: ObjStatic): ObjStatic {
    _default = _default || {};
    const obj = _.cloneDeep(options);

    for (const key in _default) {
        if (!Object.prototype.hasOwnProperty.call(_default, key)) continue;

        if (undefined === obj[key]) {
            obj[key] = _.cloneDeep(_default[key]);
            continue;
        }

        if (typeof _default[key] === "object" && typeof obj[key] === "object") {
            obj[key] = extend(_default[key], obj[key]);
            continue;
        }
    }

    return obj;
}

/**
 * 将回调函数 Promise 化 / Make a callback function promisify
 * @param callback 原始回调函数 / Original callback function
 * @returns Promise 化的回调函数 / Promisified callback function
 */
export function promisify(callback?: Function): PromisifiedCallback {
    let resolve!: (value: unknown) => void;
    let reject!: (reason?: unknown) => void;

    const q = new Promise(function (_resolve, _reject) {
        resolve = _resolve;
        reject = _reject;
    });

    // 兼容 0.9 版本 / Compatible with 0.9
    (q as any).$promise = q;

    const newCallback = function (this: unknown, ...args: unknown[]) {
        if (typeof callback === "function") {
            callback.apply(null, args);
        }

        if (args[0]) {
            reject(args[0]);
        } else {
            resolve(args[1]);
        }
    } as unknown as PromisifiedCallback;

    newCallback.promise = q;

    return newCallback;
}

export default {
    getParamNames,
    extend,
    promisify,
};
