export function parseArticle(input) {
  if (!input || typeof input !== 'object' || typeof input.id !== 'string' || typeof input.title !== 'string') throw new TypeError('Invalid article');
  return { id: input.id, title: input.title };
}
