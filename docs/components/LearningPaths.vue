<script setup>
  import { data } from "../common/articles.data.mjs";
  import { withBase } from "vitepress";
</script>

<template>
  <main class="learning-paths">
    <a
      class="paths-back"
      :href="withBase('/')">
      <span
        class="vpi-arrow-left"
        aria-hidden="true"></span>
      返回首页
    </a>
    <header class="paths-heading">
      <p>从一个知识点，到一个完整项目</p>
      <h1>循序学习，动手完成。</h1>
      <div>
        每条路线按阶段推进，每个知识点独立成文。先读懂概念，再运行示例，最后用项目检验理解。
      </div>
      <a
        class="paths-diagrams"
        :href="withBase('/view/原理图谱.html')">
        原理图谱：从执行过程和数据流进入正文
        <span
          class="vpi-arrow-right"
          aria-hidden="true"></span>
      </a>
    </header>
    <nav
      class="domain-jumps"
      aria-label="按学习方向跳转">
      <a
        v-for="domain in data.domains"
        :key="domain.id"
        :href="`#${domain.id}`">
        {{ domain.title }}
        <span>{{ domain.courses.length }} 条路线</span>
      </a>
    </nav>
    <section
      v-for="domain in data.domains"
      :id="domain.id"
      :key="domain.id"
      class="domain-section"
      :aria-labelledby="`${domain.id}-title`">
      <header class="domain-heading">
        <h2 :id="`${domain.id}-title`">{{ domain.title }}</h2>
        <p>{{ domain.description }}</p>
        <div>{{ domain.order }}</div>
      </header>
      <div class="path-grid">
        <article
          v-for="course in domain.courses"
          :key="course.id"
          class="learning-path">
          <div class="path-meta">
            <span>{{ course.stages.length }} 个阶段</span>
            <span>{{ course.count }} 个知识点</span>
          </div>
          <h3>
            <a :href="withBase(course.url)">
              {{ course.title }}
              <span
                class="vpi-arrow-right"
                aria-hidden="true"></span>
            </a>
          </h3>
          <div
            v-if="course.resources?.length"
            class="path-resources"
            :aria-label="`${course.title}参考文档`">
            <a
              v-for="resource in course.resources"
              :key="resource.url"
              :href="resource.url"
              target="_blank"
              rel="noopener noreferrer">
              <span class="resource-kind">{{ resource.kind }}</span>
              {{ resource.title }}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
          <p>{{ course.description }}</p>
          <div class="path-prerequisite">
            开始之前：{{ course.prerequisite }}
          </div>
          <a
            v-if="course.foundationUrl"
            class="path-foundation"
            :href="withBase(course.foundationUrl)">
            先补基础：{{
              course.id === "node"
                ? "I/O、线程、数据精度与读写"
                : "HTTP 框架、请求与模块"
            }}
            <span
              class="vpi-arrow-right"
              aria-hidden="true"></span>
          </a>
          <div
            v-if="course.concepts?.some((concept) => concept.url)"
            class="path-concepts"
            aria-label="独立概念入口">
            <a
              v-for="concept in course.concepts.filter(
                (concept) => concept.url
              )"
              :key="concept.title"
              :href="withBase(concept.url)">
              {{ concept.title }}
            </a>
          </div>
          <ol class="path-stages">
            <li
              v-for="stage in course.stages"
              :key="stage.id">
              <a :href="withBase(stage.url)">
                {{ stage.title }}
                <span>{{ stage.count }} 课</span>
              </a>
            </li>
          </ol>
          <div class="path-outcome">{{ course.outcome }}</div>
          <a
            class="path-start"
            :href="withBase(course.url)">
            查看完整路线
            <span
              class="vpi-arrow-right"
              aria-hidden="true"></span>
          </a>
        </article>
      </div>
    </section>
    <aside class="paths-guide">
      <h2>不知道从哪里开始？</h2>
      <p>
        希望从零把整个系统串起来，可以从全栈开发路线开始，按计算机、Web、前后端、数据、交付、架构和项目推进，并结合专题说明深入事务、锁、队列与
        K8s。只补一门技术时，前端先学 JavaScript、TypeScript，再选择 Vue 或
        React；后端从 Node.js 或 Python 进入 NestJS、Redis、AI 和
        Agent。已有经验的部分可以按阶段跳读。
      </p>
      <a :href="withBase('/view/问题记录.html')">
        按关键词查找所有笔记
        <span
          class="vpi-arrow-right"
          aria-hidden="true"></span>
      </a>
    </aside>
  </main>
</template>

