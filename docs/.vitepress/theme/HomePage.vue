<script setup>
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { data } from '../../common/articles.data.mjs'

const libraryUrl = '/view/问题记录.html'
const topics = computed(() => data.categories)
const featuredNotes = computed(() => {
  const paths = ['vue的异步更新原理', 'useState', '1.TypeScript', '12.tiptap']
  return paths.map((path) => data.articles.find((article) => article.url.includes(path))).filter(Boolean)
})
const topicLabels = {
  computer: '第一层 · 计算机基础',
  fullstack: '技术、原理、架构与工程',
  javascript: '基础与原理',
  vue: '响应式与组件',
  react: 'Hooks 与状态',
  nextjs: '路由、渲染与全栈',
  typescript: '类型与实践',
  es6: '语言特性与版本',
  promise: '异步与规范',
  engineering: '构建、测试与协作',
  node: '运行时与服务',
  nest: '模块化后端',
  python: '脚本与工程',
  ai: '模型与检索',
  agent: '工具与工作流',
  redis: '数据结构与缓存',
  operations: '部署与恢复',
  practice: '探索与应用',
}
const featuredUrl = '/view/blogs/vue/1.Ref.html'
</script>

<template>
  <div class="garden-home">
    <section class="garden-hero" aria-labelledby="home-title">
      <div class="hero-copy">
        <p class="hero-intro"><span class="vpi-square-pen" aria-hidden="true"></span>鹤鸣的学习与思考</p>
        <h1 id="home-title">把学过的，<br>变成自己的。</h1>
        <p class="hero-description">按计算机基础、前端、后端、运维与全栈整理学习和实践。<br class="desktop-break">让零散的知识生长成体系，从基础一步步走到项目。</p>
        <div class="hero-actions">
          <a class="garden-button primary" :href="withBase(libraryUrl)">浏览知识库<span class="vpi-arrow-right" aria-hidden="true"></span></a>
          <a class="garden-button secondary" :href="withBase('/view/学习路线.html')">从零开始学</a>
        </div>
        <p class="hero-meta">{{ data.articles.length }} 篇学习手记<span aria-hidden="true">/</span>{{ topics.length }} 个知识专题<span aria-hidden="true">/</span>持续生长中</p>
      </div>

      <a class="featured-note" :href="withBase(featuredUrl)" aria-label="阅读 Vue 响应式入门：从 ref 开始">
        <div class="note-heading"><span>翻开一页笔记</span><span class="note-tag">Vue</span></div>
        <h2>响应式的起点，<br>从一个 ref 开始。</h2>
        <p>理解数据如何变化，也理解视图为何更新。</p>
        <pre aria-label="Vue ref 示例"><code><span class="code-keyword">import</span> { ref } <span class="code-keyword">from</span> <span class="code-string">'vue'</span>

