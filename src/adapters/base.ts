/**
 * Toshihiko - Base Adapter
 * Toshihiko - 基础适配器
 * 
 * 所有数据库适配器的基类，定义了适配器必须实现的接口
 * Base class for all database adapters, defining the interface that adapters must implement
 */

import createDebug from "debug";
import { EventEmitter2 } from "eventemitter2";

import { extend } from "../util/common";
import { ObjStatic, ResultCallback, AdapterData, DatabaseConnection } from "../types";
import type { Toshihiko } from "../toshihiko";
import type { ToshihikoModel } from "../model";
import type { ToshihikoQuery } from "../query";

const debug = createDebug("toshihiko:adapter:base");

/**
 * 基础适配器类 / Base adapter class
 * 
 * 子类必须实现以下方法 / Subclasses must implement the following methods:
 * - find: 查询记录 / Find records
 * - count: 计数记录 / Count records
 * - insert: 插入记录 / Insert record
 * - update: 更新记录 / Update record
 * - updateByQuery: 根据查询更新 / Update by query
 * - deleteByQuery: 根据查询删除 / Delete by query
 * - execute: 执行原始 SQL / Execute raw SQL
 * - beginTransaction/commit/rollback: 事务支持 / Transaction support
 */
export class BaseAdapter extends EventEmitter2 {
    /** 父级 Toshihiko 实例 / Parent Toshihiko instance */
    public readonly parent: Toshihiko;
    /** 适配器选项 / Adapter options */
    public options: Record<string, unknown>;

    /**
     * 创建适配器 / Create an adapter
     * @param parent Toshihiko 实例 / Toshihiko instance
     * @param options 配置选项 / Configuration options
     */
    constructor(parent: Toshihiko, options?: Record<string, unknown>) {
        super();

        this.parent = parent;
        this.options = extend({}, options || {});

        debug("created.", this);
    }

    /**
     * 查询记录 / Find records
     * @param query 查询对象 / Query object
     * @param callback 回调函数 / Callback function
     * @param options 查询选项 / Find options
     */
    find(query: ToshihikoQuery, callback: ResultCallback, options?: ObjStatic): void {
        options = undefined;
        process.nextTick(function () {
            callback(new Error("this adapter's find function is not implemented yet."));
        });
    }

    /**
     * 计数记录 / Count records
     * @param query 查询对象 / Query object
     * @param callback 回调函数 / Callback function
     */
    count(query: ToshihikoQuery, callback: ResultCallback): void {
        process.nextTick(function () {
            callback(new Error("this adapter's count function is not implemented yet."));
        });
    }

    /**
     * 根据查询更新 / Update by query
     * @param query 查询对象 / Query object
     * @param callback 回调函数 / Callback function
     */
    updateByQuery(query: ToshihikoQuery, callback: ResultCallback): void {
        process.nextTick(function () {
            callback(new Error("this adapter's updateByQuery function is not implemented yet."));
        });
    }

    /**
     * 根据查询删除 / Delete by query
     * @param query 查询对象 / Query object
     * @param callback 回调函数 / Callback function
     */
    deleteByQuery(query: ToshihikoQuery, callback: ResultCallback): void {
        process.nextTick(function () {
            callback(new Error("this adapter's deleteByQuery function is not implemented yet."));
        });
    }

    /**
     * 插入记录 / Insert record
     * @param model 模型实例 / Model instance
     * @param conn 数据库连接 / Database connection
     * @param data 插入数据 / Insert data
     * @param callback 回调函数 / Callback function
     */
    insert(model: ToshihikoModel, conn: DatabaseConnection, data: AdapterData[], callback: ResultCallback): void {
        process.nextTick(function () {
            callback(new Error("this adapter's insert function is not implemented yet."));
        });
    }

    /**
     * 更新记录 / Update record
     * @param model 模型实例 / Model instance
     * @param conn 数据库连接 / Database connection
     * @param pk 主键值 / Primary key values
     * @param data 更新数据 / Update data
     * @param callback 回调函数 / Callback function
     */
    update(model: ToshihikoModel, conn: DatabaseConnection, pk: ObjStatic, data: AdapterData[], callback: ResultCallback): void {
        process.nextTick(function () {
            callback(new Error("this adapter's update function is not implemented yet."));
        });
    }

    /**
     * 执行原始 SQL / Execute SQL
     * @param args SQL 语句和回调 / SQL statement and callback
     */
    execute(...args: unknown[]): void {
        const callback = args[args.length - 1] as ResultCallback;
        process.nextTick(function () {
            callback(new Error("this adapter's execute function is not implemented yet."));
        });
    }

    /**
     * 获取数据库名称 / Get database name
     * @returns 数据库名 / Database name
     */
    getDBName(): string {
        return "";
    }

    /**
     * 开始事务 / Begin transaction
     * @param callback 回调函数 / Callback function
     */
    beginTransaction(callback: ResultCallback): void {
        process.nextTick(function () {
            callback(new Error("this adapter's beginTransaction function is not implemented yet."));
        });
    }

    /**
     * 提交事务 / Commit transaction
     * @param conn 连接对象 / Connection object
     * @param callback 回调函数 / Callback function
     */
    commit(conn: DatabaseConnection, callback: ResultCallback): void {
        process.nextTick(function () {
            callback(new Error("this adapter's commit function is not implemented yet."));
        });
    }

    /**
     * 回滚事务 / Rollback transaction
     * @param conn 连接对象 / Connection object
     * @param callback 回调函数 / Callback function
     */
    rollback(conn: DatabaseConnection, callback: ResultCallback): void {
        process.nextTick(function () {
            callback(new Error("this adapter's rollback function is not implemented yet."));
        });
    }
}

export default BaseAdapter;
