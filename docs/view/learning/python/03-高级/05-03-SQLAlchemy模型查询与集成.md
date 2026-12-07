---
title: "SQLAlchemy模型查询与集成"
description: "Python 高级：SQLAlchemy模型查询与集成，含原资料示例、练习与排错线索。"
stage: "03-高级"
source: "D:/study/小满zs/Python Agent/docs/高级/05-数据库与ORM.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# SQLAlchemy模型查询与集成

<MechanismDiagram id="python-fastapi-yield-dependency" title="FastAPI yield 依赖：资源清理时点取决于 scope 与版本" />

**读图：** 依赖在 yield 前取得资源，提供值给 endpoint。支持显式 scope 的版本中，function scope 在处理函数返回后、响应发送前退出；request scope 可覆盖响应发送，适合仍需资源的流式过程。两条分支是不同配置，不会在一次请求同时执行；具体默认与历史行为需核对已安装版本。异常展开仍应清理并传播正确原因，后台任务需建立自己的资源，不能延用已结束请求的会话。

> **来源说明**：本页整理自用户提供的本地资料「高级/05-数据库与ORM.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 4 页：[SQL与索引](05-01-SQL与索引.md) · [sqlite3与CRUD](05-02-sqlite3与CRUD.md) · [SQLAlchemy模型查询与集成](05-03-SQLAlchemy模型查询与集成.md) · [事务连接池与迁移](05-04-事务连接池与迁移.md)。所有正文均保留；本页对应原稿第 157–372 行。

## 本页跟学准备

