<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, withBase } from 'vitepress'
import { data } from '../common/articles.data.mjs'

const route = useRoute()
const query = ref('')
const selectedDomain = ref('all')
const selectedCategory = ref('all')
const selectedStage = ref('all')
const visibleCount = ref(12)
const categories = data.categories
const articles = data.articles
const visibleCategories = computed(() => categories.filter(category => selectedDomain.value === 'all' || category.domain === selectedDomain.value))
let restoringFilters = false

const filteredArticles = computed(() => {
  const keywords = query.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return articles.filter(article => {
    const matchesCategory = selectedCategory.value === 'all' || article.categoryId === selectedCategory.value
    const matchesDomain = selectedDomain.value === 'all' || article.domain === selectedDomain.value
    const matchesStage = selectedStage.value === 'all' || article.stageId === selectedStage.value
    const searchableText = `${article.title} ${article.description} ${article.category} ${article.stage || ''}`.toLocaleLowerCase()
    return matchesDomain && matchesCategory && matchesStage && keywords.every(keyword => searchableText.includes(keyword))
  })
})

const visibleArticles = computed(() => filteredArticles.value.slice(0, visibleCount.value))
const activeCategory = computed(() => categories.find(category => category.id === selectedCategory.value))
const activeDomain = computed(() => data.domains.find(domain => domain.id === selectedDomain.value))
const activeCourse = computed(() => data.courses.find(course => course.id === selectedCategory.value))
const hasFilters = computed(() => Boolean(query.value.trim()) || selectedDomain.value !== 'all' || selectedCategory.value !== 'all' || selectedStage.value !== 'all')

