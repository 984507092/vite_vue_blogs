const parentOrigin = 'http://127.0.0.1:3570'
function send(type, text) { parent.postMessage({ channel: 'engineering-lab', version: 1, type, text }, parentOrigin) }
window.addEventListener('message', event => {
  if (event.origin !== parentOrigin || event.source !== parent) return
  const value = event.data
  if (!value || Object.keys(value).sort().join(',') !== 'channel,text,type,version'
    || value.channel !== 'engineering-lab' || value.version !== 1 || value.type !== 'set-title'
    || typeof value.text !== 'string' || value.text.length > 200) return
  document.querySelector('#title').textContent = value.text
  send('status', value.text)
})
send('ready', 'iframe 已就绪')
