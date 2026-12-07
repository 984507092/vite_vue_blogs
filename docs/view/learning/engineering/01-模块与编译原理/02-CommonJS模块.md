---
title: CommonJS模块：执行与导出对象
description: 通过真实require实验理解同步加载、缓存、exports别名与ESM互操作边界。
track: engineering
stage: 01-模块与编译原理
order: 2
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/modules.html
  - https://nodejs.org/docs/latest-v24.x/api/esm.html
---

# CommonJS模块：执行与导出对象

<MechanismDiagram id="javascript-module-cycle-initialization" title="模块循环：连接成功不等于值已初始化" />

**读图：** 两列比较相同循环关系中的不同机制。ESM 先建立模块与导出绑定关系，再按依赖求值；在初始化完成前读取词法绑定可能触发暂时性死区。CommonJS 在首次 require 时执行模块，循环返回时可能取得尚未填完的导出对象；后续重赋 module.exports 也不会神奇替换别人已保存的旧引用。错误发生在读取或使用的时点，打包成功不能证明循环初始化安全。

## 先理解执行模型

前置是 ESM 独立作用域与对象引用。CommonJS 是 Node 长期支持的模块体系，典型入口是 `require` 与 `module.exports`。理解它不是为了把所有新项目改回旧形式，而是为了读取构建配置、Loader、历史依赖和互操作错误。实验请在 [构建工具实验室](/learning/build-tool-lab.zip) 根目录使用 `.cjs` 文件，避免包的 `type: module` 把 `.js` 当成 ESM。

Node 为模块提供封装作用域，`require` 查找目标后同步执行并取得导出，随后通常按解析后的文件身份缓存。再次 require 同一路径不会重新运行整个模块体。这个“同步”描述调用接口，不表示任何第三方模块内部永远不启动异步工作，也不表示浏览器天然认识 require。构建器需要把这套语义适配到目标环境。

## 导出是一个值，不是ESM实时绑定表

初始时 `exports` 指向 `module.exports` 对象，所以 `exports.answer = 42` 会增加导出属性。给 `exports` 重新赋一个新对象，却只改变局部变量引用，不会替换真正返回的 `module.exports`；应显式写 `module.exports = ...`。这是别名与绑定问题，不是工具缓存坏了。

下面保存为 `commonjs-demo.cjs`，执行 `node commonjs-demo.cjs`：

```js
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'module-course-'));
try {
  const filename = path.join(directory, 'state.cjs');
  fs.writeFileSync(filename, 'let count = 0; exports.read = () => count; exports.next = () => ++count; exports = { wrong: true };');
  const first = require(filename);
  const second = require(filename);
  console.log(first === second, first.next(), second.read(), first.wrong);
} finally { fs.rmSync(directory, { recursive: true, force: true }); }
```

预期 `true 1 1 undefined`。缓存让两个读取者拿到同一导出对象，闭包状态共享；最后给 exports 赋值没有把 wrong 暴露出去。临时目录由实验创建并清理，不会改项目业务文件。不要在生产请求里反复删除 require.cache 作为热更新方案，依赖关系和旧引用也需要同步处理。

## 解构取得的值可能成为快照

`const { count } = require(...)` 是普通对象解构，它在当时读取属性，之后局部原始值不会自动追踪源属性变化。若导出的是访问器或方法，可继续通过对象读取当前状态；若模块后续整体替换导出对象，已经持有旧对象的消费者也不会自动切换。对照 ESM 实时绑定时要明确是在讨论模块语义还是一次普通属性读取。

CommonJS 还能根据运行时条件调用 require，因此静态工具可能难以穷举动态路径。过度动态的加载需要明确上下文或允许列表，否则构建器无法知道该包含哪些资源。目录扫描和请求缓存属于宿主机制，不是一个正则替换 `require` 字符串就能完整复制。

## 循环与互操作的失败边界

循环 require 可能拿到尚未填充完成的导出对象，因此读取结果为 undefined；它与 ESM 未初始化词法绑定抛错并不完全相同。Node24 的 ESM/CJS互操作还有同步 ESM、顶层 await 和命名导出识别等版本规则，不能用“require永远不能加载ESM”或“所有CJS命名导出必定可静态导入”概括。跨边界时优先查看包 exports 与作者公开入口。

运行 `module is not defined` 通常先看当前文件是否按 ESM 执行；运行 `ERR_REQUIRE_ASYNC_MODULE` 要检查被 require 的模块图是否含顶层 await。工具配置可用明确 `.cjs` 保留CommonJS语义，业务源码可用ESM，二者不需要为了格式统一而盲目互改。部署时验证真实宿主，不能只在打包器替你模拟的环境里观察。

## 练习与验收

分别用 `exports.name`、重赋 exports、重赋 module.exports，记录消费者拿到什么。再比较缓存同一对象、解构原始值快照和方法读取闭包状态。验收必须能解释哪次文件执行、哪个对象共享，以及为什么替换模块模式会改变行为。编译与打包课程以这些明确语义为基础，后续再讨论兼容转换。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：ESM模块：静态结构与实时绑定](./01-ESM模块.md) · [下一课：模块依赖图：入口、边与失效传播](./03-模块依赖图.md)