**目标与概念**：理解“SQLAlchemy模型查询与集成”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[sqlite3与CRUD](05-02-sqlite3与CRUD.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 一句话：解决「数据只存在内存和 txt 里，一重启就丢、一并发就乱」的问题，用 SQL 和 SQLAlchemy 把数据持久化、可查询、可维护。

## 原稿知识点与操作

## 7. 为什么用 ORM

ORM（对象关系映射）把「表」映射成「类」，「行」映射成「对象」，「列」映射成「属性」。你不用手写重复的 SQL，但底层仍然执行 SQL。

| 维度 | 手写 SQL | ORM |
|---|---|---|
| 对象映射 | 手动把行转成字典/对象 | 查询直接返回对象 |
| 防注入 | 必须记得参数化 | 默认参数绑定 |
| 可移植 | SQLite 和 PostgreSQL 语法有差异 | 换方言只改连接串 |
| 关系管理 | 手动 JOIN、手动组装 | `relationship` 自动关联 |
| 维护 | 字段改名要全局搜 SQL | 改模型属性即可 |
| 学习成本 | 会 SQL 就行 | 要理解 Session、事务、加载策略 |

ORM 不是「不用懂 SQL」。不懂 SQL 就看不懂慢查询、执行计划和 N+1。正确姿势是：用 ORM 写日常增删改查，用 SQL 和日志分析性能问题。

## 8. SQLAlchemy 2.0：模型与建表

先安装：

```powershell
py -m pip install sqlalchemy alembic
```

SQLAlchemy 2.0 用 `DeclarativeBase`、`Mapped`、`mapped_column` 声明模型：

```python
from sqlalchemy import ForeignKey, String, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    todos: Mapped[list["Todo"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )

class Todo(Base):
    __tablename__ = "todos"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(100))
    done: Mapped[bool] = mapped_column(default=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    owner: Mapped[User] = relationship(back_populates="todos")
```

`Mapped[int]` 对应 `INTEGER NOT NULL`，`Mapped[str | None]` 对应可空列；`mapped_column` 配置主键、外键、默认值、索引。`create_all` 只创建缺失的表，不会改已有表结构，所以生产环境要用迁移工具。

SQLite 默认不强制外键，连接时要先打开，再建表：

```python
from sqlalchemy import event

engine = create_engine("sqlite:///app.db", echo=True)

@event.listens_for(engine, "connect")
def enable_sqlite_fk(dbapi_conn, _):
    dbapi_conn.execute("PRAGMA foreign_keys=ON")

Base.metadata.create_all(engine)
```

## 9. Session：增删改查

Session 是「工作单元」：你在内存里增删改对象，`commit` 时统一写库，失败则 `rollback`。

```python
from sqlalchemy import select
from sqlalchemy.orm import Session

with Session(engine) as session:
    user = User(name="小明")
    todo = Todo(title="学习 SQLAlchemy", owner=user)
    session.add(todo)                 # 加入待提交队列
    session.commit()                  # 真正写库
    print(todo.id, todo.owner.name)   # 提交后 id 已回填

with Session(engine) as session:
    todo = session.get(Todo, 1)       # 按主键查
    print(todo.title)
    todo.done = True                  # 修改属性
    session.commit()

with Session(engine) as session:
    todos = session.scalars(select(Todo)).all()   # 查列表
    for item in todos:
        print(item.id, item.title)

with Session(engine) as session:
    todo = session.get(Todo, 1)
    session.delete(todo)              # 删除
    session.commit()

with Session(engine) as session:
    try:
        session.add(User(name="小明"))   # name 有唯一约束，重复插入会失败
        session.commit()
    except Exception:
        session.rollback()            # 失败回滚，Session 仍可继续使用
        print("回滚成功")
```

关键规则：`with Session(engine)` 结束时会 `close()`，未提交的修改会被回滚；`commit()` 之后对象默认过期，再访问属性会重新查库，设置 `expire_on_commit=False` 可以避免。`session.get` 按主键查，`session.scalars(select(...))` 查列表，`session.execute` 返回 `Result`，需要自己取 `scalars()`。

## 10. 一对多关系

`User.todos` 和 `Todo.owner` 是一对多的两端：

- `ForeignKey("users.id")` 在数据库层建立外键。
- `relationship(back_populates="todos")` 在 Python 层建立双向访问。
- `cascade="all, delete-orphan"` 表示删除用户时一并删除其任务。

```python
from sqlalchemy import select
from sqlalchemy.orm import Session

with Session(engine) as session:
    user = User(name="小红", todos=[Todo(title="读书"), Todo(title="跑步")])
    session.add(user)
    session.commit()
    print(user.todos[0].title)        # 直接访问关联对象

with Session(engine) as session:
    user = session.scalars(select(User).where(User.name == "小红")).one()
    for todo in user.todos:
        print(todo.title)
```

`back_populates` 两边必须写对方的关系属性名，写错不会报错但双向同步失效。只配 `ForeignKey` 不配 `relationship` 也能存，但取关联数据要手动 JOIN。多对多需要中间表和 `secondary` 参数，初学阶段先把一对多写熟。

> **映射校注（2026-12-07）**：原稿“写错不会报错”不能作为 SQLAlchemy 的保证。`back_populates` 引用不存在或不匹配的关系属性，可能在 mapper 配置、首次查询或实例化时抛出映射错误；应通过实际映射初始化和双向赋值验证。外键约束、ORM 关系属性和数据库事务也是不同层次。[SQLAlchemy 官方双向关系说明](https://docs.sqlalchemy.org/en/20/orm/basic_relationships.html#one-to-many)

## 11. 查询：select、where、order_by、limit、分页

SQLAlchemy 2.0 统一用 `select()` 构造查询：

```python
from sqlalchemy import func, select
from sqlalchemy.orm import Session

with Session(engine) as session:
    stmt = (
        select(Todo)
        .where(Todo.done.is_(False), Todo.title.like("%SQL%"))
        .order_by(Todo.id.desc())
        .limit(10)
        .offset(0)
    )
    todos = session.scalars(stmt).all()
    print([t.title for t in todos])

    total = session.scalar(select(func.count()).select_from(Todo))
    print("总数:", total)
```

`where` 可以链式叠加多个条件，等价于 SQL 的 `AND`；`or_` 表达 `OR`，`in_` 表达 `IN`，`between` 表达范围。`limit` + `offset` 是页大小为 10 的分页：第 1 页 offset 0，第 2 页 offset 10。深分页用「上一页最后一条的 id」做游标更稳，`WHERE id < last_id ORDER BY id DESC LIMIT 10`。

## 12. FastAPI 集成：依赖注入 Session 与 lifespan

数据库连接不能每个请求新建、也不能全局共享一个 Session。标准做法是「每个请求一个 Session」，用 `yield` 依赖自动关闭：

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

engine = create_engine(
    "sqlite:///./app.db",
    connect_args={"check_same_thread": False},   # FastAPI 同步接口跑在线程池
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

`TodoOut` 要开启 `from_attributes=True`，否则返回 ORM 对象会校验失败：

```python
from pydantic import BaseModel, ConfigDict

class TodoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    done: bool
    user_id: int
```

应用启动时建表，关闭时释放连接池：

```python
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI
from sqlalchemy import select
from sqlalchemy.orm import Session

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)     # 开发环境；生产用 Alembic
    yield
    engine.dispose()                     # 关闭连接池

app = FastAPI(lifespan=lifespan)

@app.get("/todos", response_model=list[TodoOut])
def list_todos(db: Session = Depends(get_db)):
    return db.scalars(select(Todo).order_by(Todo.id)).all()
```

同步 `def` 接口配合同步 Session，FastAPI 会把它放进线程池；不要写成 `async def` 再调用阻塞的 Session，否则会卡住事件循环。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“SQLAlchemy模型查询与集成”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[sqlite3与CRUD](05-02-sqlite3与CRUD.md)
- 下一知识点：[事务连接池与迁移](05-04-事务连接池与迁移.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
