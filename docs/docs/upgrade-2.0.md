# Toshihiko 2.0 升级指南 / Upgrade Guide

本文档描述 Toshihiko 2.0 相对于 1.x 的主要变更内容及使用方式。

This document describes the major changes in Toshihiko 2.0 compared to 1.x.

---

## 1. TypeScript 重写 / TypeScript Rewrite

项目已完全使用 TypeScript 重写，提供完整的类型提示。

The project has been fully rewritten in TypeScript with complete type hints.

```typescript
import Toshihiko from "toshihiko";

const toshihiko = new Toshihiko("mysql", {
    host: "localhost",
    username: "root",
    password: "",
    database: "test",
});
```

---

## 2. 装饰器定义模型 / Decorator-based Model Definition

### 2.1 `@Table` 和 `@Column` 装饰器

2.0 新增 `@Table` 和 `@Column` 装饰器，**必须**通过 class 定义模型（移除了旧的 `define(tableName, schema[])` 方式）。

```typescript
import { Table, Column, Type } from "toshihiko";

@Table("users")
class User {
    @Column({ type: Type.Integer, primaryKey: true, autoIncrement: true })
    id!: number;

    @Column({ type: Type.String })
    name!: string;

    @Column({ type: Type.Integer, allowNull: true })
    age!: number;

    @Column({ type: Type.Boolean, defaultValue: true })
    active!: boolean;

    @Column({ type: Type.Datetime })
    createdAt!: Date;

    @Column({ type: Type.Json, allowNull: true })
    metadata!: Record<string, any>;
}
```

### 2.2 `define()` 方法

`define()` 方法**仅接受装饰器类**作为参数：

```typescript
const model = toshihiko.define(User);

// 带选项
const model = toshihiko.define(User, { cache: false });
```

> ⚠️ **Breaking Change**: 不再支持 `define("tableName", [...schema])` 方式。

---

## 3. Where 条件校验 / Where Condition Validation

### 3.1 使用 class 属性名作为 key

`where()` 条件的 key **必须**是 class 的属性名（propertyKey），而非数据库列名。值必须符合对应字段类型。

```typescript
@Table("users")
class User {
    @Column({ type: Type.Integer, primaryKey: true })
    id!: number;

    // 数据库列名为 user_name，但 where 中使用属性名 userName
    @Column({ type: Type.String, name: "user_name" })
    userName!: string;

    @Column({ type: Type.Integer })
    age!: number;
}

const model = toshihiko.define(User);

// ✅ 正确：使用 class 属性名
const users = await model.where({ userName: "Alice" }).find();

// ✅ 正确：操作符条件
const adults = await model.where({ age: { $gte: 18 } }).find();

// ❌ 错误：使用数据库列名会抛出异常
// model.where({ user_name: "Alice" });
// Error: Unknown property "user_name" in where condition of model "users".
//        Valid class properties: id, userName, age.

// ❌ 错误：类型不匹配会抛出异常
// model.where({ age: "eighteen" });
// Error: Field "age" expects type "number" (Integer), but got string ("eighteen").
```

### 3.2 `$and` / `$or` 嵌套条件

逻辑操作符内的条件同样会被递归校验：

```typescript
// ✅ 顶层 $or
const result = await model.where({
    $or: [
        { userName: "Alice" },
        { age: { $gt: 18 } },
    ]
}).find();

// ✅ 顶层 $and
const result = await model.where({
    $and: [
        { age: { $gte: 18 } },
        { age: { $lte: 60 } },
    ]
}).find();

// ✅ 字段级 $and/$or
const result = await model.where({
    age: { $and: [{ $gte: 18 }, { $lte: 60 }] }
}).find();

// ❌ 嵌套条件中的错误同样会被捕获
// model.where({ $or: [{ unknownField: 1 }] });
// Error: Unknown property "unknownField" ...
```

### 3.3 支持的操作符

