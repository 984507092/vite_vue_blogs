---
title: "sqlite3与CRUD"
description: "Python 高级：sqlite3与CRUD，含原资料示例、练习与排错线索。"
stage: "03-高级"
source: "D:/study/小满zs/Python Agent/docs/高级/05-数据库与ORM.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# sqlite3与CRUD

<MechanismDiagram id="backend-database-transaction" title="事务边界：相关修改共同提交，异常共同回滚" />

**读图：** 左列取得事务连接或限定 tx 客户端，在同一上下文中执行相关读写并检查业务约束；全部成功才 COMMIT。右列由异常或冲突进入 ROLLBACK，随后归还连接或结束事务作用域。箭头表示本地数据库事务的提交控制，不保证网络副作用回滚，也不保证任意隔离级别都消除所有竞争。把回调中的全局客户端调用误当 tx 查询会越出图中边界。

> **来源说明**：本页整理自用户提供的本地资料「高级/05-数据库与ORM.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 4 页：[SQL与索引](05-01-SQL与索引.md) · [sqlite3与CRUD](05-02-sqlite3与CRUD.md) · [SQLAlchemy模型查询与集成](05-03-SQLAlchemy模型查询与集成.md) · [事务连接池与迁移](05-04-事务连接池与迁移.md)。所有正文均保留；本页对应原稿第 65–156 行。

## 本页跟学准备

**目标与概念**：理解“sqlite3与CRUD”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[SQL与索引](05-01-SQL与索引.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 一句话：解决「数据只存在内存和 txt 里，一重启就丢、一并发就乱」的问题，用 SQL 和 SQLAlchemy 把数据持久化、可查询、可维护。

## 原稿知识点与操作

## 5. Python 内置 sqlite3

SQLite 不需要安装服务器，一个文件就是一个数据库，适合学习、桌面应用和小型服务。

```python
import sqlite3

conn = sqlite3.connect("demo.db")          # 文件不存在会自动创建
conn.row_factory = sqlite3.Row             # 查询结果支持 row["列名"]
cur = conn.cursor()
cur.execute("""
    CREATE TABLE IF NOT EXISTS todos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0
    )
""")
cur.execute("INSERT INTO todos (title, done) VALUES (?, ?)", ("学习 sqlite3", 0))
conn.commit()                              # 写操作必须提交才落盘

cur.execute("SELECT id, title, done FROM todos WHERE done = ?", (0,))
for row in cur.fetchall():
    print(row["id"], row["title"], row["done"])

conn.close()
```

`connect` 建立连接，`cursor` 执行 SQL，`commit` 提交事务，`close` 释放连接。`with conn:` 会在代码块结束时自动提交，异常时自动回滚，但**不会关闭连接**：

```python
with sqlite3.connect("demo.db") as conn:
    conn.execute("INSERT INTO todos (title) VALUES (?)", ("事务里的任务",))
```

参数化查询是防注入的关键。`?` 是位置参数，`:name` 是命名参数，驱动会负责转义，不要把用户输入拼进 SQL：

```python
# 正确：参数化
cur.execute("SELECT * FROM todos WHERE title = ?", (title,))
cur.execute("SELECT * FROM todos WHERE title = :title", {"title": title})

# 错误：字符串拼接
cur.execute(f"SELECT * FROM todos WHERE title = '{title}'")
```

如果 `title` 是 `' OR '1'='1`，拼接后的 SQL 条件永远为真，整张表都会被读出来；参数化查询会把它当成普通字符串。

## 6. 完整 CRUD 示例

下面这段代码可以直接运行，覆盖建表、增、查、改、删：

```python
import sqlite3

conn = sqlite3.connect("crud.db")
conn.row_factory = sqlite3.Row
cur = conn.cursor()

cur.execute("""
    CREATE TABLE IF NOT EXISTS todos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0
    )
""")

cur.execute("INSERT INTO todos (title, done) VALUES (?, ?)", ("学习数据库", 0))
todo_id = cur.lastrowid
conn.commit()
print("新增 id:", todo_id)

cur.execute("SELECT id, title, done FROM todos WHERE id = ?", (todo_id,))
print("详情:", dict(cur.fetchone()))

cur.execute("UPDATE todos SET done = ? WHERE id = ?", (1, todo_id))
conn.commit()
cur.execute("SELECT id, title, done FROM todos WHERE id = ?", (todo_id,))
print("更新后:", dict(cur.fetchone()))

cur.execute("SELECT id, title, done FROM todos ORDER BY id")
print("列表:", [dict(row) for row in cur.fetchall()])

cur.execute("DELETE FROM todos WHERE id = ?", (todo_id,))
conn.commit()
cur.execute("SELECT COUNT(*) AS total FROM todos")
print("剩余:", cur.fetchone()["total"])

conn.close()
```

注意 `lastrowid` 只在插入后有效，`fetchone()` 没有结果时返回 `None`，`fetchall()` 返回列表。生产代码要把连接放进 `try/finally` 或用连接池，避免异常时连接泄漏。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“sqlite3与CRUD”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[SQL与索引](05-01-SQL与索引.md)
- 下一知识点：[SQLAlchemy模型查询与集成](05-03-SQLAlchemy模型查询与集成.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
