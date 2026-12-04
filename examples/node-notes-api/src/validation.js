import { HttpError } from './errors.js';

const invalid = message => { throw new HttpError(400, 'INVALID_INPUT', message); };

export function validateNote(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('请求体必须是对象');
  const keys = Object.keys(input);
  if (keys.some(key => !['title', 'content', 'tags'].includes(key))) invalid('存在未知字段');
  if (partial && keys.length === 0) invalid('至少修改一个字段');
  if (!partial && !Object.hasOwn(input, 'title')) invalid('缺少 title');
  const result = {};
  if (Object.hasOwn(input, 'title')) {
    if (typeof input.title !== 'string' || input.title.trim().length < 1 || input.title.trim().length > 100) invalid('title 必须是 1 到 100 字符');
    result.title = input.title.trim();
  }
  if (Object.hasOwn(input, 'content')) {
    if (typeof input.content !== 'string' || input.content.length > 10000) invalid('content 最长 10000 字符');
    result.content = input.content;
  } else if (!partial) result.content = '';
  if (Object.hasOwn(input, 'tags')) {
    if (!Array.isArray(input.tags) || input.tags.length > 10 || input.tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 30)) invalid('tags 最多 10 个非空短字符串');
    result.tags = [...new Set(input.tags.map(tag => tag.trim()))];
  } else if (!partial) result.tags = [];
  return result;
}

export function parseListQuery(searchParams) {
  for (const key of searchParams.keys()) {
    if (!['q', 'tag', 'page', 'limit'].includes(key) || searchParams.getAll(key).length > 1) invalid('查询参数未知或重复');
  }
  const integer = (name, fallback, maximum) => {
    const value = searchParams.get(name) ?? String(fallback);
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > maximum) invalid(`${name} 必须是 1 到 ${maximum} 的整数`);
    return Number(value);
  };
  const q = (searchParams.get('q') ?? '').trim();
  const tag = (searchParams.get('tag') ?? '').trim();
  if (q.length > 100 || tag.length > 30) invalid('查询文本过长');
  return { page: integer('page', 1, 1000000), limit: integer('limit', 20, 100), q, tag };
}
