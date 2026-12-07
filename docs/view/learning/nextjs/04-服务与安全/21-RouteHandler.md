---
title: "Route Handler：HTTP输入输出契约"
description: "实现真实Request与Response入口，验证认证、媒体类型、字节限额和状态码。"
track: nextjs
stage: 04-服务与安全
order: 21
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/api-reference/file-conventions/route
---

# Route Handler：HTTP输入输出契约

<MechanismDiagram id="nextjs-action-security" title="Server Action的重新授权与变更" />

**读图：** 每次Action先读取当前会话，再检查可信Origin、字段与资源归属；仓库在变更边界比较revision，成功提交后再失效和跳转。预期校验或冲突返回表单错误，保留用户输入；不能在catch里吞掉redirect控制流。pending和确认弹窗改善交互，但不能替代服务器拒绝。

页面读数据不需要自己HTTP绕行，但外部客户端、测试或移动端仍需要稳定JSON接口。前置是HTTP与核心校验。本课将Route Handler作为公开输入输出边界，使用标准Request/Response，不把框架文件约定当自动认证。

## 文件到HTTP方法

app/api/notes/route.ts导出GET与POST，对应列表与创建；动态[id]/route.ts导出GET、PUT、DELETE。框架根据方法分派，unsupported方法有对应行为。Handler不渲染page布局，它直接返回Response与状态。

锁定版本动态context.params需要await。runtime='nodejs'明确文件仓库依赖Node能力，不能部署到缺少相应文件API的环境后期待自动兼容。服务器函数名和客户端URL是两套接口，要通过测试连接。

## 项目的完整薄入口

动态路由中的结构如下，实际文件可直接运行：

```ts
import { notesApi } from '../../../../src/lib/server';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  return notesApi.get(request, (await context.params).id);
}
export async function PUT(request: Request, context: Context) {
  return notesApi.update(request, (await context.params).id);
}
```

notesApi负责会话、Origin、正文、归属与错误映射。薄路由不是把规则省略，而是避免页面、Action、API各实现一套不一致逻辑。src/lib/server标server-only，Client不能直接导入这个组合层。

## 输入按字节和结构两层限制

JSON媒体类型不等于正文合法。readBoundedJson逐块累计实际字节，超过32KiB取消读取并返回413；UTF-8或JSON错误400，媒体类型不符415。Content-Length只能提示，不能代替实际流计数。业务正文另限12000 UTF-8字节，常见中文约4000字；传输预算为JSON转义、标题和标签留余量，不能把12000个中文字符与12000字节混同。

解析后parseNoteInput限制标题、正文、标签和未知字段，revision单独解析。JSON形状、业务字段和授权是不同层。TypeScript泛型只检查编译代码，不会替不可信HTTP正文验证结构。

## 认证与归属

无有效会话返回401，跨Origin写入403，其他用户记录404，版本冲突409。owner只来自签名会话，不接收正文里的owner。攻击者即使知道id，也不能通过更换字段读改删他人资料。

缺失Origin写入也拒绝，这是项目本地HTTP契约；命令行测试需显式设置可信Origin。APP_ORIGIN固定为浏览器可见源，避免服务器内部Request.url或反向代理重写让来源比较失真。生产部署要按真实入口配置，不信任任意转发头。

## 返回值与缓存

Response.json设置状态与JSON，私有结果加private,no-store和nosniff。错误响应只给允许公开的信息，存储故障500不泄漏路径或全文。正常404与权限隐藏策略一致，不把所有异常都吞成404。

GET不执行写副作用，变更使用对应方法。Route Handler默认缓存规则也随Next版本与模式不同，项目不依赖隐式默认，对私有API显式不缓存。公开GET若要缓存，应另设计键、失效与用户范围。

## 测试不只看函数

### 请求方法与返回协议不能混用

读取使用GET，创建POST，替换或更新PUT，删除DELETE，具体选型可以按业务调整，但客户端与服务器必须一致。不要为了方便把删除挂在GET查询参数上，浏览器预取、爬虫或代理重试都可能误触副作用。响应状态也要与正文一致，不能失败对象仍返回200让调用者只凭response.ok误判。

本项目错误响应稳定为error字段，成功为data。调用者先判断HTTP状态，再解析允许结构；没有正文的响应不能盲目json。数据协议、状态码与缓存头共同组成契约，Route Handler只是承载入口，正确语义仍由应用和测试维护。

核心api.test使用标准Request直接调用共享服务，证明契约逻辑；test:http请求运行中的Next，证明路由参数、Cookie、响应和SSR连接。两者不同层，不能把纯函数通过叫真实网络验收。

运行npm run test:http前按README启动3600并设置同一教学码。脚本只允许loopback，创建专属验收记录，验证401、400、201、跨用户404、409、删除和页面正文。服务进程身份与当前代码也要核对，旧进程200不证明新实现。

## 练习与验收

发送坏JSON、错误媒体类型、超限中文正文、缺会话和旧revision，记录状态且确认原数据未变。再用Bob读取Alice记录。验收能从URL追到方法、参数、核心服务与Response，说明字节限额、字段验证和权限各自保护什么。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/api-reference/file-conventions/route) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Revalidate：路径、标签与读到自己的写入](./20-revalidate失效.md) · [下一课：Server Action：表单变更与重新授权](./22-ServerAction.md)
