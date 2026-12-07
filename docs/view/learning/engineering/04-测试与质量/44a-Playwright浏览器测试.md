---
title: Playwright浏览器测试：定位器、等待与隔离上下文
description: 用完整微型页面和本机服务器运行真实浏览器测试，理解自动等待、上下文隔离与失败证据。
track: engineering
stage: 04-测试与质量
order: 44.1
date: 2026-12-07
sources:
  - https://playwright.dev/docs/locators
  - https://playwright.dev/docs/actionability
  - https://playwright.dev/docs/browser-contexts
  - https://playwright.dev/docs/test-webserver
  - https://playwright.dev/docs/ci
---

# Playwright浏览器测试：定位器、等待与隔离上下文

## 从页面可观察行为出发

前置是HTML表单、异步任务与测试断言。Vitest中的Node或jsdom环境适合局部逻辑，Playwright启动真实浏览器，通过页面执行脚本、处理事件和观察DOM。两者检查不同边界，不能从单测通过直接推导页面加载与点击已通过。

定位器按条件重新查找元素，动作会检查可见、稳定、可交互等条件；自动重试断言会等待目标状态出现。它们不是“自动等任意业务完成”：保存请求成功应观察明确结果或响应，不能只等待按钮存在。参考[定位器](https://playwright.dev/docs/locators)与[自动等待](https://playwright.dev/docs/actionability)。

## 建立独立微型应用

下面在博客仓库之外创建新目录。现有工程化示例没有配置Playwright，本课提供完整练习，不把手工浏览器记录说成已有自动化套件。使用Node.js 24，浏览器安装需要网络或完整缓存。

```sh
mkdir playwright-lab
cd playwright-lab
npm init -y
npm pkg set type=module
npm install --save-dev --save-exact @playwright/test
npm pkg set "scripts.start=node server.mjs"
npm pkg set "scripts.test:e2e=playwright test"
npm exec playwright -- install chromium
mkdir e2e
```

保留生成的锁文件；后续用`npm ci`恢复相同工具，再安装它所要求的浏览器。只安装npm包并不保证浏览器二进制存在，操作系统依赖缺失时应按[CI说明](https://playwright.dev/docs/ci)安装，而不是跳过测试。

保存`index.html`：

```html
<!doctype html>
<html lang="zh-CN">
  <meta charset="utf-8">
  <title>任务练习</title>
  <form>
    <label>任务<input name="task"></label>
    <button type="submit">添加</button>
  </form>
  <p role="status"></p>
  <ul aria-label="任务列表"></ul>
  <script type="module">
    const form = document.querySelector('form')
    const input = form.elements.namedItem('task')
    const status = document.querySelector('[role="status"]')
    form.addEventListener('submit', event => {
      event.preventDefault()
      const text = input.value.trim()
      if (!text) { status.textContent = '请输入任务'; return }
      const item = document.createElement('li')
      item.textContent = text
      document.querySelector('ul').append(item)
      input.value = ''
      status.textContent = '已添加'
    })
  </script>
</html>
```

保存`server.mjs`，只提供明确的两个路径，不开放任意文件读取：

```js
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const html = readFileSync(new URL('./index.html', import.meta.url))
createServer((request, response) => {
  if (request.url === '/healthz') {
    response.writeHead(200, { 'content-type': 'text/plain' }).end('ready')
  } else if (request.url === '/') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html)
  } else {
    response.writeHead(404).end()
  }
}).listen(3580, '127.0.0.1')
```

## 让测试拥有启动与运行环境

保存根`playwright.config.mjs`：

```js
import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './e2e', workers: 1, timeout: 15_000, globalTimeout: 60_000,
  forbidOnly: Boolean(process.env.CI), retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:3580', browserName: 'chromium',
    trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'npm run start', url: 'http://127.0.0.1:3580/healthz',
    reuseExistingServer: !process.env.CI, timeout: 15_000 },
})
```

`webServer`等待就绪后才运行测试；在CI中`reuseExistingServer`必须为false，端口已有其他进程应失败，避免验证旧应用。本地允许复用时也应确认是同一份源码；关闭旧服务再跑可减少误判。服务生命周期与baseURL关系见[Web server](https://playwright.dev/docs/test-webserver)。

## 两个用例验证成功、失败和隔离

保存`e2e/tasks.spec.mjs`：

```js
import { test, expect } from '@playwright/test'
test('新增任务显示在列表中', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('textbox', { name: '任务', exact: true }).fill('学构建')
  await page.getByRole('button', { name: '添加', exact: true }).click()
  await expect(page.getByRole('listitem')).toHaveText(['学构建'])
  await expect(page.getByRole('status')).toHaveText('已添加')
})
test('新用例不继承上一用例任务，空输入被拒绝', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('listitem')).toHaveCount(0)
  await page.getByRole('button', { name: '添加', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('请输入任务')
  await expect(page.getByRole('listitem')).toHaveCount(0)
})
```

执行`npm run test:e2e`，预期发现两个用例并通过。`page`夹具默认来自每项测试独立的浏览器上下文，Cookie、本地存储等不会因复用浏览器进程而自动共用；本例服务也没有全局任务存储。真实服务端数据库仍需独立测试数据清理，参考[上下文隔离](https://playwright.dev/docs/browser-contexts)。

## 失败定位、练习与验收

把第一项期望改成错误文本，应超时失败；查看`test-results`中的截图与trace，再恢复并重新运行。用`npm exec playwright -- show-report`打开HTML报告。不要加固定sleep掩盖竞态，也不要用`force: true`跳过无法点击的真正原因。

定位到多个按钮时应改进角色、名称或所属区域，不能无条件取第一个元素。页面请求失败先查server、端口与响应，浏览器缺失先安装匹配版本。重试后的通过应记录首次失败，不能把重试当作修复。

练习增加“输入空白仍被拒绝”的反例；再让第一项故意失败，确认CI返回非零。验收提交锁文件、页面、服务、配置、发现用例数和成功/失败报告。本例只验证Chromium中的两条任务流程，不代表多浏览器、生产网络或微前端已验收。

[上一课](./44-集成契约与验证层次.md) · [下一课](./44b-CICD自动构建.md) · [阶段目录](./index.md)