<span class="code-keyword">const</span> message = <span class="code-function">ref</span>(<span class="code-string">'你好，世界'</span>)
message.value = <span class="code-string">'今天也学到了一点'</span></code></pre>
        <div class="note-footer"><span>Ref · isRef · shallowRef</span><span class="vpi-arrow-up" aria-hidden="true"></span></div>
      </a>
    </section>

    <section class="home-section course-section" aria-labelledby="courses-title">
      <div class="section-heading">
        <div><p class="section-caption">基础、进阶，再到独立完成项目</p><h2 id="courses-title">沿着路线，学到会用</h2></div>
        <a class="section-link" :href="withBase('/view/学习路线.html')">全部路线<span class="vpi-arrow-right" aria-hidden="true"></span></a>
      </div>
      <div v-for="domain in data.domains" :key="domain.id" class="home-domain">
        <div class="home-domain-heading"><h3>{{ domain.title }}</h3><a :href="withBase(`/view/学习路线.html#${domain.id}`)">{{ domain.order }}</a></div>
        <div class="course-links">
          <a v-for="course in domain.courses" :key="course.id" :href="withBase(course.url)"><strong>{{ course.title }}</strong><span>{{ course.stages.length }} 阶段 · {{ course.count }} 个知识点</span><span class="vpi-arrow-right" aria-hidden="true"></span></a>
        </div>
      </div>
    </section>

    <section id="topics" class="home-section" aria-labelledby="topics-title">
      <div class="section-heading">
        <div><p class="section-caption">循着兴趣，慢慢深入</p><h2 id="topics-title">知识有自己的脉络</h2></div>
        <a class="section-link" :href="withBase(libraryUrl)">全部笔记<span class="vpi-arrow-right" aria-hidden="true"></span></a>
      </div>
      <div v-for="domain in data.domains" :key="domain.id" class="topic-domain">
        <div class="home-domain-heading"><h3>{{ domain.title }}</h3><span>{{ domain.count }} 篇笔记</span></div>
        <div class="topic-grid" :class="{ 'single-topic': domain.categories.length === 1 }">
        <a v-for="topic in domain.categories" :key="topic.id" class="topic-link" :class="`topic-${topic.id}`" :href="withBase(topic.url)">
          <div class="topic-meta"><span>{{ topicLabels[topic.id] }}</span><span>{{ topic.count }} 篇</span></div>
          <h3>{{ topic.title }}<span class="vpi-arrow-right" aria-hidden="true"></span></h3>
          <p>{{ topic.description }}</p>
        </a>
        </div>
      </div>
    </section>

    <section class="home-section reading-section" aria-labelledby="reading-title">
      <div class="section-heading">
        <div><p class="section-caption">从一个问题，读懂一个知识点</p><h2 id="reading-title">值得翻开的几页</h2></div>
        <a class="section-link" :href="withBase(libraryUrl)">继续阅读<span class="vpi-arrow-right" aria-hidden="true"></span></a>
      </div>
      <div class="reading-list">
        <a v-for="article in featuredNotes" :key="article.id" :href="withBase(article.url)" class="reading-item">
          <span class="reading-category">{{ article.category }}</span>
          <div class="reading-copy"><h3>{{ article.title }}</h3><p>{{ article.description }}</p></div>
          <span class="vpi-arrow-right" aria-hidden="true"></span>
        </a>
      </div>
    </section>

    <aside class="garden-note"><span class="vpi-square-pen" aria-hidden="true"></span><p>这里没有标准答案，只有不断更新的理解。<br><span>把遇到的问题记下来，把想明白的事情写清楚。</span></p></aside>
  </div>
</template>

