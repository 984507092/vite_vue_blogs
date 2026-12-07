# 第一个login接口与路由：验收记录

日期：2026-12-07。用户指出原课程有业务架构但缺少第一次编写login和路由的操作。原例程只有本机Token CLI，这次补真实密码登录，并保留旧课程URL与订单功能。

本文件保留login首轮49课/25业务图的历史验收；随后按用户反馈补齐node:http、Express Router、Koa Router三方式，当前课程51课及源码/测试证据见 `three-node-routers-acceptance.md`。

## 可查看交付

- `01-业务与接口设计/00-第一个接口与路由入门.md`：独立完整Node标准库路由小文件3519，明确只返回“已命中路由”，不验证密码、不发Token；之后解释三栈路径组成和请求。
- `02-Node接口实战/00-从零编写login接口.md`：完整最小入口3520、读JSON、Service、scrypt、初始化与请求客户端，随后切换完整orders入口。
- `03-NestJS接口实战/00-从零编写login接口.md`：完整Auth DTO/Service/Controller、Module注册、公共方法例外、启动3521与请求。
- `04-Python接口实战/00-从零编写login接口.md`：完整lesson_login/main.py、APIRouter注册、模型、初始化文件、3522客户端与orders。
- 2张新维护图：`login-route-dispatch`、`login-credentials-flow`，4篇均配图与读图说明。
- 总入口、阶段顺序、概念快捷入口、旧Node/Nest/Python路线均加直达链接。当前业务路线49正文+10索引、9阶段。

## 真实HTTP契约

POST `/api/v1/auth/login`，JSON `{username,password}`，无已有Authorization或租户头前提。有效凭据200，`data`含accessToken、Bearer、expiresIn600和user。登录验证后才签发原教学JWT，订单继续查membership、角色、资源归属及状态。未知账号/错密码统一401，参数422，正文413，预算429，Node/Nest缺配置503。

SQLite保存随机salt+scrypt散列；本机演示初始化秘密留在受保护本机配置中，不写日志或HTTP响应。Node/Nest旧.env由setup-login只补缺字段，Python init保留旧散列、订单、成员撤销与库存。登录预算为本机进程/地址级教学限制，不声称生产风控、refresh、注册、找回密码或SSO已实现。

## 已完成检查

| 检查 | 当前证据 |
| --- | --- |
| Node/Nest完整测试 | 根代理最终独立重跑 `npm test` 40/40、strict TS编译通过，exit0；`.design/login-node-tests.log` |
| Node/Nest真实子进程与正文 | 作者smoke:cli密码登录→orders与原订单付款链通过；check:lessons10运行块+18源码摘录精确核对；`examples/saas-orders-lab/verification.json` |
| Python完整真实TCP | 作者最终40/40、130.98s、exit0；原25订单/鉴权加15登录；Python acceptance证据由作者追加 |
| 独立review | Node/Nest定向15/15与Python登录15/15；Python最小入口及Node client真HTTP核对，作者测试与独立审稿证据不叠加为独立用例总数 |
| 最小路由独立文件 | 根代理真实HTTP匹配method/path、正文/422/413测试通过；文内完整代码与源文件逐字匹配 |
| 定向内容/图 | 49课/9阶段、59页，4篇新增图通过；281维护图、997正文关联 |
| 全站docs:check | 1203文章、8746本地链接、1195图引用、exit0；`.design/login-full-docs-check.log` |
| 全站视觉记录 | 1380 Markdown、281图、893含机制图页面；每页教学决策和当前hash严格检查通过 |

文稿与实现已经冻结；最终站点build、源码包字节与浏览器检查结果完成后补在下一节。没有提交、推送或部署。

## 最终产物与预览

- 根目录 `pnpm docs:build` exit0，`build complete in 762.48s`；`.design/login-site-build.log`。保留既有Sass弃用、gitignore高亮与chunk体积提示；未关闭dead-link检查。
- 构建结束停止旧preview，当前新preview session64237，4186回环地址。源码包最后只补了Python issuer用途注释及验收JSON，重打包后明确同步独立ZIP静态资产至dist，页面HTML/JS没有绕过构建替换。
- `check-preview.mjs`：4个app/preload/CSS状态、MIME及当前dist SHA一致。
- `.design/check-saas-preview.mjs`：59课程HTML状态200且标题匹配；25张业务/登录SVG字节一致；最终ZIP状态200且与源包SHA一致。
- 57个源码文件打包；全部24包当前源字节检查通过，未打入本机密码文件、环境、venv、node_modules或数据库。
- 全站视觉检查1380页通过，新增四篇含机制图；最终59页SHA保持冻结。
- CUA实际浏览器从总入口点击Nest登录课成功，标题、步骤与完整auth.ts代码可见；本页目录点击第二步成功定位，Node对照链接成功切到Node登录课；控制台error为空。未把HTTP全量页面检查冒充每页完整浏览器验收。
- 80项完整例程测试（JS/TS40、Python40）通过。例程的真实HTTP登录链与浏览器的文档导航分开验收；没有部署公网或宣称生产账号平台完成。
