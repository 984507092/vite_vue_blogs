import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { articleSources, buildArticleCatalog } from '../docs/common/article-metadata.mjs'
import { readArticlePages } from '../docs/common/content-files.mjs'

const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
const course = buildArticleCatalog(readArticlePages(articleSources)).courses.find(course => course.id === 'engineering')
const intro = [
  '---', 'title: 前端工程化：从模块原理到构建与微前端', 'description: 模块、AST、构建与编译器、测试、Monorepo、优化、SSR/SSG 和微前端的独立知识点课程。', '---', '',
  '# 前端工程化：从模块原理到构建与微前端', '',
  `当前路线有 **${course.count} 个独立知识点、${course.stages.length} 个阶段**。每课独立成文，先解释输入怎样变成输出、哪些状态被缓存、错误在哪一层发生，再运行对应实验。阶段和总目录不计入知识点数量。`, '',
  '前置是 [JavaScript](../javascript/index.md)、[TypeScript](../typescript/index.md)、[Node.js](../node/index.md)，并能运行一种前端框架。可以按阶段逐步学习；已有工具经验时，先看模块图、AST、转换、分块和缓存原理，再对照具体工具实现。', '',
  '## 学习目标与顺序', '',
  '1. **模块与编译原理**：区分 ESM/CommonJS、解析、链接与执行，理解依赖图、AST、Loader、Plugin 和 Source Map。',
  '2. **构建工具**：Webpack、Vite、Rollup 建立基础，再比较 Rspack、esbuild、Turbopack、Rolldown 和 Farm 的职责与边界。',
  '3. **编译与样式**：学习 Babel、SWC、Oxc 的语法处理，PostCSS、Lightning CSS 的样式转换，以及类型检查与代码生成的区别。',
  '4. **测试与质量**：用 Vitest 验证行为，区分隔离、Mock、覆盖率、集成契约和真实浏览器证据。',
  '5. **Monorepo**：用 pnpm Workspace 组织包，再理解 Nx/Turborepo 的任务图、输入、输出、缓存和发布。',
  '6. **构建优化**：用产物解释 Tree Shaking、sideEffects、动态导入、Chunk、缓存和性能预算，观察变化前后。',
  '7. **SSR/SSG**：区分构建时、请求时与浏览器恢复执行，解释双端构建和水合边界。',
  '8. **微前端**：比较 iframe 与 qiankun，完成加载、通信、路由、卸载、隔离与真实多包应用。', '',
  'Turbopack 随 [Next.js 路线](../nextjs/index.md) 的真实应用实践，不把它描述成任意项目可直接替换的独立打包命令。各实验分别固定依赖；构建工具实验室与微前端 workspace 的 Vite 版本不同，需按各自 lock 和正文分析，不能混用缓存默认行为。', '',
  '## 配套实验项目', '',
  '- [构建工具实验室](/learning/build-tool-lab.zip)：同一库入口的多构建器、真实 Loader/Plugin、AST、编译器与 CSS 转换，另有浏览器开发入口。按 README 串行构建。',
  '- [工程化 Workspace 与微前端](/learning/engineering-workspace.zip)：真实 pnpm 多包、Vitest、包边界、Nx/Turbo、构建分析、iframe、qiankun 和 Vue SSR/SSG。',
  '- [Next.js 知识笔记](/learning/nextjs-lab.zip)：在框架真实构建中对照 Turbopack、服务端组件、请求路由、缓存与授权。', '',
  '解压后进入含 package.json 的对应根目录，先读 README，再使用该包的锁文件安装。示例不共用博客主站依赖。命令存在不代表已经运行；实际执行与未覆盖范围以各包验收说明和本站验收记录为准。', '',
  '## 逐阶段知识点', '',
]
for (const stage of course.stages) {
  intro.push(`### ${stage.title} · ${stage.count} 课`, '', `[阶段目录](${encodeURI(stage.url.replace(/\.html$/, '.md'))})`, '')
  for (const article of stage.articles) intro.push(`- [${article.title}](${encodeURI(article.url.replace(/\.html$/, '.md'))})`)
  intro.push('')
}
intro.push('## 按原理验收', '', '每完成一课，写出输入、依赖关系、转换阶段、输出以及失败出口，再改变一个条件验证预测。优化需要记录版本、冷/热状态、产物和功能回归；缓存命中不能替代正确性，测试覆盖率不能替代真实用户路径。微前端能挂载还不够，要证明卸载后事件、计时器、样式与路由状态有明确归属。', '', '[原理图谱](../../原理图谱.md) · [完整学习路线](../../学习路线.md)', '')
const filename = path.join(projectDirectory, 'docs/view/learning/engineering/index.md')
process.stdout.write(`*** Begin Patch\n*** Add File: ${filename}\n${intro.map(line => `+${line}`).join('\n')}\n*** End Patch\n`)
