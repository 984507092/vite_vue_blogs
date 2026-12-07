---
title: "this：调用方式决定接收者"
description: "按调用表达式分析 this，比较普通、箭头、绑定和构造调用的接收者。"
track: javascript
stage: 02-作用域与对象
order: 17
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind
---

# this：调用方式决定接收者

<MechanismDiagram id="javascript-this-call-site" title="this 由调用形式决定" />

**读图：** 图中分支由调用者采用的表达式决定，不能只看函数定义处。普通方法调用把点号前的对象作为接收者；提取后独立调用会失去这层关系，严格模式下通常得到 undefined。call/apply 明确传入接收者，bind 保存普通调用的接收者；箭头函数沿外层捕获 this，无法再用这些方法改绑。new 的构造语义另行处理，构造返回对象还可替代新实例。

对象方法直接调用正常，交给按钮回调却读不到属性，原因通常是接收者变化。前置是函数、对象与词法作用域。本课的目标是看见一处调用表达式，就能指出 this 从哪里来，以及提取方法、改成箭头或创建实例后，结果为什么变化。

## this 与词法变量解决不同的问题

普通变量按函数定义位置形成的作用域链查找；普通函数的 this 则与本次调用有关。方法里直接读取 title 和读取 this.title 可以得到不同结果。函数作为对象属性保存，只说明对象存了一个函数值，不会让该函数永久记住对象。

在 notebook.read() 中，属性引用保留 notebook，调用使用它作为接收者。执行 const read = notebook.read 后再 read()，调用表达式已经没有 notebook。不要从函数最初写在哪里反推 this，也不要只记“谁调用就是谁”，因为箭头、显式绑定和构造调用有各自规则。

严格模式下，普通函数直接调用的 this 是 undefined。ESM 默认严格，所以本路线用 .mjs 减少旧式脚本的歧义。非严格普通函数还可能把 null 或 undefined 替换为全局对象，并装箱基本值；这类历史行为不应成为应用依赖。顶层 this 也随脚本、模块和宿主变化，不能把 Node 控制台结果推广到所有浏览器环境。

## 实验一：改变调用方式

保存为 this-rules.mjs，运行 node this-rules.mjs。此处用可选链观察缺失接收者；业务若要求实例存在，应主动报告错误。

```js
const notebook = {
  title: 'JavaScript',
  read() { return this?.title ?? '无接收者'; },
  makeReader() { return () => this.title; },
};
const detached = notebook.read;
const fixed = detached.bind(notebook);
const arrow = notebook.makeReader();
console.log(notebook.read());
console.log(detached());
console.log(detached.call({ title: 'TypeScript' }));
console.log(fixed.call({ title: '不会替换' }));
console.log(arrow.call({ title: '也不会替换' }));
notebook.title = '新标题';
console.log(arrow());
```

依次输出 JavaScript、无接收者、TypeScript、JavaScript、JavaScript、新标题。call 为普通函数指定本次接收者；bind 创建保存接收者的新函数，后来的 call 不能替换它。箭头没有自己的 this，从 makeReader 执行时的外层环境取得。它保存的是对象关联，不是 title 字符串快照，所以修改属性后会读到新标题。

括号本身不一定丢接收者，例如 (notebook.read)() 仍是属性调用。赋值、解构或作为普通参数传递后通常只剩函数值。可选链也要看完整语法，notebook.read?.() 会保留接收者。分析实际调用表达式，比按外观背口诀可靠。

## 箭头函数为何不能包办所有方法

对象字面量中直接写 read: () => this.title，箭头取得的是定义对象时外层的 this，不会因为位于对象内部就绑定这个对象。在模块顶层，它往往是 undefined。箭头适合在已有正确实例接收者的方法里，创建需要沿用接收者的回调。

类的原型方法与普通方法一样，不自动绑定实例。实例字段箭头通常在每个实例初始化时创建，方便回调使用，但每个实例有不同函数身份。原型方法共享、初始化时 bind 和实例箭头都有用途；先看接口与生命周期，再量测内存，不能只按语法长短选择。

有些数组 API 支持 thisArg，有些异步 API 没有。浏览器普通事件监听函数的 this 由宿主定义，箭头则沿用词法环境；需要元素时使用 event.currentTarget 通常更明确。它与 target 不同，后者可能是被点击的子节点，事件传播课会展开。

## 构造调用有独立规则

new 创建新对象、连接原型，并使普通构造函数中的 this 指向新对象。构造器显式返回对象可替换它，返回基本值通常不能替换。箭头不能被 new 调用，类构造器则必须使用 new。

保存为 construct-this.mjs，运行 node construct-this.mjs：

```js
function Note(prefix, title) {
  this.title = prefix + title;
}
const fixedReceiver = { title: '旧值' };
const BoundNote = Note.bind(fixedReceiver, '课程：');
const note = new BoundNote('原型');
console.log(note.title);
console.log(fixedReceiver.title);
console.log(note instanceof Note);
```

输出课程：原型、旧值、true。new 调用绑定函数时，绑定的普通接收者不会取代新实例，但预先绑定的参数仍参与调用。这也是“绑定永远最高优先级”无法解释所有情况的原因。日常不必混合这些技巧，理解它能帮助判断手写 bind 的边界。

访问器也涉及接收者：继承来的 getter 中，this 通常是实际访问对象，不是定义 getter 的原型。代理转发时 Reflect.get 的 receiver 会影响这一点。到 Reflect 课再实验，当前先建立“定义位置与接收者分开”的认识。

## 修复回调还要管理函数身份

传递 instance.handle 前，确认注册方如何调用。如果需要实例，初始化时绑定一次并保存，注销时使用同一个函数。每次 bind 都创建新函数；addEventListener 使用一次，removeEventListener 再临时 bind 一次，身份不同就无法删除监听。箭头包装也需要保存身份。

纯数据转换适合显式参数，减少隐含状态；天然依赖实例字段的行为使用方法与 this 很自然。可选链只负责安全访问，不修复接收者。把本该存在的实例静默转换成默认值，可能让故障隐藏更久。

排查时记录最终调用语法、运行模式和回调注册方式，再区分普通、绑定、箭头或构造函数。不要修改全局变量兜底，也不要为逃避规则把所有方法一律改成箭头。权限同样不由 this 可信与否决定，业务仍需验证可信身份。

## 继承中的接收者

继承来的方法读取 this 时，接收者仍是本次调用的实例，不会自动变成原型。子类用 super.read() 调父类方法，也让父类实现处理当前子类实例；super 的方法查找依据与普通变量不同，却没有新建一个父类对象作为 this。排查继承问题时，应分别写出“从哪里找到方法”和“用哪个对象调用”，不要将查找起点与接收者混成一件事。

这也解释了为什么把原型方法提取成变量会丢接收者：共享的是函数实现，实例状态仍由本次调用提供。若库允许消费者传方法回调，接口文档应说明调用规则，或改为接收明确的数据参数。

## 练习与验收

给 Note 增加普通 read 方法，分别用实例、脱离变量、call 和 bind 调用，先预测再运行。再为一个监听注册接口增加 dispose，证明注销后计数不再增长。验收需要解释六个输出，说明箭头为什么读到新标题，指出 new BoundNote 为什么没有修改 fixedReceiver，并证明监听注销使用同一函数身份。

官方核验日 2026-12-04。[this](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this) · [bind](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind) · [阶段](./index) · [路线](../index)。

[上一课：闭包：保留绑定、共享状态和释放](./16-闭包与生命周期.md) · [下一课：call、apply与bind：显式接收者和部分应用](./18-call-apply-bind.md)

