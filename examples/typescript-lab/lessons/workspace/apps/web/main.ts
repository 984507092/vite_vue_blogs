import { parseArticle } from '@lesson/contracts';
import type { Article } from '@lesson/contracts';

const article: Article = parseArticle({ id: 'web', title: 'Browser contract', ignored: 'not copied' });
if (Object.keys(article).length !== 2) throw new Error('Projection failed');
console.log(article.id, article.title);
