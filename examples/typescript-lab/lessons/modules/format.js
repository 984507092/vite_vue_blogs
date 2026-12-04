export function formatTitle(title, options = {}) {
  return title.trim().slice(0, options.maximum ?? 20);
}
