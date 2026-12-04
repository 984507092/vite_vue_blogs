import { createContentLoader } from 'vitepress';
import { buildArticleCatalog } from './article-metadata.mjs';

export default createContentLoader('view/**/*.md', {
  includeSrc: true,
  transform: buildArticleCatalog
});
