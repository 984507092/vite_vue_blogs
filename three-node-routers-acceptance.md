# node:http / Express Router / Koa Router 三方式验收

日期2026-12-07。用户反馈login入门中孤立method/path条件未表达项目路由组织，并明确要求三种方式都写。原生HTTP手动分发技术上可行；本次将其组织成完整createServer、注册表、Controller和Service链，再提供两套成熟框架的独立Router写法。

## 交付范围

- 原有 `02-Node接口实战/00-从零编写login接口.md` URL保留，现为原生HTTP路由表完整教程，含 `node/http-router.cjs` 与 `node/login-first.cjs` 两完整源文件。
- 新增 `00a-ExpressRouter登录接口.md`，固定Express5.3.0；app挂载/api/v1/auth，Router子路径/login，4个完整项目文件和fetch客户端。
- 新增 `00b-KoaRouter登录接口.md`，固定Koa3.3.0、@koa/router15.7.1、@koa/bodyparser6.1.0；prefix、routes、allowedMethods、ctx、await next与方法响应。
- 通用入门不再用孤立的if作为项目接线示例，提供三方式导航、注册/监听节选和完整源链接；索引、概念、源码包同步。
- 原生3520、Express3523、Koa3524，均loopback。新两框架只实现密码登录和受保护GET订单列表，完整写命令仍用原Node/Nest入口；共享领域不会自动产生未注册HTTP路由。
- 三张新增专图明确注册期/请求期、路由内JSON解析、Controller与Service、Koa方法处理分支。当前业务课程51正文、10索引、9阶段；共61页。

## 实际验证

| 检查 | 结果 |
| --- | --- |
| 原生Router先失败后实现 | 缺模块红测试确认；注册、精确method/path、query、尾斜杠、重复注册、async错误与完整login→orders验证通过 |
| 框架HTTP先失败后实现 | 12新增真实TCP测试：2框架各6组，未有入口时红，最终全绿 |
| 根代理独立完整npm test | 55/55、0失败、Nest严格编译通过；`.design/three-routers-tests.log` |
| 原课文JS实验和源码漂移检查 | 10个执行JS块、27个完整/节选源码逐字核对通过；`.design/three-routers-lessons.log` |
| Express/Koa真实子进程 | 根代理 `npm run smoke:frameworks` exit0，两进程读取隔离配置，用Node24客户端login→Bearer→tenant订单列表成功，清理自身进程与数据 |
| 独立只读review | 新两课10/10完整源块逐字一致；两新课、通用/原生课、实现和三图无未解决P1/P2 |
| 内容/图检查 | 51课9阶段检查通过；284全站维护SVG、999正文关联通过；1382 Markdown逐页视觉记录通过 |
| docs:check | `.design/three-routers-docs-check.log` exit0；最终文章/链接数以日志为准 |
| 源码包 | 69源文件，依赖、dist、密码文件、运行数据库排除；全24个包与当前源字节一致 |
| git diff --check | exit0，仅Windows换行提示 |

真实HTTP覆盖成功/错误密码/未知账号、额外字段、JSON/媒体/16KiB、路径前缀/相似路径、错误方法、无Token订单、跨租户及成员撤销、失败预算。Express本例GET login/POST orders返回404，Koa对已有路径错误方法405且有Allow；不将Express隐式HEAD/OPTIONS概括为404。

## 原理与证据边界

原生精确表是教学模块，node:http没有内置Router；本模块不支持参数路由、通配符、子Router或完整中间件系统。框架代码直接调用共享Service，没有把Router handler转发到旧原生HTTP回调。JS密码散列、身份和SQLite能力沿用已测试的本机教学实现，未扩大为生产身份提供方、SSO、分布式限流或生产吞吐证明。

本次未修改Python业务；其上一轮40例结果保留为历史证据，不伪报重新执行。未提交、推送或发布线上站点。

## 最终构建及浏览器

- 当前根 `pnpm docs:build` exit0，`build complete in 814.27s`，日志 `.design/three-routers-build.log`。Sass弃用、gitignore高亮和chunk体积提示保留；未关闭死链接检查。
- 停止旧preview，使用新session55553在4186启动当前dist；源码包最后仅同步了README方法范围及验证JSON，已重打并同步独立ZIP静态资产，HTML/JS来自本轮构建。
- `check-preview.mjs`确认4个入口/预加载/CSS状态、类型与当前dist字节一致。
- `.design/check-saas-preview.mjs`：61课程HTML状态200且标题匹配，28业务/登录/Router专图字节一致，ZIP与当前源包SHA一致。
- CUA真实浏览器：课程总入口→Express课→侧栏Koa课→侧栏原生HTTP课，标题和URL随点击变化。Express与Koa SVG complete且naturalWidth960，Koa正文截图可见，页面clientWidth/scrollWidth均1265，控制台error为空。独立SVG亦截图核对三种流程，无浏览器逐页完整验收的夸大。
- 最后61页冻结源码SHA通过；全部24个源码包与当前源字节一致。临时4197图服务器已关闭，4186预览保留。本次未推送或发布截图中的线上站点。
