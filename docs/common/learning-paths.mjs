export const learningDomains = [
  { id: 'computer', title: '计算机', description: '第一层：计算机基础知识。理解硬件、操作系统、网络、数据结构、算法、编码与编译，建立所有技术的底层认知。', order: '组成与操作系统 → 网络 → 数据结构与算法 → 编码与编译 → 核心原理' },
  { id: 'frontend', title: '前端', description: '从语言、类型和浏览器开始，走到组件、源码、全栈框架与工程交付。', order: 'JavaScript → ES6 / Promise → TypeScript → Vue / React → Next.js → 工程化 / 微前端' },
  { id: 'backend', title: '后端', description: '掌握服务、数据与 AI 应用，把接口、鉴权、订单和多租户串成可运行的系统。', order: 'Node.js / Python → NestJS → 企业后端与 SaaS 订单 → Redis → AI → Agent' },
  { id: 'operations', title: '运维', description: '理解应用怎样运行、发布、监控和恢复，让本地项目走向可靠交付。', order: 'Linux 与网络 → Docker → Nginx → CI/CD → 可观测性与恢复' },
  { id: 'fullstack', title: '全栈', description: '以技术、原理、架构和工程四种能力贯穿一条独立路线，从零基础走到完整系统。', order: '基础 → Web → 前后端 → 数据与并发 → 交付与观测 → 架构 → AI → 项目' },
]