<style scoped>
  .learning-paths {
    width: min(1120px, calc(100% - 64px));
    margin: 0 auto;
    padding: 48px 0 72px;
  }
  .paths-back {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--vp-c-text-2);
    min-height: 32px;
  }
  .paths-heading {
    margin: 26px 0 38px;
  }
  .paths-heading > p {
    font-size: 13px;
    color: var(--vp-c-brand-1);
    margin: 0 0 12px;
  }
  .paths-heading h1 {
    font-size: clamp(30px, 4vw, 42px);
    font-weight: 650;
    line-height: 1.5;
    letter-spacing: -1px;
    margin: 0 0 16px;
  }
  .paths-heading > div {
    font-size: 15px;
    line-height: 1.9;
    max-width: 700px;
    color: var(--vp-c-text-2);
  }
  .paths-diagrams {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    min-height: 44px;
    margin-top: 10px;
    font-size: 14px;
    color: var(--vp-c-brand-1);
  }
  .path-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px;
  }
  .learning-path {
    min-width: 0;
    padding: 26px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 10px;
    background: var(--vp-c-bg);
  }
  .path-meta {
    display: flex;
    justify-content: space-between;
    color: var(--vp-c-text-2);
    font-size: 12px;
  }
  .domain-jumps {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 36px;
  }
  .domain-jumps a {
    display: flex;
    align-items: center;
    gap: 24px;
    min-height: 48px;
    padding: 10px 18px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 6px;
    font-weight: 550;
  }
  .domain-jumps span {
    font-size: 12px;
    color: var(--vp-c-text-2);
    font-weight: 400;
  }
  .domain-section {
    scroll-margin-top: 96px;
    margin-bottom: 44px;
  }
  .domain-heading {
    margin: 0 0 22px;
  }
  .domain-heading h2 {
    font-size: 27px;
    line-height: 1.6;
    font-weight: 600;
    margin: 0 0 8px;
  }
  .domain-heading p {
    font-size: 14px;
    line-height: 1.9;
    color: var(--vp-c-text-2);
    margin: 0 0 10px;
  }
  .domain-heading > div {
    font-size: 12px;
    line-height: 1.9;
    color: var(--vp-c-brand-1);
  }
  .learning-path h3 {
    font-size: 26px;
    font-weight: 600;
    line-height: 1.6;
    margin: 12px 0;
  }
  .learning-path h3 a {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .learning-path h3 span {
    width: 19px;
    height: 19px;
    color: var(--vp-c-brand-1);
  }
  .learning-path > p {
    font-size: 14px;
    line-height: 1.9;
    margin: 0 0 14px;
    color: var(--vp-c-text-2);
  }
  .path-prerequisite {
    font-size: 12px;
    color: var(--vp-c-text-2);
    padding-bottom: 18px;
    border-bottom: 1px solid var(--vp-c-divider);
  }
  .path-foundation {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 42px;
    font-size: 13px;
    line-height: 1.8;
    color: var(--vp-c-brand-1);
    margin-top: 8px;
  }
  .path-concepts {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
    padding-top: 17px;
  }
  .path-resources {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 5px 0 10px;
  }
  .path-resources a {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    max-width: 100%;
    color: var(--vp-c-brand-1);
    font-size: 12px;
    line-height: 1.6;
    text-underline-offset: 3px;
  }
  .resource-kind {
    color: var(--vp-c-text-2);
    font-size: 11px;
  }
  .path-resources a:hover { text-decoration: underline; }
  .path-resources a:focus-visible {
    outline: 2px solid var(--vp-c-brand-1);
    outline-offset: 3px;
    border-radius: 2px;
  }
  .path-concepts a {
    display: inline-flex;
    align-items: center;
    min-height: 30px;
    padding: 3px 8px;
    background: var(--vp-c-bg-soft);
    border-radius: 4px;
    color: var(--vp-c-brand-1);
    font-size: 12px;
  }
  .path-stages {
    padding: 0;
    list-style: none;
    margin: 16px 0 20px;
  }
  .path-stages a {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    font-size: 14px;
    line-height: 1.8;
    padding: 7px 0;
  }
  .path-stages span {
    color: var(--vp-c-text-2);
    font-size: 12px;
    white-space: nowrap;
  }
  .path-outcome {
    font-size: 13px;
    line-height: 1.8;
    color: var(--vp-c-brand-1);
    background: var(--vp-c-brand-soft);
    border-radius: 5px;
    padding: 12px 14px;
  }
  .path-start {
    display: inline-flex;
    gap: 12px;
    align-items: center;
    min-height: 44px;
    margin-top: 12px;
    color: var(--vp-c-brand-1);
    font-size: 13px;
  }
  .paths-guide {
    padding: 38px 0 0;
  }
  .paths-guide h2 {
    font-size: 21px;
    font-weight: 600;
  }
  .paths-guide p {
    font-size: 14px;
    color: var(--vp-c-text-2);
    line-height: 1.9;
    max-width: 760px;
    margin: 14px 0;
  }
  .paths-guide a {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-size: 13px;
    color: var(--vp-c-brand-1);
    min-height: 40px;
  }
  a:hover {
    color: var(--vp-c-brand-1);
  }
  @media (max-width: 639px) {
    .learning-paths {
      width: calc(100% - 40px);
      padding-top: 28px;
    }
    .path-grid {
      grid-template-columns: 1fr;
      gap: 18px;
    }
    .learning-path {
      padding: 22px;
    }
    .paths-heading {
      margin: 20px 0 28px;
    }
    .paths-heading > div {
      font-size: 14px;
    }
  }
</style>
