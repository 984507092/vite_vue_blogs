import { readArticlePages } from '../../common/content-files.mjs';
import {
  articleSources,
  buildArticleCatalog,
  exampleArticleIds,
} from '../../common/article-metadata.mjs';

const { articles, categories, courses, domains } = buildArticleCatalog(readArticlePages(articleSources));
function stageLessonItems(course, stage) {
  if (course.id !== 'fullstack') return stage.articles.map(article => ({ text: article.title, link: article.url }));
  const prefix = `${course.directory}/${stage.id}/`;
  const items = [];
  const nestedGroups = new Map();
  for (const article of stage.articles) {
    const relative = article.id.slice(prefix.length);
    const parts = relative.split('/');
    if (parts.length === 1) {
      items.push({ text: article.title, link: article.url });
      continue;
    }
    const folder = parts[0];
    if (!nestedGroups.has(folder)) {
      const group = {
        text: folder.replace(/^\d+-/, ''), collapsed: true,
        items: [{ text: '本路线学习顺序', link: `/${prefix}${folder}/index.html` }],
      };
      nestedGroups.set(folder, group);
      items.push(group);
    }
    nestedGroups.get(folder).items.push({ text: article.title, link: article.url });
  }
  return items;
}
const categoryGroups = categories.map(category => ({
  text: category.title,
  collapsed: true,
  items: (() => {
    const course = courses.find(course => course.id === category.id);
    const notes = articles.filter(article => article.categoryId === category.id && !article.track).map(article => ({ text: article.title, link: article.url }));
    if (!course) return notes;
    return [
      { text: '从零开始 · 学习路线', link: course.url },
      ...course.stages.map(stage => ({ text: stage.title, collapsed: true, items: [
        { text: '本阶段学习顺序', link: stage.url },
        ...stageLessonItems(course, stage),
      ] })),
      ...(notes.length ? [{ text: '补充笔记', collapsed: true, items: notes }] : []),
    ];
  })()
}));

const examples = [...exampleArticleIds].map(articleId => ({
  text: articleId.includes('markdown') ? 'Markdown 写作示例' : 'VitePress API 示例',
  link: `/${articleId}`
}));

export default {
  '/view/': [
    { text: '知识库', link: '/view/问题记录' },
    { text: '学习路线', link: '/view/学习路线' },
    { text: '原理图谱', link: '/view/原理图谱' },
    ...domains.map(domain => ({
      text: domain.title,
      collapsed: false,
      items: categoryGroups.filter(group => domain.categories.some(category => category.title === group.text)),
    })),
    { text: '站点维护示例', collapsed: true, items: examples }
  ]
};
