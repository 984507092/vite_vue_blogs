---
title: "RSC：服务器组件树如何抵达浏览器"
description: "区分RSC Payload、HTML与客户端JavaScript，解释导航中的模型与引用。"
track: nextjs
stage: 03-渲染与数据
order: 13
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/guides/server-and-client-boundary
---

<MechanismDiagram id="nextjs-rsc-hydration" title="Next 的服务器组件与客户端水合" />

**读图：** 服务器执行 Server 组件并组织 RSC 输出，首次访问再生成初始 HTML。浏览器显示 HTML，加载 Client 组件代码后水合交互；Server 组件的数据访问源码不因此在浏览器重跑。后续软导航可获取新的 RSC 输出并复用共享布局。跨边界的 props 和渲染内容仍对用户可见，不能因为来源是服务器就发送秘密。

# RSC：服务器组件树如何抵达浏览器

查看Network会发现，Next导航不总是重新下载完整HTML，而会取得与React树有关的输出。前置是Server/Client边界。本课解释RSC的作用，区分服务器组件输出、HTML和客户端JavaScript，避免把RSC当另一种SSR缩写，也不把内部传输格式当公开业务API。

## RSC解决哪一层问题

React Server Components让部分组件在服务器环境执行，生成可与客户端组件组合的描述。Next把这些输出组织为RSC Payload，包含Server组件结果、Client组件位置与模块引用、跨边界props等信息。它服务于React树重建，不是直接给浏览器DOM插入的普通HTML文档。

HTML负责初始可见结构，客户端JavaScript负责交互，RSC输出连接组件组合。首次访问可能同时涉及三者；后续软导航可以取得新的RSC输出来更新变化子树。把“服务器生成内容”一概叫SSR，会漏掉Server组件本身不需要在浏览器重新执行这件事。

## 一次访问与一次导航

初次文档请求时，Next可利用RSC结果与Client组件信息生成初始HTML。浏览器先显示内容，再加载必要代码并水合Client交互。Server组件不因水合而把文件读取函数重新在浏览器执行，只有指定的客户端模块获得相应执行入口。

Link导航时，框架可请求目标路由的RSC输出，复用共享布局。预取与缓存可能让实际请求更早发生。当前URL变了但文档没有完整刷新，并不表示没有服务器工作；也不意味着目标数据已经存在本地。

## 可运行观察

启动[实验项目](/learning/nextjs-lab.zip)，访问/与/lab。另开PowerShell读取文档响应：

```powershell
$response = Invoke-WebRequest http://127.0.0.1:3600/lab
$response.StatusCode
$response.Headers['Content-Type']
$response.Content.Contains('客户端计数')
```

预期成功状态、HTML类型和初始按钮文本。浏览器Network再观察从首页Link进入/lab的请求，对比文档加载与软导航；不要依赖内部字段名编写业务解析器。框架协议会变化，课程只观察职责和请求种类。

## 输出可见性不是源码可见性

Server源代码和Node仓库不应进入客户端依赖图，但RSC中的props和渲染文字仍可被用户观察。未显示在屏幕上，不代表没传到协议里。权限必须在读取与选择字段时执行，不能先发送整份记录再让Client决定隐藏。

签名cookie、环境秘密和数据库连接都不能当普通props。项目使用server-only保护组合层，并只把当前用户可见笔记交给编辑表单。安全审查要看实际输出与缓存范围，不仅看文件上是否写use server。

## RSC与SSR/SSG可组合

Server组件可以在构建时执行，形成静态结果；也可以在请求时执行，读取会话。SSR/SSG主要回答何时产生页面输出，RSC回答哪些组件在哪个环境执行与如何组合。两个维度并不互斥，不能说用了RSC就不再有HTML预渲染。

Client组件也可能参与初始服务器预渲染，然后在浏览器水合；名称中的Client描述交互边界，不代表全部渲染都只能浏览器发生。把这三层分清后，缓存与性能问题才能定位到对应阶段。

## 内部协议与业务API

不要让外部系统依赖RSC响应格式读取笔记。业务HTTP契约使用Route Handler的JSON、状态和授权，React协议由框架管理。抓到一段流文本不代表它是可长期稳定解析的公开JSON。

同样，缓存代理若把不同用户的RSC输出混用，可能造成泄漏。部署需遵守框架响应头与缓存策略，私有读写不随意设public长缓存。框架内部请求也有用户身份范围，不能因为不是/api前缀就忽略。

## 练习与验收

画出初次请求中的HTML、RSC输出、客户端包三条用途，再画一次Link导航更新。确认浏览器能读到已授权标题，但没有服务器会话密钥。验收能解释RSC不是SSR同义词、Server组件不水合执行、Client初始可预渲染，并知道内部协议不应替代业务API。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/guides/server-and-client-boundary) · [阶段](./index.md) · [路线](../index.md)。

[上一课：组件边界：组合、序列化与server-only](../02-反馈与组件边界/12-组件边界.md) · [下一课：SSR：每次请求的数据与HTML](./14-SSR按需渲染.md)