| 操作符 | 说明 | 示例 |
|--------|------|------|
| `$eq` / `===` | 等于 | `{ age: { $eq: 18 } }` |
| `$neq` / `!==` | 不等于 | `{ age: { $neq: 0 } }` |
| `$lt` / `<` | 小于 | `{ age: { $lt: 18 } }` |
| `$gt` / `>` | 大于 | `{ age: { $gt: 18 } }` |
| `$lte` / `<=` | 小于等于 | `{ age: { $lte: 60 } }` |
| `$gte` / `>=` | 大于等于 | `{ age: { $gte: 18 } }` |
| `$like` | 模糊匹配 | `{ userName: { $like: "%Ali%" } }` |
| `$in` | 包含于数组 | `{ id: { $in: [1, 2, 3] } }` |
| `$between` | 区间 | `{ age: { $between: [18, 60] } }` |
| `$and` | 逻辑与 | `{ age: { $and: [...] } }` |
| `$or` | 逻辑或 | `{ age: { $or: [...] } }` |

### 3.4 类型校验规则

| 字段类型 | 允许的值类型 |
|----------|-------------|
| `Type.Integer` | `number`（必须为整数） |
| `Type.Float` | `number` |
| `Type.String` | `string` |
| `Type.Boolean` | `boolean` 或 `0` / `1` |
| `Type.Datetime` | `Date` / `string` / `number` |
| `Type.Json` | 任意类型 |

> `null` 值仅在字段配置了 `allowNull: true` 时允许。

---

## 4. Yukari `getData()` 方法

查询返回的 Yukari 对象新增 `getData<T>()` 方法，直接返回关联 class 的实例：

```typescript
const yukari = await model.where({ id: 1 }).findOne();

// 获取 User 类实例（无需手动指定 class）
const user = yukari.getData<User>();
console.log(user.name);    // 直接访问 class 属性
console.log(user.age);
```

> `$dataClass` 现在是必选的，所有通过 `define(Class)` 创建的模型返回的 Yukari 都自动关联对应的 class。

---

## 5. 模型自动生成器 / Model Generator

### 5.1 `initModel()` 从数据库生成模型

```typescript
const toshihiko = new Toshihiko("mysql", {
    host: "localhost",
    username: "root",
    password: "",
    database: "test",
    modelPath: "./models",  // 模型文件输出/加载路径
});

// 从数据库读取所有表结构，生成 TypeScript class 文件
await toshihiko.initModel({ overwrite: true });
```

生成的文件示例（`./models/users.ts`）：

```typescript
import { Table, Column, Type } from "toshihiko";

@Table("users")
export class Users {
    @Column({ type: Type.Integer, primaryKey: true, autoIncrement: true })
    id!: number;

    @Column({ type: Type.String })
    name!: string;

    @Column({ type: Type.Integer, allowNull: true })
    age!: number;
}
```

### 5.2 `modelPath` 自动加载

配置 `modelPath` 后，实例化 Toshihiko 时会自动扫描该路径下所有带 `@Table` 装饰器的 class 并注册为模型：

```typescript
const toshihiko = new Toshihiko("mysql", {
    host: "localhost",
    username: "root",
    password: "",
    database: "test",
    modelPath: "./models",
});

// 模型已自动加载，通过 models Map 访问
const userModel = toshihiko.models.get("users");
```

---

## 6. ToshihikoOptions 类型增强

`ToshihikoOptions` 现在继承 mysql2 的 `PoolOptions`，提供完整的连接池参数类型提示：

```typescript
const toshihiko = new Toshihiko("mysql", {
    host: "localhost",
    user: "root",
    password: "",
    database: "test",

    // mysql2 PoolOptions 参数均有类型提示
    connectionLimit: 10,
    queueLimit: 0,
    waitForConnections: true,

    // Toshihiko 扩展参数
    username: "root",
    showSql: true,
    modelPath: "./models",
    cache: {
        type: "memcached",
        servers: "127.0.0.1:11211",
    },
});
```

---

## 7. 其他变更 / Other Changes

- **dayjs** 替代 moment 处理日期
- **原生 Promise** 替代 bluebird
- **Jest + ts-jest** 替代 mocha + should + istanbul
- **Node.js >= 16.0** 最低版本要求
- 所有源文件添加中英文双语注释
