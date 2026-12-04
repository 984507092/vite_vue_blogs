---
title: ES Module 与实时绑定
description: 学习ES Module 与实时绑定的协议、执行机制与项目边界。
---

# ES Module 与实时绑定

## 模块给依赖和作用域命名

ES2015 定义 import/export 的静态模块语法。模块有独立顶层作用域，默认严格模式，依赖在加载与链接阶段建立。导出不等于把变量挂到全局对象，导入也不是复制一份普通对象字段。

以下是两个文件，保存到同一目录后执行 consumer.mjs：

```text
counter.mjs
export let count = 0
export function increment() { count += 1 }

consumer.mjs
import { count, increment } from './counter.mjs'
console.log(count)
increment()
console.log(count)
```

输出零和一。命名导入连接到导出绑定，能观察导出者后续赋值；导入者不能直接给 count 重新赋值。若导出的是对象，导入者可能仍能改对象属性，绑定只读与对象不变不是同一个约束。

## 静态结构与循环

普通静态 import 声明在模块顶层，不能根据 if 条件临时写一个声明。动态 import() 属于后续标准，返回 Promise；不要因为现代工程常用懒加载，就说它与 ES2015 静态模块一起全部引入。

循环依赖可以存在，但顶层立即读取未初始化的词法导出会触发死区。解决应看初始化关系：抽公共契约、减少顶层副作用、显式启动或调整职责。随意延时可能让错误暂时消失，却使启动依赖更难验证。

## 宿主加载规则

浏览器根据 URL、内容类型和跨域规则加载，Node 根据扩展名、type 和包 exports 等规则加载。ES 标准不规定 npm 包寻找全部细节。本课程使用 .mjs 让 Node 明确按 ESM 执行，不把宿主约定混为语言本身。

模块通常按宿主标识缓存，同一模块被不同消费者导入共享一次实例，因此模块顶层可变 Map 是共享状态。需要每次独立仓库时导出工厂，而不是依赖导入自动新建。测试也要防单例状态跨用例污染。

## 默认导出也要区分表达式和绑定

`export default count` 在执行该语句时求值，并把当时结果交给默认导出；`export { count as default }` 则导出已有绑定。二者只差几处拼写，对可重新赋值的原始值却有可观察差异。下面补充两个文件，文件名与已有实验分开，避免混用上面的 `counter.mjs`。

```text
snapshot.mjs
export let count = 0
export default count
export function increment() { count += 1 }

compare.mjs
import snapshot, { count, increment } from './snapshot.mjs'
increment()
console.log(snapshot, count)
```

保存后运行 `node compare.mjs` 得到 `0 1`。默认导出的这个表达式结果为零，命名导入连接到仍在更新的 `count`。将第二行改为 `export { count as default }` 后，输出会变成 `1 1`。项目下载中的 `test/modules.test.mjs` 也会运行同类双文件实验，避免只靠单文件模拟模块行为。

模块处理可粗分为建立依赖图、连接导入导出、执行模块体。链接能发现不存在的导出，而业务初始化错误发生在执行阶段；读懂错误阶段有助于判断应改导出名字、路径还是启动顺序。命名空间对象的属性看起来像普通字段，实际读取仍会反映实时绑定；把某个值解构到普通局部变量则可能只得到当时的值。遇到“导入不更新”时，先找是否在消费端额外做了快照。

静态模块结构有利于工具分析依赖，但不自动保证没有副作用或未使用代码一定被删除。模块顶层执行日志、注册监听或创建连接，都可能影响其他模块；打包器需要结合副作用信息决定保留哪些代码。可测试的库通常导出工厂与显式启动函数，让导入只建立能力，实际资源获取由调用方决定。这样同一个模块能够被测试、命令行和服务复用，也更容易在启动失败时知道该关闭哪些已经创建的资源。

## 练习与验收

执行上面的两文件实验，再导出一个 createCounter 工厂，比较单例与两实例。构造一个受控循环并解释初始化失败，不用无限重试掩盖。验收说明静态依赖、实时绑定、对象可变、模块缓存和加载规则分别属于哪层。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：Generator生成器](./21-Generator生成器.md) · [下一课：Proxy](./23-Proxy.md)