<style scoped>
.garden-home { max-width: 1120px; margin: 0 auto; padding: 0 32px; }
.garden-home a { text-decoration: none; font-weight: inherit; }
.garden-home h2, .garden-home h3 { border: 0; padding: 0; }
.garden-hero { display: grid; grid-template-columns: 1.2fr 1fr; align-items: center; gap: 64px; padding: 88px 0 84px; }
.hero-intro { display: flex; align-items: center; gap: 9px; color: var(--vp-c-brand-1); font-size: 14px; font-weight: 500; margin: 0 0 22px; }
.hero-intro span { width: 17px; height: 17px; }
.hero-copy h1 { color: var(--vp-c-text-1); font-size: clamp(40px, 4.5vw, 58px); line-height: 1.3; font-weight: 650; letter-spacing: -1.8px; margin: 0; }
.hero-description { color: var(--vp-c-text-2); font-size: 15px; line-height: 1.95; margin: 24px 0 28px; }
.hero-actions { display: flex; gap: 12px; flex-wrap: wrap; }
.garden-button { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; gap: 16px; padding: 0 21px; border: 1px solid transparent; border-radius: 7px; font-size: 14px; font-weight: 550; transition: background-color .18s, border-color .18s; }
.garden-button.primary { background: var(--vp-c-brand-3); color: var(--vp-button-brand-text); }
.garden-button.primary:hover { background: var(--vp-c-brand-2); }
.garden-button.secondary { border-color: var(--vp-c-divider); color: var(--vp-c-text-1); }
.garden-button.secondary:hover { background: var(--vp-c-bg-soft); border-color: var(--vp-c-brand-1); }
.garden-button span { width: 16px; height: 16px; }
.hero-meta { color: var(--vp-c-text-2); display: flex; gap: 12px; flex-wrap: wrap; margin: 25px 0 0; font-size: 12px; }
.hero-meta span { color: var(--vp-c-divider); }
.featured-note { display: block; min-width: 0; padding: 27px 28px 19px; border: 1px solid var(--garden-note-border); background: var(--garden-note-bg); border-radius: 12px; transform: rotate(1deg); transition: transform .2s, border-color .2s; }
.featured-note:hover { border-color: var(--vp-c-brand-1); transform: rotate(0); }
.note-heading { display: flex; align-items: center; justify-content: space-between; color: var(--vp-c-text-2); font-size: 12px; }
.note-tag { color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); padding: 2px 10px; border-radius: 4px; font-size: 12px; font-weight: 600; }
.featured-note h2 { font-size: 26px; font-weight: 600; line-height: 1.5; letter-spacing: -.5px; margin: 22px 0 10px; color: var(--vp-c-text-1); }
.featured-note p { font-size: 13px; color: var(--vp-c-text-2); margin: 0 0 23px; }
.featured-note pre { margin: 0; padding: 20px 0; border-top: 1px solid var(--garden-note-border); border-bottom: 1px solid var(--garden-note-border); font-size: 12px; line-height: 1.9; overflow-x: auto; color: var(--vp-c-text-1); }
.featured-note code { font-family: var(--vp-font-family-mono); background: transparent; padding: 0; color: inherit; border-radius: 0; }
.code-keyword { color: var(--garden-code-keyword); }
.code-string { color: var(--vp-c-brand-1); }
.code-function { color: var(--garden-code-function); }
.note-footer { display: flex; align-items: center; justify-content: space-between; color: var(--vp-c-text-2); font-size: 11px; margin-top: 17px; }
.note-footer .vpi-arrow-up { transform: rotate(45deg); width: 17px; height: 17px; color: var(--vp-c-brand-1); }
.home-section { scroll-margin-top: 100px; padding: 5px 0 56px; }
.course-links { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.home-domain + .home-domain { margin-top: 26px; }
.home-domain-heading { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px 20px; margin: 0 0 12px; }
.home-domain-heading h3 { font-size: 17px; font-weight: 600; margin: 0; }
.home-domain-heading a { font-size: 12px; line-height: 1.9; color: var(--vp-c-text-2); }
.home-domain-heading > span { font-size: 12px; color: var(--vp-c-text-2); }
.topic-domain + .topic-domain { margin-top: 26px; }
.topic-grid.single-topic { grid-template-columns: 1fr; }
.topic-grid.single-topic .topic-link { border: 0 !important; }
.course-links a { display: grid; grid-template-columns: 1fr 18px; gap: 7px 12px; padding: 18px 20px; border: 1px solid var(--vp-c-divider); border-radius: 7px; }
.course-links a:hover { background: var(--vp-c-bg-soft); }
.course-links strong { font-size: 17px; font-weight: 550; }
.course-links a > span:first-of-type { grid-column: 1; grid-row: 2; color: var(--vp-c-text-2); font-size: 12px; }
.course-links a > span:last-child { grid-column: 2; grid-row: 1 / 3; align-self: center; color: var(--vp-c-brand-1); }
.section-heading { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; margin-bottom: 25px; }
.section-caption { font-size: 12px; color: var(--vp-c-text-2); margin: 0 0 7px; }
.section-heading h2 { font-size: 25px; line-height: 1.5; font-weight: 600; letter-spacing: -.6px; margin: 0; }
.section-link { display: inline-flex; align-items: center; gap: 9px; font-size: 13px; white-space: nowrap; color: var(--vp-c-text-2); min-height: 32px; }
.section-link:hover { color: var(--vp-c-brand-1); }
.section-link span { width: 15px; height: 15px; }
.topic-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid var(--vp-c-divider); border-radius: 10px; overflow: hidden; background: var(--vp-c-bg); }
.topic-link { min-width: 0; display: block; padding: 25px 25px 27px; transition: background-color .18s; }
.topic-link { border-bottom: 1px solid var(--vp-c-divider); }
.topic-link:not(:nth-child(3n)) { border-right: 1px solid var(--vp-c-divider); }
.topic-link:hover { background: var(--vp-c-bg-soft); }
.topic-meta { display: flex; justify-content: space-between; gap: 12px; font-size: 11px; color: var(--vp-c-text-2); margin-bottom: 14px; }
.topic-meta > span:last-child { font-variant-numeric: tabular-nums; }
.topic-link h3 { display: flex; align-items: center; gap: 12px; font-size: 18px; font-weight: 600; margin: 0 0 9px; color: var(--vp-c-text-1); }
.topic-link h3 span { width: 15px; height: 15px; margin-left: auto; color: var(--vp-c-text-2); opacity: .55; }
.topic-link:hover h3, .topic-link:hover h3 span { color: var(--vp-c-brand-1); opacity: 1; }
.topic-link p { font-size: 13px; color: var(--vp-c-text-2); line-height: 1.8; margin: 0; }
.reading-section { padding-top: 12px; }
.reading-list { border-top: 1px solid var(--vp-c-divider); }
.reading-item { display: grid; grid-template-columns: 140px 1fr 20px; align-items: center; gap: 24px; padding: 24px 4px; border-bottom: 1px solid var(--vp-c-divider); }
.reading-category { font-size: 12px; color: var(--vp-c-brand-1); }
.reading-copy { min-width: 0; }
.reading-copy h3 { margin: 0 0 5px; font-size: 16px; font-weight: 550; line-height: 1.6; }
.reading-copy p { margin: 0; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; }
.reading-item > span:last-child { width: 17px; height: 17px; color: var(--vp-c-text-2); }
.reading-item:hover h3, .reading-item:hover > span:last-child { color: var(--vp-c-brand-1); }
.garden-note { display: flex; align-items: center; justify-content: center; gap: 18px; text-align: left; padding: 12px 0 64px; color: var(--vp-c-text-2); }
.garden-note > span { width: 23px; height: 23px; color: var(--vp-c-brand-1); flex: none; }
.garden-note p { font-size: 13px; line-height: 1.9; margin: 0; }
.garden-note p span { font-size: 12px; }
@media (min-width: 1440px) { .garden-hero { padding-top: 104px; padding-bottom: 96px; } }
@media (max-width: 959px) {
  .garden-hero { gap: 30px; padding-top: 60px; padding-bottom: 64px; }
  .hero-copy h1 { font-size: 42px; }
  .hero-description { font-size: 14px; }
  .desktop-break { display: none; }
  .featured-note { padding: 22px; }
  .featured-note h2 { font-size: 23px; }
  .featured-note pre { font-size: 11px; }
  .topic-link { padding: 22px 18px; }
  .topic-link h3 { font-size: 17px; }
}
@media (max-width: 639px) {
  .garden-home { padding: 0 24px; }
  .garden-hero { grid-template-columns: 1fr; gap: 40px; padding-top: 42px; padding-bottom: 54px; }
  .hero-copy h1 { font-size: 42px; letter-spacing: -1px; }
  .hero-intro { margin-bottom: 18px; font-size: 13px; }
  .hero-description { margin: 20px 0 25px; }
  .hero-meta { font-size: 11px; gap: 10px; margin-top: 22px; }
  .featured-note { transform: none; padding: 23px; }
  .featured-note h2 { font-size: 24px; margin-top: 18px; }
  .featured-note pre { font-size: 11px; }
  .section-heading { gap: 12px; margin-bottom: 20px; }
  .section-heading h2 { font-size: 22px; }
  .section-link { font-size: 12px; }
  .topic-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .course-links { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .course-links a { padding: 16px 14px; }
  .course-links strong { font-size: 16px; }
  .course-links a > span:first-of-type { font-size: 11px; }
  .topic-link { padding: 21px 16px; border: 0 !important; }
  .topic-link:not(:nth-last-child(-n+2)) { border-bottom: 1px solid var(--vp-c-divider) !important; }
  .topic-link:nth-child(odd) { border-right: 1px solid var(--vp-c-divider) !important; }
  .topic-meta { font-size: 10px; gap: 5px; }
  .topic-link h3 { font-size: 16px; line-height: 1.6; }
  .topic-link h3 span { display: none; }
  .topic-link p { font-size: 12px; }
  .home-section { padding-bottom: 40px; }
  .reading-item { grid-template-columns: 1fr 18px; gap: 7px 12px; padding: 20px 0; }
  .reading-category { grid-column: 1 / -1; font-size: 11px; }
  .reading-copy h3 { font-size: 15px; }
  .reading-copy p { font-size: 12px; }
  .garden-note { align-items: flex-start; gap: 12px; padding-bottom: 40px; }
  .garden-note > span { width: 18px; height: 18px; margin-top: 4px; }
  .garden-note p { font-size: 12px; }
}
@media (prefers-reduced-motion: reduce) { .featured-note, .garden-button, .topic-link { transition: none; transform: none; } }
</style>
