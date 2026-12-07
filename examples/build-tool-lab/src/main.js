import { result, label } from './library.js';
import './style.css';
const show = value => { document.querySelector('#result').textContent = label + ': ' + value; };
show(result);
document.querySelector('#lazy').addEventListener('click', async () => {
  const module = await import('./lazy.js');
  document.querySelector('#lazy-result').textContent = module.message;
});
if (import.meta.hot) {
  import.meta.hot.accept('./library.js', module => { if (module) show(module.result); });
  import.meta.hot.dispose(() => { document.querySelector('#result').textContent = ''; });
}
