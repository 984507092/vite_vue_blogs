import { createPageApp } from './app.js'
const initial = JSON.parse(document.querySelector('#initial').textContent)
createPageApp(initial).mount('#app')
