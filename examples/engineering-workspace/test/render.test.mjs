import { expect, it } from 'vitest'
import { renderPage, serializeInitial } from '../apps/render/src/server.js'
it('SSR creates request-specific escaped HTML and safe initial data', async () => {
  const first = await renderPage({ title: '<script>bad</script>', count: 0, source: 'first' }, '/render/client.js')
  const second = await renderPage({ title: 'second', count: 4, source: 'other' }, '/render/client.js')
  expect(first).toContain('&lt;script&gt;bad&lt;/script&gt;')
  expect(first).toContain('计数 0')
  expect(second).toContain('计数 4')
  expect(second).not.toContain('first')
  expect(serializeInitial({ value: '</script><script>bad</script>' })).not.toContain('</script>')
  expect(JSON.parse(serializeInitial({ value: '<' }))).toEqual({ value: '<' })
})
