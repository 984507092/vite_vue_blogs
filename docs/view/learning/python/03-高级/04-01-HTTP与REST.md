---
title: "HTTP与REST"
description: "Python 高级：HTTP与REST，含原资料示例、练习与排错线索。"
stage: "03-高级"
source: "D:/study/小满zs/Python Agent/docs/高级/04-Web开发.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

> **来源说明**：本页整理自用户提供的本地资料「高级/04-Web开发.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 4 页：[HTTP与REST](04-01-HTTP与REST.md) · [FastAPI请求响应与依赖](04-02-FastAPI请求响应与依赖.md) · [中间件文件与鉴权](04-03-中间件文件与鉴权.md) · [接口测试与Web验收](04-04-接口测试与Web验收.md)。所有正文均保留；本页对应原稿第 1–88 行。

## 本页跟学准备

**目标与概念**：理解“HTTP与REST”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：按阶段目录完成此前知识点，再开始本组主题。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

## 原稿知识点与操作

# 04 Web 开发

<MechanismDiagram id="backend-http-input-response" title="HTTP 输入：字节限额、解析、契约和业务逐层推进" />

**读图：** 请求先匹配方法与路径，检查媒体类型并受限读取真实正文，随后解码、解析和运行时验证，最后才执行业务。左列箭头是正常处理依赖，右列为可在发头前返回的受控错误；业务开始流式响应之后不能再改成 JSON 错误状态。块边界不是 JSON 边界，Content-Length 也不能代替实际字节计数；停止缓存与是否继续排空、何时关闭连接是另外的资源政策。

> 一句话：解决「功能只能在本机用脚本跑，别人无法调用」的问题，用 FastAPI 把 Python 函数变成有类型校验、自动文档、可测试的 HTTP 接口。

## 1. HTTP 基础

HTTP 是「请求—响应」协议。请求由请求行、请求头、空行、请求体组成：

```text
POST /todos?dry_run=true HTTP/1.1
Host: 127.0.0.1:8000
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.xxx.yyy

{"title": "学习 FastAPI", "done": false}
```
响应由状态行、响应头、空行、响应体组成：

```text
HTTP/1.1 201 Created
Content-Type: application/json
Location: /todos/1

{"id": 1, "title": "学习 FastAPI", "done": false}
```
GET 通常没有请求体，参数放查询字符串里。空行是头和体的分界线，空行之后全是体。以 `https://api.example.com:443/v1/todos/1?done=false&limit=10#comments` 为例：

| 部分 | 值 | 说明 |
|---|---|---|
| scheme | `https` | 协议，常见 http / https |
| host | `api.example.com` | 域名或 IP，端口默认 80/443，可省略 |
| path | `/v1/todos/1` | 资源路径，v1 是版本，todos 是资源，1 是 id |
| query | `done=false&limit=10` | 查询参数，用于过滤、排序、分页 |
| fragment | `comments` | 片段，只给浏览器用，不发给服务器 |

写接口时只关心 path 和 query：path 定位资源，query 修饰查询。

| 方向 | 头 | 作用 |
|---|---|---|
| 请求 | `Host` | 目标域名 |
| 请求 | `Content-Type` | 请求体格式，如 `application/json` |
| 请求 | `Authorization` | 认证信息，如 `Bearer <token>` |
| 响应 | `Content-Type` | 响应体格式，如 `application/json; charset=utf-8` |
| 响应 | `Location` | 新资源地址，常配 201/3xx |

## 2. 方法语义与状态码

| 方法 | 用途 | 请求体 | 幂等 | 安全 | 典型路径 |
|---|---|---|---|---|---|
| GET | 查询 | 无 | 是 | 是 | `GET /todos` |
| POST | 创建 / 触发动作 | 有 | 否 | 否 | `POST /todos` |
| PUT | 全量替换 | 有 | 是 | 否 | `PUT /todos/1` |
| PATCH | 部分更新 | 有 | 否 | 否 | `PATCH /todos/1` |
| DELETE | 删除 | 通常无 | 是 | 否 | `DELETE /todos/1` |

**幂等**：执行一次和多次，服务器最终状态相同。POST 每次新建记录，不幂等；PATCH 是否幂等取决于实现，工程上按不幂等对待。**安全**：不改变服务器状态，只有 GET、HEAD、OPTIONS 安全，所以不要用 GET 做删除。

| 类别 | 常用码 | 场景 |
|---|---|---|
| 2xx 成功 | 200 / 201 / 204 | 查询成功 / 创建成功 / 删除成功无响应体 |
| 3xx 重定向 | 301 / 302 / 307 | 永久 / 临时 / 保持原方法和请求体 |
| 4xx 客户端错误 | 400 | 请求格式或业务参数错误 |
| | 401 / 403 | 未认证 / 已认证但无权限 |
| | 404 / 405 | 资源不存在 / 方法不允许 |
| | 422 | 参数结构正确但校验失败，FastAPI 默认 |
| 5xx 服务端错误 | 500 | 未捕获异常 |
| | 502 / 503 / 504 | 上游无效 / 不可用 / 超时 |

记忆方法：4xx 是「你的请求有问题」，5xx 是「我的服务有问题」。401 问「你是谁」，403 问「你能不能」。

## 3. REST 设计规范

REST 的核心是「URL 表示资源，方法表示动作」。五条规则：

1. 资源用名词复数：`/todos`，不用 `/todo` 或 `/getTodos`。
2. 从属关系用层级：`/users/1/todos` 表示用户 1 的任务。
3. 过滤、排序、分页用查询参数：`/todos?done=true&sort=-created_at&limit=20`。
4. 版本化放路径：`/api/v1/todos`，升级开 `v2`，不破坏老客户端。
5. 动作用方法表达：删除是 `DELETE /todos/1`，不是 `GET /deleteTodo?id=1`。

| 坏 URL | 好 URL | 原因 |
|---|---|---|
| `GET /getAllTodos` | `GET /todos` | 方法已表达「获取」，URL 不该带动词 |
| `GET /todos?userId=1` | `GET /users/1/todos` | 从属资源用层级 |
| `GET /api/getTodoById?id=1&v=2` | `GET /api/v2/todos/1` | 版本和资源标识放路径 |

登录、支付回调、批量导入这类「动作型」接口允许 `POST /auth/login`，但不要把所有接口都写成 RPC 风格。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“HTTP与REST”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[性能优化](03-性能优化.md)
- 下一知识点：[FastAPI请求响应与依赖](04-02-FastAPI请求响应与依赖.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
