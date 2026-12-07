---
title: Express 服务与路由：方法、路径和参数契约
description: 区分路径参数、查询参数和JSON正文，用真实服务核对合法值、错误值与状态码。
track: nest
stage: 09-HTTP框架与模块基础
order: 53
date: 2026-12-04
sources:
  - https://expressjs.com/en/guide/routing.html
  - https://expressjs.com/en/api.html
---

# Express 服务与路由：方法、路径和参数契约

<MechanismDiagram id="backend-http-input-response" title="HTTP 输入：字节限额、解析、契约和业务逐层推进" />

**读图：** 请求先匹配方法与路径，检查媒体类型并受限读取真实正文，随后解码、解析和运行时验证，最后才执行业务。左列箭头是正常处理依赖，右列为可在发头前返回的受控错误；业务开始流式响应之后不能再改成 JSON 错误状态。块边界不是 JSON 边界，Content-Length 也不能代替实际字节计数；停止缓存与是否继续排空、何时关闭连接是另外的资源政策。

## 路由首先是协议入口

前置是上一课的应用与监听。本课目标是把请求方法、路径匹配和参数位置说清楚，能够写出受控的成功与失败响应。路由不是前端页面地址的别名；一个服务可以在 GET /items 读取，在 POST /items 创建，两者路径相同而行为不同。设计时应先确定输入、成功状态和失败类型，再写处理器。

路径参数用于标识某个资源，例如 /items/7 的 7；查询参数常用于分页和过滤，例如 limit=2；正文承载较复杂输入。它们来自不同位置，都属于外部数据。查询可能是数组或对象形态，路径数字仍先是文本；不能写 Number(value) 后只判断不是 NaN，因为空字符串、指数、无穷和超大整数可能不符合业务协议。

## 明确转换，而不是猜测

实验的路径编号要求正十进制整数文本，再转换为安全整数。limit 必须是单一数字文本，转换后限制在一到二十。先判断原始形态，再判断数值范围，两步各有作用。正则匹配不等于数值一定在安全范围；整数检查也不决定业务允许的上限。把这些限制写进接口契约，客户端才能稳定处理错误。

```ts
app.get('/items/:id', (request, response) => {
  const rawId = request.params.id
  const rawLimit = request.query.limit ?? '10'
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)
    || typeof rawLimit !== 'string' || !/^\d+$/.test(rawLimit)) {
    response.status(400).json({ error: 'invalid_parameters' })
    return
  }
  const id = Number(rawId)
  const limit = Number(rawLimit)
  if (!Number.isSafeInteger(id) || !Number.isInteger(limit) || limit < 1 || limit > 20) {
    response.status(400).json({ error: 'invalid_parameters' })
    return
  }
  response.json({ id, limit })
})
```

这是包内真实路由，不是完整数据库查询。返回编号和 limit 用于证明转换，不能把它当成已查到编号对应记录。实际业务还需要授权与不存在资源的判断。后面的 Nest 版本将展示通过服务读取记录、资源缺失时返回 404，二者验证的是不同层次。

## 正文与响应的设计

POST /items 由 express.json 解析正文后，显式检查必须是对象、仅允许 title、title 是去除首尾空白后的一到八十字符字符串。它不会相信额外 owner 或 role 字段。创建教学响应使用 201，数据错误为 400，未知路径为 404。正文解析器解决 JSON 语法，不替代这些业务形态校验。

本实验原生 Express 入口返回固定教学编号一，没有持久仓库，也不会因多次 POST 自动形成数据库。这样可以集中观察路由与协议，但必须说明边界；若要练习真实读写，请使用同包 Nest NotesService，不能把路由返回一个对象就宣传为完整 CRUD 服务。

## 完整可执行观察

下载 [实验包](/learning/http-frameworks-lab.zip)，根目录 `npm ci`、`npm run build`，执行 `node lessons/lesson-02.mjs`。下面是脚本全文，support 会创建真实环回 HTTP 服务并在结束时关闭。

```js
import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  assert.deepEqual(await (await fetch(`${base}/items/7?limit=2`)).json(), { id: 7, limit: 2 })
  assert.equal((await fetch(`${base}/items/word`)).status, 400)
  assert.equal((await fetch(`${base}/absent`)).status, 404)
  const response = await fetch(`${base}/items`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: ' route ' }),
  })
  assert.equal(response.status, 201)
  assert.deepEqual(await response.json(), { id: 1, title: 'route' })
  console.log('path, query, body, method and status verified')
})
```

输入含合法编号、非法编号、未知路径和正文；预期分别证明 200、400、404、201 与清洗后的 title。不能只判断 fetch 没抛错，因为 HTTP 错误状态默认仍返回 Response；断言状态和正文才能确认协议行为。网络连接失败、服务器返回失败和响应 JSON 损坏也要分别定位。

## 顺序与版本相关的坑

路由匹配成功不代表服务已经执行资源操作。特别是读取接口，必须区分“参数能够解析”和“记录确实存在”；不要让测试只断言回显输入就宣称覆盖了数据库读取。

静态路径和参数路径有可能竞争，例如 /items/new 与 /items/:id。把更具体入口清晰注册，并测试冲突路径，不要依赖读者猜测先后。Express5 使用的路径语法与某些旧教程不同，通配、可选部分和保留符号应按当前文档确认；把整段旧正则字符串直接粘贴进新路由可能在启动时就失败。

练习为 limit 增加零、重复参数、超大数字三个失败输入，说明每项由哪一步拒绝。再设计更新接口的状态和输入，不需要新增生产认证系统，但要在契约上注明授权前置。验收提交请求方法、参数位置、状态与正文对照，解释语法有效为什么仍可能业务无效。参考：[Express 路由](https://expressjs.com/en/guide/routing.html)。

[上一课](./01-Express是什么.md) · [下一课](./03-Express中间件.md) · [阶段目录](./index.md)
