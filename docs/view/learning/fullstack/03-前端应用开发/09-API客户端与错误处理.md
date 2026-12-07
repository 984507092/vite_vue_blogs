---
title: "API客户端与错误处理"
description: "封装 fetch 的状态判断、响应解析和运行验证，处理取消、超时与重复写入风险。"
track: fullstack
stage: "03-前端应用开发"
order: 9
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch"
  - "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal"
  - "https://www.typescriptlang.org/docs/handbook/2/narrowing.html"
---

# API客户端与错误处理

<MechanismDiagram id="fullstack-api-error-boundary" title="API客户端：分清传输、状态、解析与业务失败" />

**读图：** 请求首先可能因网络或取消而没有可用响应；得到 Response 后仍要判断 HTTP 状态，再按契约解析并验证结构。只有通过这些边界的数据才能变为页面的成功状态。迟到响应需要与当前请求身份或版本比较，避免旧结果覆盖新选择。服务端错误详情应受控，页面保留输入、结束 loading 并提供合适恢复，不能把所有失败转成空列表。

## 目标与前置

API 客户端是前端集中访问服务端的边界层，负责 URL、HTTP 结果和数据解析；页面负责把结果转成产品状态。先掌握异步、TypeScript 和 HTTP，本篇实现一个读取任务的函数。以下为现代浏览器中的 TypeScript 模块片段，假定 /api/tasks/t1 已由本地代理或同源服务提供。

## 四种失败要分清

网络失败可能根本没有可读响应；HTTP 失败有状态码，如 401、404；解析失败表示内容不是预期 JSON；契约失败表示 JSON 格式正确但字段不符合约定。业务界面需要分别决定提示、重试和跳转，不能把所有异常都显示成“网络错误”。

fetch 对 404、500 通常仍兑现 Promise，必须检查 response.ok。json 也可能失败，204 没有响应体更不能无条件解析。TypeScript 泛型或 as 断言不会验证网络数据；运行时检查应在 API 边界完成，页面拿到的才是可信结构。

## 实现一个小而明确的读取函数

~~~typescript
// api/tasks.ts，浏览器 TypeScript 片段
type Task = { id: string; title: string };
export class ApiError extends Error {
  constructor(public status: number) {
    super("HTTP " + status);
  }
}
function parseTask(value: unknown): Task {
  if (typeof value !== "object" || value === null) throw new Error("非法任务");
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.title !== "string") {
    throw new Error("任务字段不匹配");
  }
  return { id: row.id, title: row.title };
}
export async function getTask(id: string, signal?: AbortSignal): Promise<Task> {
  const response = await fetch("/api/tasks/" + encodeURIComponent(id), {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) throw new ApiError(response.status);
  return parseTask(await response.json());
}
~~~

正常响应 {"id":"t1","title":"Read API"} 应得到 Task；404 应抛 ApiError；{"id":1} 应在解析边界失败。encodeURIComponent 避免 ID 中的保留字符改变路径结构，但不证明 ID 合法或用户有权限。此读取函数预期必有任务正文，删除接口若返回 204，应另定义返回 void 的处理。

## 超时、重试与界面状态

页面创建 AbortController，把 signal 交给函数，在切换任务或卸载时取消。超时可以由计时器触发 abort，并在 finally 清除计时器；取消错误应与真正的服务器故障区别。集中处理应保留请求关联编号等诊断信息，避免把内部栈或敏感请求数据直接展示给用户。

重试适合明确可重试的暂时失败，并应限制次数、使用退避。GET 查询通常较容易重试，POST 创建不能只凭连接超时就再次发送，因为服务器可能已经提交。幂等键与结果查询需要前后端共同约定。

API 层不宜在每次 401 都直接操作路由或显示弹窗，否则多个并发失败会连发提示。可由应用级流程收口会话失效，页面再决定保留输入、刷新还是重登。接口契约应统一正常与错误格式，但文件下载、流式响应等应有独立解析路径。

## 练习与验收

请求体和响应体通常只能按流消费一次。调试时先读取 text 再调用 json，可能因为正文已使用而失败；需要同时保留原文和解析结果时，应明确采用克隆或先读原文后自行解析，并限制日志体积。也不要把整个错误响应永久缓存成成功数据。

用浏览器网络拦截或本地服务分别返回成功、404、500、非法 JSON 与错误字段，记录页面动作。快速切换任务，确保旧结果不会覆盖新页面。验收时说明每种失败发生在哪一层，并解释为什么统一 fetch 泛型不足以保证运行安全。

## 官方参考

[使用 Fetch](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch) 定义响应语义；[AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal) 提供取消机制。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
