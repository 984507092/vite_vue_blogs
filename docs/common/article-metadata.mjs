import { findLearningPath, formatStageTitle, getLearningStage, getLearningStageRank, learningDomains, learningPaths } from './learning-paths.mjs';
import { resolveLearningConcepts } from './learning-concepts.mjs';

export const articleCategories = [
  { id: 'computer', title: '计算机基础知识', description: '计算机组成、操作系统、网络、数据结构、算法、编码与编译，以及七个贯穿各层的核心原理。' },
  { id: 'fullstack', title: '全栈开发', description: '从零到项目，贯穿四种能力与 Node.js、NestJS、Python 后端路线，独立详解数据并发、系统设计与运维机制。' },
  { id: 'javascript', title: 'JavaScript 与浏览器', description: 'JavaScript、CSS、浏览器原理与设计模式，串起前端开发的基础知识。' },
  { id: 'es6', title: 'ES6 与现代 JavaScript', description: '语言扩展、解构、对象方法、类与模块、装饰器、函数式和二进制，逐点讲清原理与标准状态。' },
  { id: 'promise', title: 'Promise 与 Promise A+', description: '异步结果、链式调用、组合并发、A+ 规范与完整手写实现。' },
  { id: 'typescript', title: 'TypeScript', description: '类型基础、接口、泛型与类型练习，在实践中理解类型系统。' },
  { id: 'vue', title: 'Vue', description: '组合式 API、响应式原理、源码与路由实践，建立完整的 Vue 知识体系。' },
  { id: 'react', title: 'React', description: '从组件与项目实战，到 Scheduler、Fiber 和 Hooks 源码的完整学习路线。' },
  { id: 'nextjs', title: 'Next.js', description: 'App Router、服务端组件、渲染缓存与全栈项目，理解 React 应用的服务端执行。' },
  { id: 'engineering', title: '前端工程化', description: '模块打包、构建与编译、依赖管理、代码规范、测试、Monorepo、优化与 CI/CD，并拓展微前端。' },
  { id: 'node', title: 'Node.js', description: '运行时、异步、网络与工程化，逐步实现 API、AI Chat 和 Agent。' },
  { id: 'nest', title: 'NestJS', description: '模块、依赖注入、路由与鉴权，贯通知识库、流式聊天和 Agent 项目。' },
  { id: 'python', title: 'Python', description: '从语法基础到并发、Web、数据库和完整项目实战。' },
  { id: 'ai', title: 'AI', description: 'AI、LLM、token、Prompt、向量与知识库，逐层理解模型和检索应用。' },
  { id: 'agent', title: 'Agent', description: '工具、协议、执行系统、规划、记忆、协作与沙箱，完整理解 Agent。' },
  { id: 'backend-business', title: '企业后端与 SaaS 订单', description: '三栈接口、SSO、租户与权限、订单状态、事务锁、缓存和消息的完整业务主线。' },
  { id: 'redis', title: 'Redis', description: '从数据类型、持久化到缓存一致性、分布式能力与应用接入的独立课程。' },
  { id: 'operations', title: '运维与交付', description: 'Linux、网络、容器、代理、发布、监控与恢复，让项目能够可靠运行。' },
  { id: 'practice', title: '专题实践', description: '富文本编辑器、微前端、小程序与 HarmonyOS，记录完整的实践过程。' }
].map(category => ({ ...category, domain: learningPaths.find(course => course.id === category.id)?.domain || 'frontend' }));

export const articleSources = [
  ...learningPaths.map(learningPath => ({ directory: learningPath.directory, categoryId: learningPath.id })),
  { directory: 'view/problem', categoryId: 'javascript', rules: [
    { pattern: /^(?:node|volta)/i, categoryId: 'node' },
    { pattern: /^(?:unocss|tailwindcss)/i, categoryId: 'engineering' },
    { pattern: /^(?:uniapp|emoji|微前端)/i, categoryId: 'practice' }
  ] },
  { directory: 'view/blogs/vue', categoryId: 'vue' },
  { directory: 'view/blogs/script', categoryId: 'vue' },
  { directory: 'view/blogs/style', categoryId: 'vue' },
  { directory: 'view/blogs/react', categoryId: 'react' },
  { directory: 'view/blogs/typescript', categoryId: 'typescript' },
  { directory: 'view/blogs/webpack', categoryId: 'engineering' },
  { directory: 'view/learningNotes', categoryId: 'practice', rules: [
    { pattern: /^(?:\d+\.)?(?:函数防抖|原型链|设计模式)/, categoryId: 'javascript' },
    { pattern: /^(?:\d+\.)?node/i, categoryId: 'node' },
    { pattern: /^(?:\d+\.)?(?:babe|babel)/i, categoryId: 'engineering' }
  ] },
  { directory: 'view/vue-problem', categoryId: 'vue', rules: [
    { pattern: /^vite/i, categoryId: 'engineering' }
  ] },
  { directory: 'view/typescript-problem', categoryId: 'typescript' },
  { directory: 'view/goldenHouse', categoryId: 'practice' }
];

