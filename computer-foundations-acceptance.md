# 计算机基础知识验收记录

日期：2026-12-07。

新增入口为 `docs/view/learning/computer/index.md`。内容按“第一层：计算机基础知识”组织，共 44 篇独立正文、8 个阶段索引和 1 个总览，合计 53 个 Markdown 页面。七个知识领域分别有 5、5、6、7、5、4、5 篇概念文章，另有 7 篇核心原理专题。

## 内容与站内入口

- 计算机组成：CPU、内存、磁盘、缓存、指令执行。
- 操作系统：进程、线程、协程、内存管理、文件系统。
- 网络基础：TCP、UDP、HTTP、HTTPS、DNS、TLS。
- 数据结构：数组、链表、栈、队列、树、哈希表、图。
- 算法：排序、搜索、递归、动态规划、贪心。
- 编码基础：ASCII、Unicode、UTF-8、二进制。
- 编译原理：词法分析、语法分析、AST、字节码、JIT。
- 核心原理：HTTP 请求全过程、DNS 解析、TCP 握手与关闭、进程线程区别、内存堆栈、哈希查询成本和 CPU 执行 JavaScript。

`learning-paths.mjs`、`article-metadata.mjs` 与 `learning-concepts.mjs` 登记独立的 computer 领域与课程。首页、顶栏、学习路线、知识库筛选、侧栏和课文学习进度沿用统一数据生成机制。现有前端、后端、运维与全栈内容继续保留。

每篇正文包含原理、过程、例子、误区与自检。教学实现明确适用范围，不把 ECMAScript Map 固定为某种内部哈希实现，不把 JS 基本类型与对象的物理存储位置写成规范保证，不把异步或协程等同于多核并行，并说明 HTTP/3、DNS 缓存、TCP 半关闭及 TLS 1.3 的条件与例外。

## 实际验证

| 检查 | 结果与范围 |
| --- | --- |
| computer 专项文档检查 | `node scripts/check-learning.mjs computer` 通过；44 篇、8 阶段，链接、Markdown/Vue 编译和侧栏目标有效 |
| 独立概念匹配 | 44 个概念入口各匹配唯一正文 |
| 全站文档检查 | `pnpm docs:check` 退出 0；该次快照包含 1199 篇正文，检查 8684 个本地链接和 1175 次机制图引用 |
| 全站生产构建 | `pnpm docs:build --outDir ../../.design/computer-dist` 退出 0，VitePress 报告 `build complete in 740.04s`；未关闭断链检查 |
| 构建页面与资源 | 53 个 HTML 标题与当前源码一致，逐页 HTTP 200 且响应字节等于构建文件；总览引用的 6 项 JS/CSS 状态、类型与 SHA-256 全部匹配 |
| 编码、编译与 JS 执行示例 | 10 篇中的 14 段 JavaScript 实际执行，输出符合正文；独立复核包含错误分支及微任务/计时器顺序 |
| 数据结构与算法示例 | 13 段主例子输出一致，另有 251 个边界断言通过，含环形队列、搜索、稳定排序、DP 和贪心反例 |
| 组成、系统与堆栈示例 | 11 个 Python 3 独立脚本和 1 个 Node.js 实验退出 0，覆盖 spawn、进程池、线程共享、协程等待、缓存模型与对象别名 |
| 网络实验 | 真实本地 TCP 字节流、UDP 报文、本地 DNS、HTTP 200/404/304、半关闭尾部接收通过；不作为广域网性能或全部协议状态验证 |
| HTTPS/TLS | 临时证书默认信任失败、显式 CA 后成功；TLS 1.3 协商及错误主机名拒绝通过；未安装根证书或更改系统信任 |
| HTTP 浏览器实验 | 第二次访问命中缓存；跨端口 GET 到达服务端但被浏览器 CORS 拒绝；约 31.76 秒后携带 ETag 重新验证，网络层 304、页面获得合并后的 200 和原 JSON |
| 浏览器导航与布局 | 首页/顶栏入口、总览到专题、知识库 44 篇筛选、搜索唯一专题、移动端目录展开与跨章节跳转、学习进度通过；390px 与 1024px 检查无页面横向溢出 |
| 源码与浏览器副本 | 53 个文件 SHA-256 一致；53 页行尾空白与最终换行检查通过 |
| 逐页教学呈现登记 | `.design/visual-audit-computer.json` 覆盖 53 页，44 个 code-or-table、9 个 index；每页独立理由及源码 SHA-256 通过核对，无重无漏，已通知统一检查器维护方接入 |

独立复核发现 UTF-8 章节将 U+FFFD 直接当作解码错误证据的表述，已修正为结合原始字节或严格解码结果判断，并在最终构建前完成复查。

## 验证产物与运行边界

详细日志及机器报告保存在 `.design/computer-build.log`、`.design/computer-site-check-final.log`、`.design/computer-dist-verification.json`、`.design/computer-http-browser.json`、`.design/computer-source-manifest.json` 和 `.design/visual-audit-computer.json`。`.design/` 为本地验证目录，受 Git 忽略。呈现登记依据实际代码、表格与文本流程记录教学决策，不将它等同于新增机制图或浏览器逐页审查。

CLI 的相对输出路径以仓库工作目录解析，构建最初输出到 `D:\study\dev-study\.design\computer-dist`。退出成功后，已核对源与目标的绝对路径，将本次独立目录移至仓库 `.design/computer-dist`，未替换根站点 `docs/.vitepress/dist`。

本地静态验收入口为 `http://127.0.0.1:4193/vite_vue_blogs/view/learning/computer/`。它提供本次构建产物；修改源码后的常规开发仍使用 `pnpm docs:dev`。根 dist 与 4186 预览由协调聊天统一构建与管理。本轮不再重复启动全站构建。

构建保留现有 Sass legacy API、未注册 gitignore 高亮和较大 chunk 等警告。上述证据不代表在线站点已发布，也不代表所有浏览器、硬件或生产网络环境均已验收。