export const learningPaths = [
  {
    id: 'computer', domain: 'computer', title: '计算机基础知识', directory: 'view/learning/computer',
    description: '从 CPU、内存和进程出发，逐点学习七个基础领域，再串起 HTTP、DNS、TCP、堆栈、哈希表与 JavaScript 执行的七个核心问题。',
    outcome: '能沿着数据流解释程序如何执行、请求如何传输，并根据资源、复杂度与运行机制分析实际问题。', prerequisite: '可以从零开始；代码实验使用 JavaScript，先读懂变量、函数与循环即可',
    navigationExtras: [{ title: '计算机 · 七个核心原理', stage: '08-核心原理' }],
  },
  {
    id: 'fullstack', domain: 'fullstack', title: '全栈开发', directory: 'view/learning/fullstack',
    description: '按阶段学习计算机、Web、Node.js / NestJS / Python 后端、数据库、交付、架构与 AI，另设核心机制专题说明。',
    outcome: '能实现功能、解释原理、作出架构取舍，并完成需求、开发、测试、部署与维护闭环。', prerequisite: '可以从零开始，按阶段补齐前置知识',
    navigationExtras: [
      { title: '全栈 · Node.js 服务', stage: '04-后端服务开发/10-NodeJS服务' },
      { title: '全栈 · NestJS 服务', stage: '04-后端服务开发/11-NestJS服务' },
      { title: '全栈 · Python 服务', stage: '04-后端服务开发/12-Python服务' },
      { title: '全栈 · 核心机制专题说明', stage: '12-专题说明' },
    ],
  },
  {
    id: 'javascript', domain: 'frontend', title: 'JavaScript', directory: 'view/learning/javascript',
    resources: [{ title: '现代 JavaScript 教程', url: 'https://zh.javascript.info/', kind: '学习教程' }],
    description: '从变量、函数和对象出发，逐个掌握闭包、原型、异步、浏览器与语言机制。',
    outcome: '能解释代码为何这样运行，并完成网络请求、状态管理和工具库项目。', prerequisite: '可以从零开始；浏览器实践需 HTML / CSS 基础',
  },
  {
    id: 'es6', domain: 'frontend', title: 'ES6 与现代 JavaScript', directory: 'view/learning/es6',
    resources: [{ title: '阮一峰 ES6 入门', url: 'https://es6.ruanyifeng.com/', kind: '学习教程' }],
    description: '从 ES2015 核心到字符串、正则、数值、数组、对象、函数、类、模块、函数式编程与提案，逐知识点解释机制和版本。',
    outcome: '运行语言与库存实验，解释解构、迭代、装饰器、组合与二进制机制，区分正式标准、宿主实现与历史提案。', prerequisite: 'JavaScript 基本语法',
  },
  {
    id: 'promise', domain: 'frontend', title: 'Promise 与 Promise A+', directory: 'view/learning/promise',
    description: '从异步结果和链式传递讲到组合、并发、A+ then 契约、解析过程与完整手写实现。',
    outcome: '正确组织异步流程，理解原生 Promise 与 A+ 的范围，并通过官方 A+ 测试验证实现。', prerequisite: 'JavaScript 函数、对象与回调基础',
    navigationExtras: [{ title: 'Promise A+ · 规范与实现', stage: '04-Promises-A+规范' }],
  },
  {
    id: 'typescript', domain: 'frontend', title: 'TypeScript', directory: 'view/learning/typescript',
    description: '从类型标注到泛型、类型运算和工程配置，为接口、组件和公共库建立可靠契约。',
    outcome: '完成类型安全的 API 客户端与业务模块，理解运行时校验和静态检查的边界。', prerequisite: 'JavaScript 基础',
  },
  {
    id: 'vue', domain: 'frontend', title: 'Vue', directory: 'view/learning/vue',
    resources: [{ title: 'Vue 中文指南', url: 'https://cn.vuejs.org/guide/introduction.html', kind: '官方文档' }],
    description: '从模板、响应式和组件开始，深入路由、状态、源码、性能与完整项目。',
    outcome: '独立搭建 Vue 3 + TypeScript 应用，能排查更新、权限和工程问题。', prerequisite: 'JavaScript 基础；类型章节需 TypeScript',
  },
  {
    id: 'react',
    domain: 'frontend',
    title: 'React',
    directory: 'view/learning/react',
    resources: [{ title: 'React 中文 API 参考', url: 'https://zh-hans.react.dev/reference/react', kind: '官方文档' }],
    description: '从组件、状态与交互开始，完成应用，再沿着调度、Fiber 与 Hooks 阅读源码。',
    outcome: '完成 React 应用，读懂一次状态更新的源码链路。',
    prerequisite: 'JavaScript 与 HTML / CSS 基础',
  },
  {
    id: 'nextjs', domain: 'frontend', title: 'Next.js', directory: 'view/learning/nextjs',
    resources: [{ title: 'Next.js Docs', url: 'https://nextjs.org/docs', kind: '官方文档' }],
    description: '从 App Router 与组件边界开始，理解服务端渲染、缓存、接口与全栈应用的执行机制。',
    outcome: '完成可运行的知识笔记应用，能解释请求、渲染、缓存失效和安全边界。', prerequisite: 'JavaScript、TypeScript 与 React 基础',
  },
  {
    id: 'engineering', domain: 'frontend', title: '前端工程化', directory: 'view/learning/engineering',
    description: '从模块打包与编译器到 npm/pnpm、代码规范、测试、Monorepo、构建优化与 CI/CD，再拓展 SSR/SSG 和微前端。',
    outcome: '理解模块图、Loader/Plugin、分块、HMR 与缓存，串起依赖管理、质量检查、浏览器测试和自动构建。', prerequisite: 'JavaScript、Node.js 与一个前端框架基础',
  },
  {
    id: 'python',
    domain: 'backend',
    title: 'Python',
    directory: 'view/learning/python',
    resources: [{ title: 'Python 中文文档', url: 'https://docs.python.org/zh-cn/3/', kind: '官方文档' }],
    description: '从第一段脚本到类型、并发、Web 与数据库，把基础串成可测试的 API 项目。',
    outcome: '独立编写脚本，完成可测试、可部署的 Python 服务。',
    prerequisite: '可以从零开始',
  },
  {
    id: 'node',
    domain: 'backend',
    title: 'Node.js',
    directory: 'view/learning/node',
    resources: [{ title: 'Node.js 最新 API', url: 'https://nodejs.org/docs/latest/api/', kind: '官方文档' }],
    description: '从运行时、异步和 HTTP 走到流式接口、上下文管理、AI Chat 与 Agent 工具循环。',
    outcome: '完成笔记 API，并独立实现可测试的 AI Chat 与 Agent 服务。',
    prerequisite: 'JavaScript 基础',
    stageOrder: ['01', '09', '08', '02', '03', '04', '05', '07', '06'],
    foundationStage: '09-数据与IO基础',
  },
  {
    id: 'nest',
    domain: 'backend',
    title: 'NestJS',
    directory: 'view/learning/nest',
    resources: [{ title: 'NestJS 中文文档', url: 'https://docs.nestjs.cn/introduction/', kind: '中文社区文档' }],
    description: '从 TypeScript、依赖注入和路由开始，贯通鉴权、存储、测试与 AI Chat / Agent 模块。',
    outcome: '完成知识库 API，并用模块化方式交付 AI Chat 与 Agent 项目。',
    prerequisite: '先掌握 Node.js 与 TypeScript 基础',
    stageOrder: ['01', '09', '08', '02', '03', '04', '05', '07', '06'],
    foundationStage: '09-HTTP框架与模块基础',
  },
  {
    id: 'backend-business', domain: 'backend', title: '企业后端与 SaaS 订单', directory: 'view/learning/backend-business',
    description: '先逐文件写出login与路由，再以多租户订单贯通 Node、NestJS、Python 接口、鉴权、权限、数据、缓存与消息。',
    outcome: '从账号密码登录到订单 API，能写路由、接参数、返回响应，并解释租户、事务、状态与故障恢复。', prerequisite: '任一后端语言基础；接口入门可先跟着login实战完成',
  },
  {
    id: 'redis', domain: 'backend', title: 'Redis', directory: 'view/learning/redis',
    description: '独立学习数据类型、过期淘汰、持久化、事务脚本、缓存一致性、分布式能力与项目接入。',
    outcome: '能设计缓存、限流和队列方案，识别丢数据、一致性与故障恢复边界。', prerequisite: '命令行基础；应用接入需 Node.js 或 Python',
  },
  {
    id: 'ai',
    domain: 'backend',
    title: 'AI',
    directory: 'view/learning/ai',
    description: '逐个理解 AI、LLM、token 和 Prompt，再掌握向量数据库、Wiki、知识图谱、LangChain 与 RAG。',
    outcome: '解释 AI 应用各层机制，完成有证据引用和评测的知识库问答项目。',
    prerequisite: '概念可从零开始；动手实验需 Python 基础',
  },
  {
    id: 'agent',
    domain: 'backend',
    title: 'Agent',
    directory: 'view/learning/agent',
    description: '从 Tools、Skills、MCP 与 Harness，走到上下文、记忆、规划、多模型路由和多 Agent 协作。',
    outcome: '理解执行与安全边界，独立构建、测试和排查完整 Agent 系统。',
    prerequisite: '先完成 Python 与 AI 应用基础',
  },
  {
    id: 'operations', domain: 'operations', title: '运维与交付', directory: 'view/learning/operations',
    description: '从进程、端口和 Linux 到容器、反向代理、持续交付、监控、备份与故障处理。',
    outcome: '把一个服务部署起来，验证它的运行状态，并演练回滚与数据恢复。', prerequisite: '已完成任意一个可本地运行的项目',
  },
]

export function findLearningPath(articleId) {
  return learningPaths.find(learningPath => articleId.startsWith(`${learningPath.directory}/`))
}

export function getLearningStage(articleId) {
  const learningPath = findLearningPath(articleId)
  if (!learningPath) return null
  const relativePath = articleId.slice(learningPath.directory.length + 1)
  const parts = relativePath.split('/')
  return parts.length > 1 ? parts[0] : '99-排错参考'
}

export function formatStageTitle(stage) {
  return stage.replace(/^\d+[.、_\s-]+/, '')
}

export function getLearningStageRank(learningPath, stage) {
  const stageNumber = stage?.match(/^\d+/)?.[0]
  const configured = learningPath?.stageOrder?.indexOf(stageNumber)
  return configured !== undefined && configured >= 0 ? configured : 100 + Number(stageNumber || 99)
}