function syncAddress() {
  if (typeof window === 'undefined') return
  const parameters = new URLSearchParams()
  if (selectedDomain.value !== 'all') parameters.set('domain', selectedDomain.value)
  if (selectedCategory.value !== 'all') parameters.set('category', selectedCategory.value)
  if (selectedStage.value !== 'all') parameters.set('stage', selectedStage.value)
  if (query.value.trim()) parameters.set('q', query.value.trim())
  if (visibleCount.value > 12) parameters.set('limit', String(visibleCount.value))
  const hash = parameters.size ? `#${parameters.toString()}` : ''
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${hash}`)
}

async function restoreFilters() {
  if (typeof window === 'undefined') return
  restoringFilters = true
  const parameters = new URLSearchParams(window.location.hash.slice(1))
  const domainId = parameters.get('domain')
  selectedDomain.value = data.domains.some(domain => domain.id === domainId) ? domainId : 'all'
  const categoryId = parameters.get('category')
  selectedCategory.value = categories.some(category => category.id === categoryId) ? categoryId : 'all'
  if (selectedCategory.value !== 'all') selectedDomain.value = categories.find(category => category.id === selectedCategory.value).domain
  const stageId = parameters.get('stage')
  selectedStage.value = data.courses.find(course => course.id === selectedCategory.value)?.stages.some(stage => stage.id === stageId) ? stageId : 'all'
  query.value = parameters.get('q') || ''
  const requestedCount = Number(parameters.get('limit'))
  visibleCount.value = Number.isSafeInteger(requestedCount) && requestedCount > 12
    ? Math.min(Math.ceil(requestedCount / 12) * 12, Math.ceil(articles.length / 12) * 12)
    : 12
  await nextTick()
  restoringFilters = false
}

function resetFilters() {
  query.value = ''
  selectedDomain.value = 'all'
  selectedCategory.value = 'all'
  selectedStage.value = 'all'
}

watch(selectedDomain, () => {
  if (!restoringFilters) {
    selectedCategory.value = 'all'
    selectedStage.value = 'all'
  }
})

watch(selectedCategory, () => {
  if (!restoringFilters) selectedStage.value = 'all'
})

watch([query, selectedDomain, selectedCategory, selectedStage], () => {
  if (restoringFilters) return
  visibleCount.value = 12
  syncAddress()
})

watch(visibleCount, () => {
  if (!restoringFilters) syncAddress()
})

watch(() => route.path, restoreFilters)

onMounted(() => {
  restoreFilters()
  window.addEventListener('hashchange', restoreFilters)
  window.addEventListener('popstate', restoreFilters)
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', restoreFilters)
  window.removeEventListener('popstate', restoreFilters)
})
</script>

<template>
  <main class="article-library">
    <header class="library-heading">
      <a class="back-link" :href="withBase('/')"><span class="vpi-arrow-left" aria-hidden="true" />返回首页</a>
      <h1>知识库</h1>
      <p>把学习中的思考、实践中的经验，整理成随时可以翻阅的笔记。</p>
      <div class="library-summary"><strong>{{ articles.length }}</strong> 篇笔记<span aria-hidden="true">/</span>{{ categories.length }} 个专题</div>
    </header>

    <section class="library-controls" aria-label="筛选文章">
      <form class="library-search" role="search" @submit.prevent>
        <span class="vpi-search" aria-hidden="true" />
        <label class="visually-hidden" for="article-search">搜索笔记标题、摘要或专题</label>
        <input id="article-search" v-model="query" type="search" placeholder="搜索笔记标题、摘要或专题…" autocomplete="off" />
        <button v-if="query" class="clear-search" type="button" aria-label="清除搜索" @click="query = ''">清除</button>
      </form>

      <div class="domain-filters" role="group" aria-label="按前端后端运维筛选">
        <button type="button" :class="{ active: selectedDomain === 'all' }" :aria-pressed="selectedDomain === 'all'" @click="selectedDomain = 'all'">全部方向</button>
        <button v-for="domain in data.domains" :key="domain.id" type="button" :class="{ active: selectedDomain === domain.id }" :aria-pressed="selectedDomain === domain.id" @click="selectedDomain = domain.id">{{ domain.title }}<span>{{ domain.count }}</span></button>
      </div>
      <div class="category-filters" role="group" aria-label="按专题筛选">
        <button type="button" class="category-filter" :class="{ active: selectedCategory === 'all' }" :aria-pressed="selectedCategory === 'all'" @click="selectedCategory = 'all'">
          {{ activeDomain ? '全部' + activeDomain.title : '全部专题' }}<span>{{ activeDomain ? activeDomain.count : articles.length }}</span>
        </button>
        <button v-for="category in visibleCategories" :key="category.id" type="button" class="category-filter" :class="{ active: selectedCategory === category.id }" :aria-pressed="selectedCategory === category.id" @click="selectedCategory = category.id">
          {{ category.title }}<span>{{ category.count }}</span>
        </button>
      </div>
      <div v-if="activeCourse" class="course-filter">
        <label for="stage-filter">学习阶段</label>
        <select id="stage-filter" v-model="selectedStage">
          <option value="all">全部阶段与补充笔记</option>
          <option v-for="stage in activeCourse.stages" :key="stage.id" :value="stage.id">{{ stage.title }}（{{ stage.count }} 课）</option>
        </select>
        <a :href="withBase(activeCourse.url)">查看 {{ activeCourse.title }} 学习路线<span class="vpi-arrow-right" aria-hidden="true"></span></a>
      </div>
    </section>

    <section class="library-results" aria-labelledby="results-heading">
      <div class="results-heading">
        <div>
          <h2 id="results-heading">{{ activeCategory ? activeCategory.title : activeDomain ? activeDomain.title + '笔记' : '全部笔记' }}</h2>
          <p v-if="activeCategory" class="category-description">{{ activeCategory.description }}</p>
        </div>
        <p class="result-count" role="status" aria-live="polite">共 {{ filteredArticles.length }} 篇</p>
      </div>

      <ul v-if="visibleArticles.length" class="article-list">
        <li v-for="article in visibleArticles" :key="article.id">
          <article>
            <a class="article-link" :href="withBase(article.url)">
              <div class="article-content">
                <div class="article-meta">
                  <span class="article-category">{{ article.category }}</span>
                  <span v-if="article.stage">{{ article.stage }}</span>
                  <time v-if="article.date" :datetime="article.date">{{ article.date }}</time>
                  <span v-else class="undated-label">学习笔记</span>
                </div>
                <h3>{{ article.title }}</h3>
                <p>{{ article.description }}</p>
              </div>
              <span class="article-arrow vpi-arrow-right" aria-hidden="true" />
            </a>
          </article>
        </li>
      </ul>

      <div v-else class="empty-state">
        <span class="empty-icon vpi-search" aria-hidden="true" />
        <h3>还没有找到这篇笔记</h3>
        <p>试试更短的关键词，或切换到其他专题。</p>
        <button v-if="hasFilters" class="reset-button" type="button" @click="resetFilters">查看全部笔记</button>
      </div>

      <div v-if="visibleArticles.length" class="results-footer">
        <span>已展示 {{ visibleArticles.length }} / {{ filteredArticles.length }} 篇</span>
        <button v-if="visibleArticles.length < filteredArticles.length" class="load-more" type="button" @click="visibleCount += 12">加载更多笔记<span class="vpi-plus" aria-hidden="true" /></button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.article-library {
  width: min(1120px, calc(100% - 64px));
  margin: 0 auto;
  padding: 48px 0 88px;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 26px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.back-link:hover { color: var(--vp-c-brand-1); }

.library-heading h1 {
  margin: 0 0 14px;
  font-size: clamp(32px, 4vw, 42px);
  font-weight: 650;
  line-height: 1.3;
  letter-spacing: -1px;
}

.library-heading > p {
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 15px;
  line-height: 1.9;
}

.library-summary {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.library-summary strong { color: var(--vp-c-text-1); font-weight: 600; }
.library-summary > span { margin: 0 2px; color: var(--vp-c-divider); }
.library-controls { margin-top: 36px; }
.domain-filters { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; padding-bottom: 14px; border-bottom: 1px solid var(--vp-c-divider); }
.domain-filters button { display: inline-flex; gap: 10px; align-items: center; min-height: 42px; padding: 8px 18px; border-radius: 6px; border: 1px solid transparent; font: inherit; font-size: 14px; cursor: pointer; }
.domain-filters button.active { color: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
.domain-filters button:hover { background: var(--vp-c-bg-soft); }
.domain-filters span { font-size: 12px; color: var(--vp-c-text-2); }
.course-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 18px; font-size: 13px; color: var(--vp-c-text-2); }
.course-filter select { min-height: 40px; max-width: 100%; padding: 8px 12px; border: 1px solid var(--vp-c-divider); border-radius: 6px; color: var(--vp-c-text-1); background: var(--vp-c-bg); font: inherit; }
.course-filter a { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; color: var(--vp-c-brand-1); }

.library-search {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 0 17px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-3);
}

.library-search:focus-within {
  border-color: var(--vp-c-brand-1);
  outline: 3px solid var(--vp-c-brand-soft);
}

.library-search input {
  width: 100%;
  min-width: 0;
  min-height: 50px;
  outline: none;
  background: transparent;
  color: var(--vp-c-text-1);
  font: inherit;
  font-size: 14px;
}

.library-search input::placeholder { color: var(--vp-c-text-3); }
.clear-search { flex-shrink: 0; padding: 7px 0 7px 7px; color: var(--vp-c-text-2); font-size: 12px; }

.category-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 20px;
}

.category-filter {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 6px 12px;
  border: 1px solid transparent;
  border-radius: 7px;
  color: var(--vp-c-text-2);
  font-size: 13px;
  line-height: 22px;
}

.category-filter:hover { background: var(--vp-c-bg-soft); color: var(--vp-c-text-1); }
.category-filter.active { background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.category-filter > span { font-size: 11px; opacity: .7; font-variant-numeric: tabular-nums; }
.library-results { margin-top: 43px; }
.results-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 20px; padding-bottom: 20px; }
.results-heading h2 { margin: 0; font-size: 19px; font-weight: 600; line-height: 1.5; }
.result-count { flex-shrink: 0; margin: 0; color: var(--vp-c-text-3); font-size: 12px; }
.category-description { margin: 7px 0 0; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.8; }
.article-list { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--vp-c-divider); }
.article-list > li { margin: 0; border-bottom: 1px solid var(--vp-c-divider); }

.article-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 24px 8px;
  border-radius: 6px;
}

.article-link:hover { background: var(--vp-c-bg-soft); }
.article-content { min-width: 0; }
.article-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; color: var(--vp-c-text-3); font-size: 11px; line-height: 1.8; }
.article-category { color: var(--vp-c-brand-1); }
.article-meta time { font-variant-numeric: tabular-nums; }
.article-content h3 { margin: 7px 0 6px; overflow-wrap: anywhere; color: var(--vp-c-text-1); font-size: 17px; font-weight: 550; line-height: 1.6; }
.article-link:hover h3 { color: var(--vp-c-brand-1); }
.article-content > p { display: -webkit-box; margin: 0; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.8; overflow-wrap: anywhere; }
.article-arrow { flex-shrink: 0; color: var(--vp-c-text-3); }
.article-link:hover .article-arrow { color: var(--vp-c-brand-1); }
.results-footer { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding-top: 24px; color: var(--vp-c-text-3); font-size: 12px; }
.load-more, .reset-button { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 40px; padding: 8px 16px; border: 1px solid var(--vp-c-divider); border-radius: 8px; color: var(--vp-c-text-1); font-size: 13px; }
.load-more:hover, .reset-button:hover { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.empty-state { padding: 65px 20px; border-top: 1px solid var(--vp-c-divider); text-align: center; }
.empty-icon { width: 28px; height: 28px; margin-bottom: 16px; color: var(--vp-c-text-3); }
.empty-state h3 { margin: 0; font-size: 18px; font-weight: 550; }
.empty-state p { margin: 10px 0 22px; color: var(--vp-c-text-2); font-size: 14px; }
button { cursor: pointer; }
button:focus-visible, a:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 4px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

@media (max-width: 639px) {
  .article-library { width: calc(100% - 40px); padding-top: 28px; padding-bottom: 56px; }
  .back-link { margin-bottom: 20px; }
  .library-heading > p { font-size: 14px; }
  .library-controls { margin-top: 28px; }
  .library-search input { font-size: 16px; }
  .category-filters { gap: 5px; margin-top: 16px; }
  .category-filter { padding-right: 9px; padding-left: 9px; font-size: 12px; }
  .library-results { margin-top: 31px; }
  .article-link { gap: 14px; padding: 20px 2px; }
  .article-content h3 { font-size: 16px; }
  .article-meta { gap: 12px; }
  .results-heading { gap: 12px; }
  .results-footer { flex-wrap: wrap; }
}
</style>
