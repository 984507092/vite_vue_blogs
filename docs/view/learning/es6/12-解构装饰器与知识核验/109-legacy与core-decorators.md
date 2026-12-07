---
title: "legacy装饰器与core-decorators：历史接口"
description: "legacy装饰器与core-decorators：历史接口的独立机制、反例与可复现实验。"
track: es6
stage: 12-解构装饰器与知识核验
order: 109
date: 2026-12-07
sources:
  - https://github.com/jayphelps/core-decorators
---

# legacy装饰器与core-decorators：历史接口

<MechanismDiagram id="es6-decorator-value-context" title="装饰器模型：求值、匹配与替换" />

**读图：** 先求装饰器表达式，再由所用提案规则应用到对应元素；value/context明确类别和名字，返回替代值需符合该类别。类替换影响构造身份，方法替换需保留this与返回契约，实例初始化又是独立时点。图只描述机制关系，不表示Node24能直接解析@，也不等于完整降级器。

**范围：历史库与工具链模式，非ES2015标准。** Node实验基线为24，库模型与原生语言能力分别说明。

## 历史代码需要历史上下文
前置是描述符和当前装饰器版本。旧式方法装饰器常接收target、key、descriptor，再返回或修改描述符；TypeScript实验性模式及历史Babel插件曾支持相关写法。core-decorators提供autobind、readonly等库功能，依赖其时代的协议，不是Node全局标准库。

当前value/context设计不能直接复用同一个函数。尤其参数装饰、属性初始化与元数据规则可能不同，不能只把编译target改高就叫迁移。先记录框架要求、编译器模式和库版本，再决定保留或改写，避免同时装两套互相冲突插件。

## 可运行legacy描述符模型
本例不安装历史库，只手动演示其描述符入口。保存 legacy.mjs，执行：
```js
import assert from 'node:assert/strict'
function legacyReadonly(target, key, descriptor) {
  if (!descriptor || typeof descriptor.value !== 'function') throw new TypeError('method descriptor required')
  return { ...descriptor, writable: false }
}
class Service { read() { return 7 } }
const descriptor = Object.getOwnPropertyDescriptor(Service.prototype, 'read')
Object.defineProperty(Service.prototype, 'read', legacyReadonly(Service.prototype, 'read', descriptor))
assert.equal(new Service().read(), 7)
assert.throws(() => { Service.prototype.read = () => 9 }, TypeError)
console.log('legacy target/key/descriptor model only: passed')
```
预期通过。只读方法属性不冻结实例数据，也不自动禁止所有绕过路径；如果configurable仍为true，受控代码还可重新定义。不能把readonly名字当安全不可变系统。

## 不安装也能学什么
可阅读库源码对照其具体实现，观察绑定缓存、描述符和getter如何工作；但运行指令若要用@，必须先准备兼容工具链并真实验证。本项目没有安装core-decorators，不给出未经验证的成功命令，更不把历史例子搬到当前提案context中。

迁移回普通构造器bind或显式包装函数，常比增加一层旧插件更容易维护。若必须保留框架legacy模式，应在隔离项目固定依赖、测试语义和升级策略，不影响其他现代模块。

## 验收

迁移检查应列出每种旧装饰器实际改了什么：autobind是否在实例首次读取时缓存绑定函数，readonly修改的是哪个描述符标志，debounce是否有timer与取消。名字相同的新函数未必有同样生命周期，尤其绑定会影响监听器移除和每实例函数身份。

不要在生产项目同时开启两种装饰器模式试图让旧新库都通过。解析成功可能只是编译器选择了一条语义，元数据与字段初始化却不一致。保留一个最小旧样本与一个新模型，分别运行，再按行为要求迁移，比机械更换import更可审核。
为同一个方法分别画legacy三参数与当前两参数模型，列出元数据和初始化差异；验证只读属性、可配置性及嵌套状态仍可变。准确写出“手动模型通过、历史库未安装”。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：事件发布包装：成功后通知与失败政策](./108-装饰事件发布.md) · [下一课：参考目录与版本核验：覆盖映射和阅读方法](./110-参考目录与版本核验.md)

