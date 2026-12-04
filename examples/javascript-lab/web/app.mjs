import { createStore } from '/src/store.mjs';
import { createRouter } from '/src/router.mjs';

const key = 'javascript-lab:notes';
const list = document.querySelector('#notes');
const status = document.querySelector('#status');
const empty = document.querySelector('#empty');
let initial = [];
try {
  const parsed = JSON.parse(localStorage.getItem(key) || '[]');
  if (!Array.isArray(parsed) || parsed.some(item => !item || typeof item.id !== 'string' || typeof item.title !== 'string' || typeof item.done !== 'boolean') || new Set(parsed.map(item => item.id)).size !== parsed.length) throw new TypeError('本地数据格式错误');
  initial = parsed;
} catch { status.textContent = '本地数据无法读取，本次使用空清单。'; }
const store = createStore(initial);
let route = { name: 'all', filter: 'all' };

function render() {
  const notes = store.getState().filter(item => route.filter === 'all' || (route.filter === 'done' && item.done));
  list.replaceChildren();
  for (const note of notes) {
    const item = document.createElement('li');
    const toggle = document.createElement('button');
    toggle.dataset.action = 'toggle'; toggle.dataset.id = note.id;
    toggle.textContent = note.done ? '标为未完成' : '标为完成';
    const title = document.createElement('span'); title.textContent = note.title;
    if (note.done) title.className = 'done';
    const remove = document.createElement('button');
    remove.dataset.action = 'remove'; remove.dataset.id = note.id; remove.textContent = '删除';
    item.append(title, toggle, remove); list.append(item);
  }
  empty.textContent = route.name === 'not-found' ? '没有这个页面，请选择全部或已完成。' : notes.length ? '' : '还没有笔记，添加一个知识点吧。';
}

const unsubscribe = store.subscribe(notes => {
  render();
  try { localStorage.setItem(key, JSON.stringify(notes)); status.textContent = `已保存 ${notes.length} 个知识点`; }
  catch { status.textContent = '已更新界面，但本地保存失败，请检查浏览器存储。'; }
});
const stopRouter = createRouter(window, next => { route = next; render(); });
document.querySelector('#add-form').addEventListener('submit', event => {
  event.preventDefault();
  const input = document.querySelector('#title');
  try { store.dispatch({ type: 'add', id: crypto.randomUUID(), title: input.value }); input.value = ''; input.focus(); }
  catch (error) { status.textContent = error.message; }
});
list.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || !list.contains(button)) return;
  try { store.dispatch({ type: button.dataset.action, id: button.dataset.id }); }
  catch (error) { status.textContent = error.message; }
});
window.addEventListener('pagehide', () => { unsubscribe(); stopRouter(); }, { once: true });
