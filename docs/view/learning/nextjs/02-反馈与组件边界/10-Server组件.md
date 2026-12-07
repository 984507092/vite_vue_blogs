---
title: "Server组件：靠近数据的UI"
description: "服务端直接读取受权数据，限制传给客户端的字段并防止环境污染。"
track: nextjs
stage: 02-反馈与组件边界
order: 10
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/getting-started/server-and-client-components
---

# Server组件：靠近数据的UI

<MechanismDiagram id="nextjs-rsc-hydration" title="Next 的服务器组件与客户端水合" />

**读图：** 服务器执行 Server 组件并组织 RSC 输出，首次访问再生成初始 HTML。浏览器显示 HTML，加载 Client 组件代码后水合交互；Server 组件的数据访问源码不因此在浏览器重跑。后续软导航可获取新的 RSC 输出并复用共享布局。跨边界的 props 和渲染内容仍对用户可见，不能因为来源是服务器就发送秘密。

页面需要从私有仓库读取笔记，为什么可以直接在组件里await文件而不先写fetch？前置是async函数和React组件。本课解释Server组件的能力、输出与保密边界，不把“在服务器执行”误解为“所有返回内容都对用户不可见”。

## 默认页面与布局的环境

App Router的page和layout默认是Server组件。它们可在服务器读取数据库、文件和私密配置，减少浏览器需要下载的数据访问代码。具体执行时机可能是构建时或请求时，取决路由与数据模式；Server不等于每次请求SSR，后面会分别讲。

Server组件不能直接使用浏览器window，也不适合管理onClick和useState。它描述服务端生成的UI树，把交互需求交给较小Client组件。不要为一个按钮把所有仓库与页面都标成client，环境能力不同，需要明确切分。

## 项目里的真实读取

启动下载包，登录Alice并创建笔记。app/notes/page.tsx会按当前主体直接调用repository.list，不通过自己的/api/notes再绕网络。下面是核心完整结构：

```tsx
import { repository, requireUser } from '../../src/lib/server';
export default async function NotesPage() {
  const owner = await requireUser();
  const notes = await repository.list(owner, '');
  return <section><h1>我的笔记</h1><ul>
    {notes.map(note => <li key={note.id}>{note.title}</li>)}
  </ul></section>;
}
```

该文件放在app/notes/page.tsx时路径正确，但替换前保留原完整版。预期只显示当前用户记录；切换Bob不应出现Alice标题。服务器读取靠近数据，不代表权限可省，requireUser与owner过滤都是必要输入。

## 哪些会发给客户端

服务器模块源码与密钥不应进入客户端依赖图，但渲染结果、序列化props和RSC输出会发送给用户。若把完整会话token作为Client组件prop，仍然泄漏，即使最初由服务器读取。只传显示需要的最小字段。

项目将组合层标记server-only，错误导入Client时让构建报错。类型导入可以避免带入运行代码，但不能仅靠文件夹名字保证隔离。Node内建模块不应出现在浏览器包，核心数据类型与真正文件操作要分清。

## 数据与组件的组合

Server父组件可以渲染Client子组件，例如传初始计数或表单字段。传递值要满足React边界支持的序列化规则；普通对象不是任意类实例，数据库连接和函数闭包不能直接当普通props。Server Action引用有专门协议，不能据此认为所有函数都能跨边界。

Client组件可以接收Server父组件生成的children内容，但不能自己直接导入私有仓库再指望框架把它留在服务器。这是模块依赖图与组件树的区别，边界课会用完整关系解释。

## 并行、瀑布与错误

两个独立服务端读取可同时启动再等待，避免无意串行瀑布；依赖数据仍需顺序。并行不改变权限，也不能无上限打满数据库。每项错误与取消策略明确，不能catch全部返回空列表掩盖故障。

渲染可以被重复尝试，所以读取阶段不应写入业务记录、发送邮件或计费。变更放Action或Handler，在成功后让页面重新读取。副作用边界使服务器渲染更可重入，也让缓存与重试更容易解释。

## 什么时候不用Server组件完成全部工作

输入框实时状态、拖动和浏览器存储需要Client；离线应用也可能更多依赖客户端状态。Server组件不是禁止浏览器数据获取，而是提供一个靠近服务器资源的组合选择。客户端轮询、缓存库或乐观更新要按真实交互需求选择。

当前项目把私有读放Server，写通过Action，公开HTTP契约另提供Route Handler。这不是唯一架构，但每条路径共享校验与归属，避免同一业务在不同入口语义漂移。

## 练习与验收

在服务器页记录有限的“读取开始”日志，浏览器控制台不应出现同一服务器日志的普通执行位置；同时查看HTML与RSC中实际发送的标题。故意在Client导入server-only组合层，确认构建或dev拒绝后恢复。验收能区分执行位置、执行时机与输出可见性，不把Server当自动保密和自动动态。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/getting-started/server-and-client-components) · [阶段](./index.md) · [路线](../index.md)。

[上一课：not-found：资源缺失与信息边界](./09-not-found缺失.md) · [下一课：Client组件：交互入口与初始预渲染](./11-Client组件.md)
