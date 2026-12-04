<script setup>
import { withBase } from 'vitepress'

defineProps({
  id: { type: String, required: true },
  title: { type: String, required: true },
})
</script>

<template>
  <figure class="mechanism-diagram">
    <figcaption>{{ title }}</figcaption>
    <div class="mechanism-scroll" tabindex="0" role="region" :aria-label="`${title}，可横向滚动`">
      <img :src="withBase(`/principles/${id}.svg`)" :alt="title" width="960" loading="lazy" decoding="async">
    </div>
    <a :href="withBase(`/principles/${id}.svg`)" target="_blank" rel="noopener">打开完整原理图<span class="diagram-hint">窄屏可在图内横向滚动</span></a>
  </figure>
</template>

<style scoped>
.mechanism-diagram { margin: 28px 0; padding: 16px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg-soft); }
.mechanism-diagram figcaption { margin-bottom: 12px; font-size: 14px; font-weight: 600; }
.mechanism-scroll { overflow-x: auto; overscroll-behavior-inline: contain; border-radius: 6px; background: #f8fbf8; }
.mechanism-scroll img { display: block; width: 100%; min-width: 720px; max-width: none; height: auto; }
.mechanism-scroll:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 3px; }
.mechanism-diagram > a { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: center; min-height: 36px; padding-top: 8px; font-size: 12px; }
.diagram-hint { color: var(--vp-c-text-2); }
@media (max-width: 639px) { .mechanism-diagram { padding: 12px; } }
</style>
