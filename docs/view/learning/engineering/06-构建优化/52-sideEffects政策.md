---
title: sideEffects政策：保留必要初始化
description: 用真实注册模块验证包级副作用声明，区分文件能否移除与函数调用是否纯。
track: engineering
stage: 06-构建优化
order: 52
date: 2026-12-04
sources:
  - https://webpack.js.org/guides/tree-shaking/#mark-the-file-as-side-effect-free
  - https://rollupjs.org/configuration-options/#treeshake-modulesideeffects
---

<MechanismDiagram id="engineering-tree-shaking" title="Tree Shaking：使用关系与副作用共同决定保留" />

**读图：** 构建器先解析入口和模块关系，再传播哪些导出与语句影响可观察结果。未使用的纯计算可以成为删除候选，但顶层注册、样式导入等副作用仍可能需要保留。sideEffects 与纯标注是开发者提供的承诺，错误标注可把必须的初始化一起删掉。生成产物后既看未使用标记是否消失，也运行注册与交互验证；字节减少不能证明行为仍正确。

# sideEffects政策：保留必要初始化

## 什么叫模块有副作用

前置是模块求值与摇树。目标是判断一个文件是否能在未消费导出时被删除，并避免错误声明破坏运行。模块顶层修改全局、注册polyfill、安装监听器或导入必要CSS，都可能具有副作用；只有纯函数导出且定义本身不改变外部可观察状态的模块，才更适合被安全裁剪。

package.json sideEffects是对构建工具的声明，不是JavaScript语法，也不会在运行时阻止副作用。false通常表达此包文件可按无副作用处理，数组可以列必须保留的文件。不同构建器和插件如何消费它要核对，不能把某工具选项复制到另一个工具后默认语义完全一致。

## 与纯函数注释不同

文件级是否有可观察初始化，与某次函数调用是否纯，是两个粒度。一个模块可以导出纯函数却在顶层注册样式；一个无顶层副作用的函数也可能在被调用后写数据库。标记纯调用只影响构建器对那次表达式的判断，不是业务权限声明。把注释或sideEffects当成自动证明会导致危险误删。

工作台contracts只有协议解析，声明false；domain有一个register.js顶层写教学标记，因此数组精确列出它。宿主使用裸import引入该注册，没有读取导出值。若误把整个包声明false，某些构建路径可能删除这项初始化，功能测试或产物断言应发现。

```json
{
  "name": "@eng/domain",
  "sideEffects": ["./src/register.js"]
}
```

```js
import '@eng/domain/register'
```

完整注册内容是globalThis上的固定标记，仅用来观察，不把全局变量作为生产配置中心。真实CSS或polyfill也应有清楚入口和加载顺序，不能靠某个深层工具文件偶然import才正常工作。

## 完整检查与预期

下载[工作台](/learning/engineering-workspace.zip)，冻结安装后`pnpm build`，执行下面根脚本。它核对声明与产物同时存在，便于从错误配置追到实际输出。

```js
import fs from 'node:fs'
import assert from 'node:assert/strict'
const manifest = JSON.parse(fs.readFileSync('packages/domain/package.json', 'utf8'))
assert.ok(manifest.sideEffects.includes('./src/register.js'))
const files = fs.readdirSync('apps/host/dist/assets').filter(name => name.endsWith('.js'))
const output = files.map(name => fs.readFileSync('apps/host/dist/assets/' + name, 'utf8')).join('\n')
assert.ok(output.includes('domain-register-v1'))
console.log('declared registration exists in production output')
```

预期断言通过。若声明仍在但产物缺失，先确认宿主是否实际导入、exports指向哪里、插件是否改变模块图，而不是直接断言构建器坏了。反过来产物保留只说明这条路径，不能证明整个包所有声明都准确。

## 常见误判

第三方库没有正确声明时，项目侧可能需要配置例外，但必须基于实际功能回归和来源文档。为了减包大小一刀切moduleSideEffects:false，会把本来需要的初始化一起删除。对CSS尤其要保留导入与提取规则，样式不属于“没返回值所以没用”的代码。

顶层注册也有代价。导入模块就执行外部操作会让SSR、测试与构建工具意外运行它。可用显式initialize函数替代时，依赖关系通常更清楚；但API设计变化需要消费方配合，不能只为优化删除已有契约。副作用声明与真正结构调整应分别审查。

## 练习与验收

在隔离副本错误声明false，观察产物与页面，记录当前构建器是否确实删除；恢复后验证必要行为。再给CSS或一个明确初始化模块设计白名单，解释为什么不是所有文件都列为有副作用。验收提交声明、消费入口、产物结果与行为验证，能区分文件级与调用级纯度，不把优化标记当运行时安全保证。

[上一课](./51-TreeShaking诊断.md) · [下一课](./52b-代码分割原理.md) · [阶段目录](./index.md)
