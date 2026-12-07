---
title: CI/CD自动构建：冻结安装、质量门禁与产物交接
description: 用独立工程建立提交到构建产物的自动验证链，区分安装缓存、构建归档和受权限保护的发布。
track: engineering
stage: 04-测试与质量
order: 44.2
date: 2026-12-07
sources:
  - https://docs.github.com/en/actions/use-cases-and-examples/building-and-testing/building-and-testing-nodejs
  - https://docs.github.com/en/actions/concepts/workflows-and-actions/dependency-caching
  - https://docs.github.com/en/actions/concepts/workflows-and-actions/workflow-artifacts
  - https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication
  - https://docs.npmjs.com/cli/v11/commands/npm-ci
  - https://pnpm.io/cli/install
---

# CI/CD自动构建：冻结安装、质量门禁与产物交接

## 从提交到可交接产物

前置是锁文件、退出码、测试与构建。CI在确定提交上自动安装、检查、测试并构建，任何必须步骤失败就阻止后续成功交接。CD进一步将被接受的产物交付或部署到目标环境，需要独立的分支、权限、环境与回滚政策。

构建成功证明当前输入能生成指定输出；它不代表目标服务器已经更新，也不证明浏览器路径全部可用。CI记录应绑定提交SHA、工具环境和产物；CD应消费经批准的同份产物，不能在未知新输入上重新构建后继续引用旧测试结论。

## 建立完整的独立工程

以下练习在博客仓库之外的新`ci-lab`目录进行，不修改本站真实部署工作流或示例依赖。使用Node.js 24；首次安装保存精确版本和`package-lock.json`，随后用[`npm ci`](https://docs.npmjs.com/cli/v11/commands/npm-ci)验证锁与清单一致。

```sh
mkdir ci-lab
cd ci-lab
npm init -y
npm pkg set type=module
npm install --save-dev --save-exact eslint @eslint/js prettier esbuild
npm pkg set "scripts.lint=eslint src --max-warnings 0"
npm pkg set "scripts.format=prettier . --write"
npm pkg set "scripts.format:check=prettier . --check"
npm pkg set "scripts.test=node --test test/sum.test.mjs"
npm pkg set "scripts.build=esbuild src/sum.js --bundle --platform=node --format=esm --outfile=dist/index.mjs"
npm pkg set "scripts.check:artifact=node scripts/check-artifact.mjs"
mkdir src
mkdir test
mkdir scripts
```

分别保存`src/sum.js`、`test/sum.test.mjs`与`scripts/check-artifact.mjs`，对应下列三段。前者是构建输入，测试验证源码行为，产物检查实际导入构建结果并限制字节；不能只断言目录存在。

```js
export const sum = (left, right) => left + right
```

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sum } from '../src/sum.js'
test('sums two values', () => assert.equal(sum(2, 3), 5))
```

```js
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { sum } from '../dist/index.mjs'
assert.equal(sum(2, 3), 5)
assert.ok(statSync(new URL('../dist/index.mjs', import.meta.url)).size < 10_000)
console.log('artifact export and byte budget passed')
```

保存`eslint.config.mjs`以及`.prettierignore`；配置故意只检查纯JS源码，避免把Node工具脚本误当浏览器代码：

```js
import js from '@eslint/js'
export default [{ ...js.configs.recommended, files: ['src/**/*.js'] }]
```

```text
node_modules/
dist/
coverage/
playwright-report/
test-results/
```

先执行`npm run format`统一这些文件，再按后面的CI命令在本地运行。行为测试、静态检查、格式检查与构建是四项独立约束；故意改错一个期望，测试应非零退出，修复后再继续。

## 让GitHub Actions执行同一条链

在独立练习仓库保存`.github/workflows/ci.yml`。Actions主版本写法便于教学，实际组织仓库可按政策固定经过审查的完整提交SHA并维护更新。下列链不访问部署凭证，使用GitHub托管的Linux运行器：

```yaml
name: ci
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: actions/setup-node@v6
        with:
          node-version: '24'
          cache: npm
          cache-dependency-path: package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npm run format:check
      - run: npm test
      - run: npm run build
      - run: npm run check:artifact
      - uses: actions/upload-artifact@v5
        with:
          name: library-${{ github.sha }}
          path: dist/
          if-no-files-found: error
          retention-days: 7
```

这里默认成功条件使任一检查失败时停止成功产物上传。`if-no-files-found: error`又拒绝空交接。测试诊断报告可另设失败时上传步骤，但不能把失败报告与可发布产物混成一个成功状态。工具使用见[Node.js工作流](https://docs.github.com/en/actions/use-cases-and-examples/building-and-testing/building-and-testing-nodejs)。

保存工作流后，再执行一次`npm run format`，让新增YAML也通过项目格式规则，并将格式差异一起提交。随后按CI顺序执行`npm ci`、`npm run lint`、`npm run format:check`、`npm test`、`npm run build`、`npm run check:artifact`。上传到自有练习仓库后才会触发远端执行；本课给出可运行模板，没有声明本站已运行这份Actions。

若选pnpm，应提交`pnpm-lock.yaml`、固定`packageManager`并先安装对应pnpm，再将安装步改为`pnpm install --frozen-lockfile`，缓存改为pnpm并指向该锁。不要在同一练习中交替维护两套锁后宣称结果一致，见[冻结安装](https://pnpm.io/cli/install)。

## 缓存和artifact解决不同问题

`setup-node`的安装缓存根据依赖文件等生成键，目的是复用下载内容；每次仍执行冻结安装，并不缓存可信的`node_modules`快照。缓存命中不说明当前提交通过检查。

artifact是本次运行明确上传的结果，名称含提交SHA有助追踪来源。构建缓存若要复用`dist`，还需要把源码、配置、工具版本及相关环境纳入键，并验证输出；只用锁文件不能表示业务源码未变化。参考[依赖缓存](https://docs.github.com/en/actions/concepts/workflows-and-actions/dependency-caching)与[工作流产物](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflow-artifacts)。

## PR权限与CD交接

来自fork的PR运行不可信代码，应保留只读最小权限，不注入部署密钥，不依赖秘密才能运行基础检查。不要为绕过fork限制改用带高权限的`pull_request_target`后检出PR代码执行。npm安装生命周期也会运行项目代码，托管隔离环境与令牌权限仍然重要。依据见[令牌权限](https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication)。

本例只到构建归档。真实CD应在受信任分支的同SHA成功CI之后，经过环境审批或明确授权，再获得专用最小发布权限；优先使用平台短期身份，并核对产物来源与摘要。PR归档不应直接提升为生产发布输入。部署后还需要资源路径、健康检查、浏览器验收及回滚验证。

接入上一课的真实页面时，可在构建后安装匹配浏览器、执行`test:e2e`并上传失败trace；先确保脚本与`webServer`配置实际存在，CI禁用复用旧服务。不要把本例库产物导入成功写成浏览器端到端通过。

## 练习与验收

故意使行为断言失败，确认build与成功artifact步骤被阻断；再让构建不输出目标文件，确认产物检查失败。恢复后比较锁改变和源码改变各会影响哪些缓存输入。

验收记录提交SHA、冻结安装、各脚本退出码、真实构建文件、产物门禁和未执行的CD范围。远端运行、凭证发布与生产部署分别记录，不能仅凭YAML存在就宣布自动发布完成。

[上一课](./44a-Playwright浏览器测试.md) · [下一阶段](../05-Monorepo/index.md) · [阶段目录](./index.md)
