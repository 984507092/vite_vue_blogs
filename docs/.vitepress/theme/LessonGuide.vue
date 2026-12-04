<script setup>
import { computed } from 'vue'
import { useRoute, withBase } from 'vitepress'
import { data } from '../../common/articles.data.mjs'
import { normalizeArticleId } from '../../common/article-metadata.mjs'

const route = useRoute()
const article = computed(() => data.articles.find(article => article.id === normalizeArticleId(route.path)))
const course = computed(() => data.courses.find(course => course.id === article.value?.track))
const stage = computed(() => course.value?.stages.find(stage => stage.id === article.value?.stageId))
const lessonNumber = computed(() => stage.value?.articles.findIndex(lesson => lesson.id === article.value?.id) + 1)
</script>

<template>
  <div v-if="course && stage" class="lesson-guide" aria-label="当前学习阶段">
    <a :href="withBase('/view/学习路线.html')">学习路线</a>
    <span aria-hidden="true">/</span>
    <a :href="withBase(course.url)">{{ course.title }}</a>
    <span aria-hidden="true">/</span>
    <a class="lesson-stage" :href="withBase(stage.url)">{{ stage.title }}</a>
    <span class="lesson-progress">第 {{ lessonNumber }} / {{ stage.count }} 课</span>
  </div>
</template>

<style scoped>
.lesson-guide { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 24px; padding-bottom: 16px; border-bottom: 1px solid var(--vp-c-divider); color: var(--vp-c-text-2); font-size: 12px; line-height: 1.8; }
.lesson-guide a { color: var(--vp-c-brand-1); text-decoration: none; }
.lesson-guide a:hover { text-decoration: underline; text-underline-offset: 4px; }
.lesson-guide > span[aria-hidden] { color: var(--vp-c-divider); }
.lesson-progress { margin-left: auto; white-space: nowrap; }
@media (max-width: 639px) { .lesson-progress { margin-left: 0; width: 100%; font-size: 11px; } }
</style>