export const exampleArticleIds = new Set([
  'view/learningNotes/98.markdown-examples',
  'view/learningNotes/99.api-examples'
]);

export const duplicateArticleIds = new Set(['view/blogs/react/2.useState', 'view/blogs/react/3.useReducer']);

const articleOverrides = {
  'view/blogs/script/what-setup': { title: 'script setup：从编译到组件初始化' },
  'view/blogs/script/what-macros': { title: 'Vue 编译宏：语法处理与运行时边界' },
  'view/blogs/script/setup-vars': { title: 'setup 变量：绑定收集与模板可见性' },
  'view/blogs/script/setup-component': { title: 'setup 组件：导入、注册与模板解析' },
  'view/blogs/script/defineProps': { title: 'defineProps：属性声明的编译过程' },
  'view/blogs/script/definePropsDestructure': { title: '响应式 props 解构：绑定与改写' },
  'view/blogs/script/defineEmits': { title: 'defineEmits：事件声明的编译过程' },
  'view/blogs/script/defineExpose': { title: 'defineExpose：组件公开实例的形成' },
  'view/blogs/script/defineModel': { title: 'defineModel：模型声明与双向绑定编译' },
  'view/blogs/style/scoped-style': { title: 'scoped 样式：选择器与作用域标记编译' },
  'view/blogs/style/scoped-template': { title: 'scoped 模板：作用域标记与节点生成' },
  'view/blogs/style/v-bind-style': { title: 'CSS v-bind：组件状态与样式变量' },
  'view/learningNotes/1.函数防抖和节流': { title: '函数防抖与节流' },
  'view/learningNotes/14.设计模式': {
    title: '发布订阅与单例模式',
    description: '通过 Vue 组件通信示例实现 EventBus，整理发布订阅模式与单例模式的用法。'
  },
  'view/learningNotes/15.原型链': {
    title: '原型链与 JavaScript 继承',
    description: '从对象创建、prototype 与 __proto__ 的关系出发，理解 new 的执行过程和常见继承方式。'
  },
  'view/problem/超出部分省略号': {
    title: 'CSS 单行与多行文本省略',
    description: '记录 text-overflow 与 -webkit-line-clamp 的用法，分别实现单行和多行文本的省略显示。'
  },
  'view/problem/大屏自适应': {
    description: '记录 v-scale-screen 在 Vue 2 与 Vue 3 中的接入方式，并通过缩放计算实现大屏适配。'
  },
  'view/problem/好用的CSS': { title: 'CSS 点击穿透与滤镜' },
  'view/problem/模拟Promise.all 的实现': {
    description: '手写 Promise.all 的核心流程，处理普通值与 Promise 的混合输入、结果顺序和失败传播。'
  },
  'view/problem/你所不知道系列': { title: 'DOM 观察器与 JavaScript 运算细节' },
  'view/problem/前端性能问题': {
    description: '区分 FP、FCP、LCP、CLS 等性能指标，并整理资源加载、缓存与框架层面的优化方法。'
  },
  'view/problem/前端一些题': {
    title: 'HTML、CSS 与 JavaScript 面试题',
    description: '按 HTML、CSS 和 JavaScript 整理常见面试问题，涵盖语义化、布局、类型转换、原型链与作用域。'
  },
  'view/problem/前端一些题2': {
    title: 'JavaScript 代码题与执行结果',
    description: '通过变量提升、闭包、模板字符串、类型转换和异步执行等代码题，记录输出结果与原因。'
  },
  'view/problem/实现选中当前项': { title: 'CSS 实现当前项与前置项选中' },
  'view/problem/图片加载如何兜底': {
    description: '使用 Image 对象监听加载成功与失败，以 Promise 组织加载过程，并在失败时切换到兜底图片。'
  },
  'view/problem/JS模块化': {
    title: 'JavaScript 模块化基础',
    description: '梳理 CommonJS、AMD、CMD 与 ES Module 等模块化方式，以及它们的导入导出和使用场景。'
  },
  'view/problem/Promise': { title: 'Promise 基础与异步流程' },
  'view/problem/Promise捕获异常': { title: '使用 await-to-js 处理异步异常' },
  'view/problem/Promise管理': {
    title: 'Promise 串并行与并发控制',
    description: '整理 Promise 任务的并行、串行、窗口并发控制，以及通过包装函数中止等待的实现方式。'
  },
  'view/blogs/vue/1.Ref': { title: 'ref 与响应式基础' },
  'view/blogs/vue/2.Reactive': { title: 'reactive 与响应式对象' },
  'view/blogs/vue/3.认识to系列全家桶': { title: 'toRef 与 toRefs 的使用' },
  'view/vue-problem/vue2源码': {
    title: 'Vue 2 源码阅读资料',
    description: '收录 Vue 2 源码学习教程的参考链接，便于继续阅读原始资料。'
  },
  'view/vue-problem/Vue用法': {
    title: 'Vue 组件、插槽与插件用法',
    description: '整理 Vue 中的自定义指令、插槽、组件、mixin、extends 与插件用法，并对照 MVC 和 MVVM 的数据流。'
  },
  'view/vue-problem/Vue3源码': {
    description: '梳理 Vue 3 源码模块，并逐步实现响应式依赖追踪、computed 缓存与 watch 侦听器。'
  },
  'view/blogs/react/99.React16 18': {
    title: 'React 16 与 18 综合笔记',
    description: '从 JSX、组件与事件处理出发，整理 React 16 与 18 中的常用写法、组件通信和性能优化。'
  },
  'view/blogs/typescript/1.TypeScript': {
    title: 'TypeScript 入门与类型基础',
    description: '从 TypeScript 的安装与编译开始，整理字符串、数字、布尔值、null、undefined 和 void 等基础类型。'
  },
  'view/blogs/typescript/2. TypeScript任意类型': { title: 'any 与 unknown 的区别' },
  'view/typescript-problem/TS练习': {
    title: 'TypeScript 类型练习',
    description: '通过手写 Pick、Readonly 和安全的属性读取函数，练习 keyof、in、泛型约束与映射类型。'
  },
  'view/blogs/webpack/2.模块化&webpack': {
    title: '模块化规范与 webpack 配置',
    description: '从全局函数、命名空间和 IIFE 过渡到模块化规范，再整理 webpack 的入口、输出与资源处理配置。'
  },
  'view/learningNotes/2.node服务初步搭建': {
    title: 'Node.js 服务搭建与 Koa 路由',
    description: '搭建基础 Node.js 服务，接入 Koa 路由、跨域和请求体解析，并通过天气接口示例组织配置与响应。'
  },
  'view/learningNotes/3.Node基础': { title: 'Node.js 基础与模块化' },
  'view/learningNotes/4.Node框架': {
    title: 'Node.js 框架与 BFF 实践',
    description: '对比 Express 与 Koa 的中间件用法，记录 BFF 的职责、设计考虑和 Sequelize 的基础使用。'
  },
  'view/learningNotes/5.NodeAPI': {
    title: 'Node.js 内置 API 与事件循环',
    description: '整理 Buffer、Stream、Event 等 Node.js 内置能力，以及事件循环、发布订阅和观察者模式。'
  },
  'view/blogs/webpack/6.webpack3升级webpack5(一)': { title: 'webpack 3 升级 webpack 5（一）' },
  'view/blogs/webpack/7.webpack3升级webpack5(二)': { title: 'webpack 3 升级 webpack 5（二）' },
  'view/blogs/webpack/8.webpack3升级webpack5(三)': { title: 'webpack 3 升级 webpack 5（三）' },
  'view/blogs/webpack/9.webpack5基础配置': {
    title: 'webpack 5 基础配置',
    description: '整理 Vue 项目中的 webpack 5 基础配置，包括入口、输出、loader、插件以及开发服务设置。'
  },
  'view/blogs/webpack/10.webpack5详细配置(附带注释)': { title: 'webpack 5 完整配置与注释' },
  'view/learningNotes/11.Babe记录': { title: 'Babel 转译与兼容性' },
  'view/problem/node后台和包管理工具': {
    title: 'Node.js 版本与包管理工具',
    description: '记录 nvm 与 fnm 的安装、版本切换及环境配置，并排查 npm、pnpm 等包管理工具的镜像设置。'
  },
  'view/problem/tailwindcss和unocss的区别': { title: 'Tailwind CSS 与 UnoCSS 的区别' },
  'view/problem/unocss配置': { title: 'VitePress 接入 UnoCSS' },
  'view/vue-problem/Vitepress部署': {
    title: 'VitePress 图片预览配置',
    description: '在 VitePress 主题中接入 medium-zoom，并在首次挂载和路由切换后重新初始化图片预览。'
  },
  'view/problem/volta工具': {
    title: '使用 Volta 管理 Node.js 开发环境',
    description: '记录 Volta 的安装、Node.js 版本管理和项目版本固定方式，以及 Windows 环境中的常见配置问题。'
  },
  'view/goldenHouse/1.HarmonyOS-NEXT': {
    title: 'HarmonyOS NEXT 组件与应用开发',
    description: '从 ArkUI 基础组件与布局开始，整理 HarmonyOS NEXT 的交互、页面与网络请求等应用开发笔记。'
  },
  'view/learningNotes/12.tiptap基本教程': {
    title: 'TipTap 编辑器入门',
    description: '在 Vue 中接入 TipTap，记录编辑器配置、自定义工具栏、扩展节点以及图片等内容的处理方式。'
  },
  'view/learningNotes/13.tiptap问题记录一': {
    title: 'TipTap 连续空格回显问题',
    description: '排查富文本回显时连续空格被合并的问题，记录 white-space 与 TipTap preserveWhitespace 的配置过程。'
  },
  'view/problem/emoji插件': {
    title: 'Vue 表情选择器接入',
    description: '接入 v-emoji-picker 等 Vue 表情选择器，记录安装、选择事件与自定义表情分类的用法。'
  }
};

