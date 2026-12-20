# Toshihiko

[![Toshihiko](http://img.shields.io/npm/v/toshihiko.svg)](https://www.npmjs.org/package/toshihiko)
[![Toshihiko](http://img.shields.io/npm/dm/toshihiko.svg)](https://www.npmjs.org/package/toshihiko)
[![Build Status](https://travis-ci.org/XadillaX/Toshihiko.svg?branch=feature/v1)](https://travis-ci.org/XadillaX/Toshihiko)
[![Coverage Status](https://img.shields.io/coveralls/XadillaX/Toshihiko/feature/v1.svg)](https://coveralls.io/r/XadillaX/Toshihiko?branch=master)
[![License](https://img.shields.io/npm/l/toshihiko.svg?style=flat)](https://www.npmjs.org/package/toshihiko)
[![Dependency Status](https://david-dm.org/XadillaX/Toshihiko.svg)](https://david-dm.org/XadillaX/Toshihiko)
[![Greenkeeper badge](https://badges.greenkeeper.io/XadillaX/Toshihiko.svg)](https://greenkeeper.io/)
[![Star at GitHub](https://img.shields.io/github/stars/XadillaX/toshihiko.svg?style=social&label=Star)](https://github.com/xadillax/toshihiko)
[![FOSSA Status](https://app.fossa.io/api/projects/git%2Bgithub.com%2FXadillaX%2FToshihiko.svg?type=shield)](https://app.fossa.io/projects/git%2Bgithub.com%2FXadillaX%2FToshihiko?ref=badge_shield)
[![Reviewed by Hound](https://img.shields.io/badge/Reviewed_by-Hound-8E64B0.svg)](https://houndci.com)

Yet another simple ORM for Node.js.

一个简洁的 Node.js ORM（当前支持 MySQL），2.0 起使用 TypeScript 重写，支持装饰器定义模型、链式查询、Yukari 记录对象与可选缓存层。要求 Node.js >= 16。

## Installation

```console
$ npm install toshihiko --save

# MySQL 驱动（peer dependency，推荐 mysql2）
$ npm install mysql2 --save

# 如需缓存层，可选安装：
# npm install toshihiko-memcached / toshihiko-redis / toshihiko-aliyun-ocs
```

## 快速开始

```typescript
import { Toshihiko, Type, Table, Column } from "toshihiko";

// 1. 建立连接（密码请从环境变量等安全渠道读取，切勿硬编码）
const toshihiko = new Toshihiko("mysql", {
    host: "localhost",
    port: 3306,
    username: "root",
    password: process.env.DB_PASSWORD,
    database: "test",
    charset: "utf8mb4_bin",
    connectionLimit: 10,
    showSql: true,
});

// 2. 用装饰器类定义模型（2.0 推荐方式）
@Table("users")
class User {
    @Column({ type: Type.Integer, primaryKey: true, autoIncrement: true })
    id!: number;

    @Column({ type: Type.String })
    name!: string;

    @Column({ type: Type.Integer, allowNull: true })
    age!: number;
}

const model = toshihiko.define(User);
// 旧版 define("users", [ { name: "id", type: Type.Integer, primaryKey: true }, ... ])
// 形式仍保留兼容，新代码建议使用装饰器类。

// 3. 增删改查（Promise 与 callback 双支持）
const record = model.build({ name: "Alice", age: 20 });
await record.insert();                       // 插入

const alice = await model.where({ name: "Alice" }).findOne();
await model.where({ age: { $gte: 18 } }).orderBy({ id: -1 }).limit(10).find();
const count = await model.where({ age: { $gte: 18 } }).count();

alice.age = 21;
await alice.update();                        // 更新单条记录（Yukari）
await alice.save();                          // 自动判断插入或更新
await alice.delete();                        // 删除单条记录

await model.where({ name: "Alice" }).update({ age: 22 });  // 批量更新
await model.where({ name: "Alice" }).delete();             // 批量删除
```

> 注意：Toshihiko 不提供 `sync` 建表能力，请自行建表。`where()` 条件的 key 必须是模型属性名（装饰器类即 class 属性名，而非数据库列名），值类型需与字段类型匹配，否则抛出异常。

## 常用 API

| 方法 | 说明 |
|------|------|
| `toshihiko.define(Class \| name, schema?, options?)` | 定义模型 |
| `model.build(data)` | 构建 Yukari 记录对象（未入库） |
| `model.where(cond)` | 设置查询条件，返回链式 Query |
| `query.orderBy(order)` / `query.limit(n)` / `query.fields([...])` | 排序 / 限制数量 / 选择字段 |
| `query.find()` / `findOne()` / `findById(id)` / `count()` | 查询 |
| `query.update(data)` / `query.delete()` | 批量更新 / 删除 |
| `yukari.insert()` / `update()` / `save()` / `delete()` / `toJSON()` | 单条记录操作 |

完整 API 见 [docs/api/](docs/api/)。

## 安全注意事项

- **raw 表达式禁止拼接用户输入**：update / where 中 `{{...}}` 包裹的内容是 raw SQL 表达式，会**原样拼接进 SQL，不做任何转义或参数化**。严禁将不可信 / 用户输入传入 update 值（尤其是 `{{...}}`），否则会造成 SQL 注入。raw 命令仅用于开发者硬编码的可信表达式（如 `{{a + 1}}`）；来自用户或外部的值应作为普通字段值传入（会被转义 / 参数化）。详见 [docs/docs/querying.md](docs/docs/querying.md) 的安全警示。
- **转义统一使用驱动实现**：WHERE / SET 值的转义已统一改用 mysql 驱动的 `SqlString.escape`。包内导出的遗留 `escape()` 工具不感知连接字符集（ANSI_QUOTES / GBK 等场景存在绕过风险），**不要依赖它做 SQL 注入防护**。
- 数据库账号密码请使用环境变量或密钥管理，不要写入代码与文档。

## Document

完整文档位于 [docs/](docs/)（MkDocs 结构，入口 [docs/index.md](docs/index.md)）：

- [快速上手](docs/docs/getting-started.md)
- [模型定义](docs/docs/model/definition.md) / [模型使用](docs/docs/model/usage.md)
- [查询语法](docs/docs/querying.md)（含 raw 表达式安全警示）
- [Yukari 记录对象](docs/docs/yukari.md)
- [2.0 升级指南](docs/docs/upgrade-2.0.md)
- API 参考：[docs/api/](docs/api/)

**Looking for document of 0.9? Click [HERE](https://github.com/XadillaX/Toshihiko/blob/0.9.0/README.md).**

> You can have a preview of the online docs **[HERE](http://docs.toshihikojs.com/en/latest/)**.

## Contribute

You're welcome to make Pull Request! Please read [CONTRIBUTING.md](https://github.com/XadillaX/Toshihiko/blob/master/CONTRIBUTING.md) first.

### Thanks to

|Avatar|User|
|------|----|
|![luicfer](https://avatars1.githubusercontent.com/u/8154651?v=3&s=60)|[@luicfer](https://github.com/luicfer)|
|![mapleincode](https://avatars0.githubusercontent.com/u/8831159?v=3&s=60)|[@mapleincode](https://github.com/mapleincode)|
|![plusmancn](https://avatars3.githubusercontent.com/u/4994682?v=3&s=60)|[@plusmancn](https://github.com/plusmancn)|


## License
[![FOSSA Status](https://app.fossa.io/api/projects/git%2Bgithub.com%2FXadillaX%2FToshihiko.svg?type=large)](https://app.fossa.io/projects/git%2Bgithub.com%2FXadillaX%2FToshihiko?ref=badge_large)
