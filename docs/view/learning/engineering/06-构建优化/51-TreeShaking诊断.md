---
title: Tree Shaking诊断：从导出关系到实际产物
description: 核对未使用导出是否消失，并解释静态可分析、公共入口、动态访问和压缩的不同作用。
track: engineering
stage: 06-构建优化
order: 51
date: 2026-12-04
sources:
  - https://rollupjs.org/configuration-options/#treeshake
  - https://webpack.js.org/guides/tree-shaking/
---

<MechanismDiagram id="engineering-chunk-loading" title="代码分割：模块边到产物映射再到装载" />

**读图：** 左列是静态入口依赖，右列从动态import边走到可延后的报告chunk。构建器归组模块并生成资源引用，浏览器按实际import与预加载策略取文件。manifest可供服务端定位入口，但不是所有运行时都直接请求manifest。箭头表示依赖或装载关系，不保证每个模块独立一文件，也不保证动态chunk一定等点击才请求。

<MechanismDiagram id="engineering-tree-shaking" title="Tree Shaking：使用关系与副作用共同决定保留" />

**读图：** 构建器先解析入口和模块关系，再传播哪些导出与语句影响可观察结果。未使用的纯计算可以成为删除候选，但顶层注册、样式导入等副作用仍可能需要保留。sideEffects 与纯标注是开发者提供的承诺，错误标注可把必须的初始化一起删掉。生成产物后既看未使用标记是否消失，也运行注册与交互验证；字节减少不能证明行为仍正确。

# Tree Shaking诊断：从导出关系到实际产物

## 目标与前置

前置是ESM、前半Tree Shaking概念和包exports。本课关注实际诊断：源码没有调用某函数，为什么最终包还在；产物少了一段代码，为什么功能反而坏了。摇树依靠模块图和静态语义判断不需要的部分，压缩则改写表示和删除可判定无效代码，两者常协作，但不是同一个步骤。

ESM静态导入导出有利于分析，CommonJS、动态属性访问和任意运行时副作用可能限制删除。即便函数本身未调用，模块顶层代码仍可能修改全局、注册事件或加载样式，不能为追求字节少而无条件移除。优化的前提是行为保持，而不是让分析器“看起来勇敢”。

## 用一个明确标记检查

[工作台](/learning/engineering-workspace.zip)的@eng/domain导出unusedLargeMarker常量，值为固定TREE_SHAKING_UNUSED_MARKER_7dbb；宿主只导入createTaskStore与消息验证，未消费该导出。生产构建后，scripts/budget.mjs在真实JS文件中检查标记缺席，同时检查副作用注册标记仍存在。正反两项组合，避免把整个包没打进去误当摇树成功。

```js
export const unusedLargeMarker = 'TREE_SHAKING_UNUSED_MARKER_7dbb'
```

这不是给所有业务函数埋唯一标记的生产方案，而是受控教学观察点。真实项目用构建分析、模块贡献和source map定位，不靠只搜索函数名，因为压缩可能重命名。字符串不存在也只证明此标记被移除，不能推导所有无用代码都已删除。

## 完整可执行产物检查

冻结安装并完成`pnpm build`后，在根运行下面脚本或`node scripts/budget.mjs`。脚本只读当前产物，不从源码推测。

```js
import fs from 'node:fs'
import assert from 'node:assert/strict'
const directory = 'apps/host/dist/assets'
const sources = fs.readdirSync(directory).filter(name => name.endsWith('.js'))
  .map(name => fs.readFileSync(directory + '/' + name, 'utf8'))
assert.equal(sources.some(text => text.includes('TREE_SHAKING_UNUSED_MARKER_7dbb')), false)
assert.equal(sources.some(text => text.includes('domain-register-v1')), true)
console.log('unused export absent and declared registration retained')
```

预期未使用导出消失、声明副作用保留。若先改源码却没重建，检查仍针对旧文件，报告必须绑定构建时间与锁。开发服务器按请求提供模块，不等于生产整包优化，不能在dev网络面板看到某文件就直接说production没有摇树。

## 排错按依赖链推进

先确认消费的是哪个入口，package exports是否指向ESM；再看是否通过namespace对象动态索引导致必须保留多个导出；接着查副作用声明、顶层执行和插件转换；最后比较生产配置与实际模块贡献。不要第一步就把sideEffects:false写到所有包，这可能删除样式与注册。

重新导出的barrel文件也可能引入有副作用模块，不能只看import了一项就保证其他文件完全无影响。构建器对同一模式的分析精度不同，版本和插件都影响结果，课程不承诺任意打包器完全相同。优化前后运行测试与真实页面，确保被删除的不包含必要初始化。

## 取舍与验收

过度细分模块会增加维护成本，动态功能本来按需加载时，也不一定需要把每个函数变成独立文件。优先量测入口字节、解析成本和用户流程，再判断拆分收益。为了减少几百字节引入复杂运行时或更多请求，也可能变差，不能只看单个bundle大小。

练习故意在宿主展示标记常量，重新构建后标记应出现；恢复后再消失。另给一个模块增加确实需要的注册行为，明确应该保留而非误删。验收记录消费入口、两次产物差异、功能回归与未验证范围，能够区分摇树、压缩、代码分割三种机制。

[上一阶段](../05-Monorepo/index.md) · [下一课](./52-sideEffects政策.md) · [阶段目录](./index.md)
