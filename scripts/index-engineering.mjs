import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { articleSources, buildArticleCatalog } from '../docs/common/article-metadata.mjs'
import { readArticlePages } from '../docs/common/content-files.mjs'

const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
const course = buildArticleCatalog(readArticlePages(articleSources)).courses.find(course => course.id === 'engineering')
function conceptLink(title) {
  const concept = course.concepts.find(item => item.title === title)
  if (!concept?.url) throw new Error(`Missing engineering lesson: ${title}`)
  return `[${title}](${encodeURI(concept.url.replace(/\.html$/, '.md'))})`
}
const toolGroups = [
  ['开发与打包', ['Vite', 'Webpack', 'Rspack', 'Rollup', 'Rolldown', 'esbuild'], '入口、模块图、插件、开发服务与生产输出'],
  ['语法转换', ['Babel', 'SWC'], '语法解析与目标转换；与类型检查、运行时能力区分'],
  ['依赖与仓库', ['pnpm', 'npm', 'Monorepo'], '依赖声明、锁文件、安装布局、包边界与任务图'],
  ['代码规范', ['ESLint', 'Prettier', 'Husky'], '语义检查、统一格式与本地提交反馈'],
  ['测试', ['Vitest', 'Playwright'], '行为断言、真实浏览器操作与持续集成证据'],
]
const principleFocus = [
  ['模块打包原理', ['模块打包原理'], '说明解析、转换、建图、链接、优化、分块和输出；比较手写模块运行时与真实产物。'],
  ['Loader 和 Plugin 机制', ['Loader', 'Plugin'], '写清内容转换与生命周期扩展的区别，验证执行顺序和异步完成契约。'],
  ['Tree Shaking', ['Tree Shaking'], '改变导出使用关系与副作用声明，检查产物和行为是否符合预测。'],
  ['Code Splitting', ['Code Splitting'], '追踪静态边、动态边、共享模块和异步 Chunk，观察实际装载时机。'],
  ['HMR', ['HMR'], '找到接受边界、失效传播和清理过程，解释何时需要整页刷新。'],
  ['Source Map', ['Source Map'], '从转换后位置定位原始代码，并解释多段映射与生产发布策略。'],
  ['构建缓存', ['构建缓存'], '记录输入指纹，改变源码、配置或环境，验证应命中与应失效的情形。'],
  ['依赖预构建', ['依赖预构建'], '解释格式转换和请求合并，区分依赖优化、源码转换和浏览器缓存。'],
  ['CI/CD 自动构建', ['CI/CD'], '从锁文件安装开始执行检查、测试和构建，失败阻止产物交接，部署有独立权限边界。'],
]
const intro = [
  '---', 'title: 前端工程化：从模块原理到构建与微前端', 'description: 模块打包、构建与编译器、npm/pnpm、代码规范、测试、Monorepo、构建优化与 CI/CD 的独立课程，并拓展 SSR/SSG 和微前端。', '---', '',
  '# 前端工程化：从模块原理到构建与微前端', '',
  `当前路线有 **${course.count} 个独立知识点、${course.stages.length} 个阶段**。每课独立成文，先解释输入怎样变成输出、哪些状态被缓存、错误在哪一层发生，再运行对应实验。阶段和总目录不计入知识点数量。`, '',
  '前置是 [JavaScript](../javascript/index.md)、[TypeScript](../typescript/index.md)、[Node.js](../node/index.md)，并能运行一种前端框架。可以按阶段逐步学习；已有工具经验时，先看模块图、AST、转换、分块和缓存原理，再对照具体工具实现。', '',
  '## 学习目标与顺序', '',
  '1. **模块与编译原理**：区分 ESM/CommonJS、解析、链接与执行，理解依赖图、AST、Loader、Plugin 和 Source Map。',
  '2. **构建工具**：Webpack、Vite、Rollup 建立基础，再比较 Rspack、esbuild、Turbopack、Rolldown 和 Farm 的职责与边界。',
  '3. **编译与样式**：学习 Babel、SWC、Oxc 的语法处理，PostCSS、Lightning CSS 的样式转换，以及类型检查与代码生成的区别。',
  '4. **测试与质量**：用 ESLint、Prettier 和 Husky 建立本地反馈，用 Vitest 与 Playwright 验证行为，再让 CI/CD 执行自动构建和产物交接。',
  '5. **Monorepo**：先理解 npm/pnpm 的依赖与锁文件，再用 pnpm Workspace 组织包，学习 Nx/Turborepo 的任务图、输入、输出、缓存和发布。',
  '6. **构建优化**：用产物解释 Tree Shaking、sideEffects、动态导入、Chunk、缓存和性能预算，观察变化前后。',
  '7. **SSR/SSG**：区分构建时、请求时与浏览器恢复执行，解释双端构建和水合边界。',
  '8. **微前端**：比较 iframe 与 qiankun，完成加载、通信、路由、卸载、隔离与真实多包应用。', '',
  'Turbopack 随 [Next.js 路线](../nextjs/index.md) 的真实应用实践，不把它描述成任意项目可直接替换的独立打包命令。各实验分别固定依赖；构建工具实验室与微前端 workspace 的 Vite 版本不同，需按各自 lock 和正文分析，不能混用缓存默认行为。', '',
  '## 16 个工具与工程主题', '',
  '每个名称都链接到独立文章。先知道各层解决什么问题，再比较工具；Babel/SWC 的语法转换、npm/pnpm 的依赖安装与打包器的资源输出属于不同职责。', '',
  '| 所在层 | 独立课程 | 要解决的问题 |',
  '| --- | --- | --- |',
  ...toolGroups.map(([group, names, purpose]) => `| ${group} | ${names.map(conceptLink).join('、')} | ${purpose} |`), '',
  '## 重点理解的 9 项原理', '',
  '| 原理 | 对应课程 | 学完要能验证 |',
  '| --- | --- | --- |',
  ...principleFocus.map(([title, names, evidence]) => `| ${title} | ${names.map(conceptLink).join('、')} | ${evidence} |`), '',
  '建议依赖顺序：ESM/CommonJS → 模块图与打包 → Loader/Plugin/Source Map → Vite/Webpack 与其他工具 → Tree Shaking/Code Splitting/HMR/缓存 → 规范、测试与 CI/CD。npm/pnpm 基础可先读，Workspace 与 Monorepo 在掌握单包项目后继续。', '',
  '## 配套实验项目', '',
  '- [构建工具实验室](/learning/build-tool-lab.zip)：同一库入口的多构建器、真实 Loader/Plugin、AST、编译器与 CSS 转换，另有浏览器开发入口。按 README 串行构建。',
  '- [工程化 Workspace 与微前端](/learning/engineering-workspace.zip)：真实 pnpm 多包、Vitest、包边界、Nx/Turbo、构建分析、iframe、qiankun 和 Vue SSR/SSG。',
  '- [Next.js 知识笔记](/learning/nextjs-lab.zip)：在框架真实构建中对照 Turbopack、服务端组件、请求路由、缓存与授权。', '',
  '解压后进入含 package.json 的对应根目录，先读 README，再使用该包的锁文件安装。示例不共用博客主站依赖。命令存在不代表已经运行；实际执行与未覆盖范围以各包验收说明和本站验收记录为准。', '',
  'npm/pnpm 基础及 ESLint、Prettier、Husky、Playwright、CI/CD 新课中的最小练习按各文建立隔离目录。现有下载包不会自动包含这些新增工具；课程中的 CI 模板也不表示本站部署工作流已经更新或执行。', '',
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
