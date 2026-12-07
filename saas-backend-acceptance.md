# 企业后端与 SaaS 订单课程验收

日期：2026-12-07。工作区 `D:\study\dev-study\vue\vite_vue_blogs`。本次只做本地课程、例程和站点验收，未提交、推送或部署。

本文件保留订单课程首轮45课/23图的历史验收。后续新增login HTTP接口、4篇入门与2图的当前结果另见 `login-first-api-acceptance.md`，当前源码、测试数量与下载包应以新记录为准。

## 交付范围

- `docs/view/learning/backend-business`：45篇独立知识点、9阶段、10个索引，共55 Markdown。
- 后端学习方向新增课程卡片、顶栏和侧栏；Node、NestJS、Python、Redis、全栈旧入口增加直达交叉链接，旧URL保留。
- 23张新增维护SVG，45篇正文均有对应机制图与读图说明；涵盖三栈HTTP、SSO/权限、租户/数据关系、事务、状态、付款竞态、履约、退款、缓存和MQ。
- `examples/saas-orders-lab`：Node3520/Nest3521共享SQLite业务模块，Python3522独立实现；提供锁文件、CLI、测试、启动文档及PostgreSQL/Redis选学材料。
- `docs/public/learning/saas-orders-lab.zip`：42个源文件，不含依赖、dist、运行数据库和密钥。包指纹见 `.design/saas-frozen-manifest.json`。

## 已执行验证

| 检查 | 结果与证据 |
| --- | --- |
| Node/Nest `npm test` | 25/25，TS严格编译通过；根代理最终独立重跑退出0，作者范围证据 `examples/saas-orders-lab/verification.json` |
| Python `uv run --frozen python -m pytest -q` | 25/25、71.67秒、退出0；真实Uvicorn TCP；`python/acceptance.json` |
| HTTP完整链 | 三栈均实际创建→受信fixture付款→仓管发货→本人收货，completed/version4；没有公开paid端点 |
| 鉴权与数据隔离 | 验签/过期/issuer/audience/UTF8负例，成员撤销、同租户他人、跨租户、伪造角色、买家发货拒绝 |
| 事务与并发 | stock竞争、同key重放/载荷冲突、创建/取消/支付回滚、迟款补偿、旧version和非法状态；SQLite条件与单写者范围 |
| 文稿课例 | Node/Nest10个独立JS块、10个真实源码摘录；Python离线课例与真实CLI请求；认证6个离线实验及RBAC外键实验 |
| PostgreSQL参考DDL | PGlite0.6.1嵌入式PG执行：完整schema和负库存、跨租户明细/退款/角色/菜单、重复支付、配额metric8项通过；`.design/saas-postgres-schema-check.json` |
| 全站 `pnpm docs:check` | 1199篇目录文章、8694本地链接、1189课程/图谱机制图引用，退出0；`.design/saas-full-docs-check.log` |
| 维护图生成检查 | 279图、993正文关联，退出0；其中SaaS23图/45关联 |
| 定向视觉检查 | 55页/45正文图/10索引，hash冻结校验通过；`.design/visual-coverage-backend-business.json` |
| 全站视觉检查 | 1376 Markdown审查记录、279维护图、889含机制图页面，严格校验通过；`visual-coverage-review.json` |
| 源码包 | `py scripts/check-packages.py` 全部24个ZIP与当前源码字节一致，unsafe/runtime状态排除通过 |
| `git diff --check` | 退出0；仅Windows行结束提示 |

## 集成边界

SSO/OIDC、权限管理/菜单/entitlement全模型、PostgreSQL迁移与RLS角色、Redis缓存、真实MQ发布消费、超时worker、物流、支付/退款provider给出课程与协议。三栈可运行例程只实现本地fixture身份、最小角色、SQLite订单与Outbox落库；迟款只记录refund_pending义务，没有实际退钱。单订单单capture，另一笔capture会409，真实多付补偿需另接账本。

本机Docker daemon未运行；PGlite检查不是原生PG行锁并发、真实RLS受限角色或Redis/MQ集成验收。SQLite同步写入也不是吞吐压测、跨主机或生产高可用证明。SSO章使用成熟OIDC库的接线步骤与明确伪代码，未把它宣称为已接Keycloak的可运行登录服务。

## 最终站点产物

- `pnpm docs:build`：退出0，`build complete in 489.17s`；日志 `.design/saas-site-build.log`。仍有现存Sass弃用、gitignore高亮回退、chunk体积提示；未关闭死链接检查。
- 构建结束后在空闲4186新启动VitePress preview（命令session76468），避免旧静态索引导致入口JS404。
- `node scripts/check-preview.mjs http://127.0.0.1:4186/vite_vue_blogs/`：4个app/preload/CSS资源状态、MIME、当前dist字节匹配，退出0。
- `node .design/check-saas-preview.mjs`：55个课程HTML状态200且标题匹配；23SVG状态/MIME/当前源字节一致；ZIP与源包SHA一致，退出0；记录 `.design/saas-preview-check.json`。
- CUA实际浏览器：打开课程总入口→侧栏展开“订单与一致性”→点“订单状态机”→点“支付回调与取消竞态”→课程面包屑返回总入口，URL、标题与正文连续变化。图片complete且naturalWidth960；图容器ArrowRight能横向滚动，页面clientWidth/scrollWidth均1265，无页面级横向溢出；控制台error为空。
- 浏览器实际截图核对状态主流程、Outbox、退款恢复独立SVG以及正文内图。全部55页的HTTP检查不冒充全部55页逐页浏览器验收；没有进行本轮手机硬件测试。
- 最后校验55个冻结正文/索引SHA和最终源码包指纹均未变化；临时4197静态图服务器已关闭，4186预览保留。无提交、推送或公网部署。