const titleCollator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });

export function normalizeArticleId(sourcePath) {
  let normalized = sourcePath.replace(/\\/g, '/').split(/[?#]/)[0];
  try {
    normalized = decodeURIComponent(normalized);
  } catch {
    normalized = sourcePath.replace(/\\/g, '/').split(/[?#]/)[0];
  }
  const viewPosition = normalized.indexOf('view/');
  const articleId = normalized.slice(viewPosition >= 0 ? viewPosition : 0).replace(/^\/+|\.(?:md|html)$/g, '');
  return articleId.endsWith('/') ? `${articleId}index` : articleId;
}

export function findArticleCategory(sourcePath) {
  const articleId = normalizeArticleId(sourcePath);
  const source = articleSources.find(group => articleId.startsWith(`${group.directory}/`));
  if (!source) return undefined;
  const filename = articleId.split('/').at(-1);
  const categoryId = source.rules?.find(rule => rule.pattern.test(filename))?.categoryId || source.categoryId;
  return articleCategories.find(category => category.id === categoryId);
}

export function isListedArticle(sourcePath) {
  const articleId = normalizeArticleId(sourcePath);
  const legacyNodeRedirect = /^view\/learning\/fullstack\/04-后端服务开发\/(?:0[1-9]|10)-[^/]+$/.test(articleId);
  return Boolean(findArticleCategory(articleId)) && !legacyNodeRedirect && !/(?:^|\/)(?:index|README)$/i.test(articleId) && !exampleArticleIds.has(articleId) && !duplicateArticleIds.has(articleId);
}

function plainText(value) {
  return String(value)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getArticleTitle(sourcePath, source = '', frontmatter = {}) {
  const articleId = normalizeArticleId(sourcePath);
  const filename = articleId.split('/').at(-1);
  const heading = source.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '').match(/^#{1,2}\s+(.+)$/m)?.[1];
  return plainText(articleOverrides[articleId]?.title || frontmatter?.title || getSourceField(source, 'title') || heading || filename)
    .replace(/^\d+[.、_\s-]+/, '')
    .replace(/\.(?:md|html)$/i, '');
}

export function getArticleDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date && Number.isNaN(value.getTime())) return null;
  const rawDate = value instanceof Date ? value.toISOString() : String(value).trim();
  const dateParts = rawDate.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:$|[T\s])/);
  if (!dateParts) return null;
  const candidate = `${dateParts[1]}-${dateParts[2].padStart(2, '0')}-${dateParts[3].padStart(2, '0')}`;
  const parsedDate = new Date(`${candidate}T00:00:00Z`);
  return Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== candidate ? null : candidate;
}

function getSourceField(source, field) {
  const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return header?.[1].match(new RegExp(`^${field}:\\s*(.+)$`, 'm'))?.[1]?.trim().replace(/^['"]|['"]$/g, '');
}

export function getArticleDescription(source = '', fallback = '') {
  const content = source
    .replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  let fence = null;
  const paragraphs = [];
  for (const line of content.split(/\r?\n/)) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0];
      else if (fence === fenceMatch[1][0]) fence = null;
      continue;
    }
    if (fence || /^\s*(?:#{1,6}\s|\||:::|<\/?(?:template|div|img)|!\[|https?:\/\/|\[[^\]]+\]:)/i.test(line)) continue;
    if (/https?:\/\/|<a\b/i.test(line)) {
      const surroundingText = plainText(line
        .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, '')
        .replace(/\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/<https?:\/\/[^>]+>/g, '')
        .replace(/https?:\/\/[^\s<]+/g, ''));
      if (surroundingText.replace(/[\s。:：，、；;]/g, '').length < 18) continue;
    }
    if (/^\s*(?:npm|pnpm|yarn|npx|tsc|node)\s/i.test(line)) continue;
    const paragraph = plainText(line.replace(/^\s*(?:[-+*>]\s+|\d+[.)、]\s*)/, ''));
    if (paragraph.length >= 24 && !/^https?:\/\//i.test(paragraph)) paragraphs.push(paragraph);
    if (paragraphs.length) break;
  }
  const description = paragraphs[0] || fallback;
  const characters = Array.from(description);
  return characters.length > 112 ? `${characters.slice(0, 111).join('')}…` : description;
}

export function compareArticlePaths(firstPath, secondPath) {
  const firstCourse = findLearningPath(normalizeArticleId(firstPath));
  const secondCourse = findLearningPath(normalizeArticleId(secondPath));
  if (firstCourse && !secondCourse) return -1;
  if (!firstCourse && secondCourse) return 1;
  if (firstCourse && secondCourse) {
    if (firstCourse.id === secondCourse.id) {
      const stageDifference = getLearningStageRank(firstCourse, getLearningStage(firstPath)) - getLearningStageRank(secondCourse, getLearningStage(secondPath));
      if (stageDifference) return stageDifference;
    }
    return titleCollator.compare(normalizeArticleId(firstPath), normalizeArticleId(secondPath));
  }
  const firstFilename = normalizeArticleId(firstPath).split('/').at(-1);
  const secondFilename = normalizeArticleId(secondPath).split('/').at(-1);
  return titleCollator.compare(firstFilename, secondFilename);
}

export function createArticle(page) {
  const articleId = normalizeArticleId(page.url);
  const category = findArticleCategory(articleId);
  if (!category) return null;
  const learningPath = findLearningPath(articleId);
  const stageId = getLearningStage(articleId);
  return {
    id: articleId,
    title: getArticleTitle(articleId, page.src, page.frontmatter),
    url: `/${articleId}.html`,
    category: category.title,
    categoryId: category.id,
    domain: category.domain,
    description: articleOverrides[articleId]?.description || page.frontmatter?.description || getSourceField(page.src || '', 'description') || getArticleDescription(page.src, category.description),
    track: learningPath?.id || null,
    stageId,
    stage: stageId ? formatStageTitle(stageId) : null,
    date: getArticleDate(page.frontmatter?.date ?? getSourceField(page.src || '', 'date'))
  };
}

export function buildArticleCatalog(pages) {
  const articles = pages
    .filter(page => isListedArticle(page.url))
    .map(createArticle)
    .sort((firstArticle, secondArticle) => {
      const categoryDifference = articleCategories.findIndex(category => category.id === firstArticle.categoryId)
        - articleCategories.findIndex(category => category.id === secondArticle.categoryId);
      return categoryDifference || compareArticlePaths(firstArticle.id, secondArticle.id);
    });
  const categories = articleCategories.map(category => ({
    ...category,
    count: articles.filter(article => article.categoryId === category.id).length,
    url: `/view/问题记录.html#category=${category.id}`
  }));
  const courses = learningPaths.map(learningPath => {
    const lessons = articles.filter(article => article.track === learningPath.id);
    const stageIds = [...new Set(lessons.map(article => article.stageId))];
    return {
      ...learningPath,
      url: `/${learningPath.directory}/index.html`,
      count: lessons.length,
      foundationUrl: learningPath.foundationStage ? `/${learningPath.directory}/${learningPath.foundationStage}/index.html` : null,
      concepts: resolveLearningConcepts(learningPath.id, articles),
      stages: stageIds.map(stageId => ({
        id: stageId,
        title: formatStageTitle(stageId),
        url: `/${learningPath.directory}/${stageId}/index.html`,
        count: lessons.filter(article => article.stageId === stageId).length,
        articles: lessons.filter(article => article.stageId === stageId),
      })),
    };
  });
  const domains = learningDomains.map(domain => ({
    ...domain,
    count: articles.filter(article => article.domain === domain.id).length,
    categories: categories.filter(category => category.domain === domain.id),
    courses: courses.filter(course => course.domain === domain.id),
  }));
  return { articles, categories, courses, domains };
}
