export function createStore(initial = []) {
  let state = initial.map(item => ({ ...item }));
  const listeners = new Set();
  const snapshot = () => Object.freeze(state.map(item => Object.freeze({ ...item })));
  return {
    getState: snapshot,
    dispatch(action) {
      if (!action || typeof action.type !== 'string') throw new TypeError('action必须有type');
      if (action.type === 'add') {
        const title = typeof action.title === 'string' ? action.title.trim() : '';
        if (!title || title.length > 120 || typeof action.id !== 'string' || !action.id || state.some(item => item.id === action.id)) {
          throw new TypeError('无效或重复笔记');
        }
        state = [...state, { id: action.id, title, done: false }];
      } else if (action.type === 'toggle') {
        if (!state.some(item => item.id === action.id)) throw new RangeError('笔记不存在');
        state = state.map(item => item.id === action.id ? { ...item, done: !item.done } : item);
      } else if (action.type === 'remove') {
        state = state.filter(item => item.id !== action.id);
      } else throw new TypeError('未知action');
      const value = snapshot();
      [...listeners].forEach(callback => callback(value));
      return value;
    },
    subscribe(callback) {
      if (typeof callback !== 'function') throw new TypeError('订阅器必须是函数');
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
  };
}
