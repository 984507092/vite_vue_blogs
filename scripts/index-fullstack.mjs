import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Refresh the course's inventories without rewriting lesson bodies or nested indexes.
const project = fileURLToPath(new URL('../', import.meta.url))
const directory = path.join(project, 'docs/view/learning/fullstack')
const collator = new Intl.Collator('zh-CN', { numeric: true })
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => collator.compare(a.name, b.name)).flatMap(entry => {
    const target = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(target) : entry.name.endsWith('.md') && entry.name !== 'index.md' && !/^learningRedirect:\s*true\s*$/m.test(fs.readFileSync(target, 'utf8')) ? [target] : []
  })
}
function title(file) { return fs.readFileSync(file, 'utf8').match(/^# (.+)$/m)?.[1] || path.basename(file, '.md') }
const stages = fs.readdirSync(directory, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => ({ name: entry.name, lessons: walk(path.join(directory, entry.name)) }))
const count = stages.reduce((sum, stage) => sum + stage.lessons.length, 0)
const rootFile = path.join(directory, 'index.md')
let content = fs.readFileSync(rootFile, 'utf8')
content = content.replace(/主线采用 \*\*Vue 3 \+ TypeScript \+ Node\.js \+ PostgreSQL\*\*；[^\n]+/, '前端采用 **Vue 3 + TypeScript**，后端安排 **Node.js、NestJS、Python/FastAPI** 三条实现路线。Node.js 与 NestJS 共享 JavaScript 运行时，Python 分支从语言基础独立起步；数据原理以 PostgreSQL 为主，两个框架入门项目使用 SQLite 便于独立启动，具体运行时与数据库语义分别查证。')
content = content.replace(/当前有 \*\*\d+ 篇独立文章、\d+ 个阶段文件夹\*\*/, `当前有 **${count} 篇独立文章、${stages.length} 个阶段文件夹**`)
for (const stage of stages) {
  const escaped = stage.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  content = content.replace(new RegExp(`(\\| \\[${escaped}\\]\\([^\\n]+?\\) \\| )\\d+( \\| )`), `$1${stage.lessons.length}$2`)
}
content = content.replace('实现有校验、认证授权、归属控制和错误契约的 API', '完成 Node.js / NestJS / Python 后端的请求、校验、权限、事务与测试')
content = content.replace('完成需求 → 页面 → API → 数据 → 异步 → 交付的闭环', '完成全栈闭环，并独立运行 NestJS 与 Python 持久化任务服务')
const inventoryStart = content.indexOf('## 完整文章目录')
const inventoryEnd = content.indexOf('## 使用与验收', inventoryStart)
if (inventoryStart < 0 || inventoryEnd < 0) throw new Error('Fullstack inventory anchors are missing')
let inventory = '## 完整文章目录\n\n每阶段先读学习顺序，再逐篇实验。04 分为 Node.js 与通用基础、NestJS、Python 三条路线；先完成其中一条再用同一业务对照其它栈。12 专题用于深入机制。\n\n'
for (const stage of stages) {
  inventory += `### ${stage.name}\n\n[阶段说明](./${stage.name}/index.md)\n\n`
  let currentFolder = ''
  for (const file of stage.lessons) {
    const rel = path.relative(directory, file).replace(/\\/g, '/')
    const nested = rel.split('/').length > 2 ? rel.split('/')[1] : ''
    if (nested && nested !== currentFolder) inventory += `\n**[${nested.replace(/^\d+-/, '')}](./${stage.name}/${nested}/index.md)**\n\n`
    currentFolder = nested
    inventory += `- [${title(file)}](./${rel})\n`
  }
  inventory += '\n'
}
content = content.slice(0, inventoryStart) + inventory + content.slice(inventoryEnd)
const backendIntro = '\n\n## 后端三条实现路线\n\n先读[Node.js、NestJS、Python 学习顺序](./04-后端服务开发/00-NodeNestPython学习顺序.md)。JavaScript 背景先用原生 Node 理解机制，再进入 NestJS 的模块、Provider、Pipe、Guard 与生命周期；Python 背景可从虚拟环境、类型、函数和异步直接进入 FastAPI。共用身份、资源归属、幂等与版本冲突的业务场景，逐项比较实现，而不是要求三种服务同时部署。\n\n[NestJS 独立正文](./04-后端服务开发/11-NestJS服务/index.md) · [Python 独立正文](./04-后端服务开发/12-Python服务/index.md) · [三栈接口与事务对照](./04-后端服务开发/13-三栈接口与事务对照.md) · [NestJS 项目](./11-项目实战/12-NestJS任务服务项目.md) · [Python 项目](./11-项目实战/13-Python任务服务项目.md)\n'
if (!content.includes('## 后端三条实现路线')) content = content.replace('## 从请求追到后台结果', backendIntro + '\n## 从请求追到后台结果')
fs.writeFileSync(rootFile, content)

const backend = path.join(directory, '04-后端服务开发')
const nodeDirectory = path.join(backend, '10-NodeJS服务')
const foundation = fs.readdirSync(nodeDirectory).filter(name => /^(?:0[1-9]|10)-.*\.md$/.test(name)).sort(collator.compare)
fs.writeFileSync(path.join(backend, 'index.md'), `---\ntitle: 后端服务开发：Node.js、NestJS 与 Python\ndescription: 从运行时和语言基础进入三条实现路线，贯通请求、依赖、校验、权限、数据、测试和交付。\n---\n\n# 后端服务开发：Node.js、NestJS 与 Python\n\n先学[三条路线的定位与顺序](./00-NodeNestPython学习顺序.md)，再按已有语言基础选择。Node.js 是运行时，NestJS 是运行在 Node.js 上的框架；Python 是另一门语言，本课程用 FastAPI 组织其 Web 服务。三者不处于同一个抽象层，但可以围绕相同业务比较。\n\n## Node.js 与通用后端基础\n\n前置是 JavaScript、TypeScript、HTTP 和会话。[Node.js 独立路线](./10-NodeJS服务/index.md)收纳原十篇正文，使用原生HTTP帮助观察框架背后的机制；旧URL提供兼容跳转；后端共有的接口、权限与事务原则也可在Python分支交叉阅读。\n\n${foundation.map(name => `- [${title(path.join(nodeDirectory, name))}](./10-NodeJS服务/${name})`).join('\n')}\n\n## NestJS 服务路线\n\n[NestJS 阶段顺序](./11-NestJS服务/index.md)：定位与工程 → Module → Controller → Provider/DI → DTO/Pipe → Guard → Filter/Interceptor → 配置与生命周期 → 数据访问/事务 → 测试。已有JS/TS后可进入，不需要把Python作为前置。\n\n[运行 NestJS 任务服务项目](../11-项目实战/12-NestJS任务服务项目.md)。\n\n## Python 服务路线\n\n[Python 阶段顺序](./12-Python服务/index.md)：环境/venv → 数据类型与容器 → 函数/模块/异常 → 类型/Pydantic → async/ASGI → FastAPI请求 → Depends/资源 → 身份/归属 → 数据会话/事务 → 后台任务 → 测试 → 配置/部署/关闭。Python背景可以直接从这条路线起步，不要求先掌握Node。\n\n[运行 Python 任务服务项目](../11-项目实战/13-Python任务服务项目.md)。\n\n## 用同一业务完成阶段验收\n\n对三种实现分别验证：合法创建、非法输入、相同键重复请求、同键不同内容、Bob访问Alice资源、旧版本修改、重新连接后读取数据，以及写入失败后的回滚。框架错误码、生命周期与并发原理有差异，见[三栈接口与事务对照](./13-三栈接口与事务对照.md)。两条分支的数据库访问篇需要先完成[05数据库基础与事务](../05-数据库与数据建模/index.md)，再回读数据库与项目课。SQLite项目的持久化测试不能替代PostgreSQL行锁、隔离或生产部署验收；教学身份也不等于完整账户系统。\n\n[返回全栈课程](../index.md)\n`)

const projects = path.join(directory, '11-项目实战')
fs.writeFileSync(path.join(projects, 'index.md'), `---\ntitle: 项目实战：Node.js、NestJS 与 Python\n---\n\n# 项目实战\n\n前置：对应语言、后端、数据库与异步基础。01–10 以 Node.js + PostgreSQL 全栈切片串起需求到交付；11 是独立本地 AI 协议实验；12/13 分别运行 NestJS 与 Python/FastAPI 的持久化任务服务。两个框架项目覆盖共同任务合约，不包含原 Node 项目的全部导出与搜索接口。\n\n${fs.readdirSync(projects).filter(name => name.endsWith('.md') && name !== 'index.md').sort(collator.compare).map(name => `- [${title(path.join(projects, name))}](./${name})`).join('\n')}\n\n对照项目先通过本地真实API和持久化验收，再按产品要求接前端、队列和对象存储。保留框架校验错误码差异，不能仅凭相同路径认定任意实现可无改动替换。\n\n[后端学习顺序](../04-后端服务开发/index.md) · [返回完整路线](../index.md)\n`)
console.log(JSON.stringify({ lessons: count, stages: stages.length, backend: stages.find(stage => stage.name.startsWith('04-'))?.lessons.length, projects: stages.find(stage => stage.name.startsWith('11-'))?.lessons.length }))
