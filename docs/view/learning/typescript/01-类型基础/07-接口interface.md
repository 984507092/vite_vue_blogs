---
title: 接口 interface
description: 独立理解接口 interface的类型关系、运行边界与完整实验。
---

# 接口 interface

interface 给对象形状命名，便于公共契约、类实现和声明扩展。它描述结构，不在运行时生成验证代码。一个函数接收 Repository 接口，就能依赖查询能力而不是具体数据库；测试可以提供具有相同方法的实现。

```ts
interface Article { id: string; title: string }
interface ArticleReader {
  find(id: string): Promise<Article | undefined>
}
async function show(reader: ArticleReader, id: string) {
  const article = await reader.find(id)
  return article?.title ?? '不存在'
}
console.log(await show({ async find() { return undefined } }, '1'))
```

## 扩展与合并

interface extends 复用另一个对象契约，派生成员必须保持兼容。相同名称的接口在合适作用域可能声明合并，这对库扩展有用，也可能造成意外全局污染。模块文件与脚本文件的作用域不同，公共声明应有明确导入导出。

接口的方法签名与函数属性在参数方差检查上存在细节差异。库设计需要理解兼容规则，而不是看到能赋值就认为回调绝对安全。后续方差课使用具体反例说明，当前先优先让输入输出契约清楚。

## 接口不需要覆盖一切

只使用一次的小对象可以直接写类型，联合与条件运算通常用 type 更直接。不要为了“面向接口”建立没有行为意义的几十层空接口；抽象应隔离真实变化，如存储实现和外部客户端。

练习：让同一个展示函数分别使用内存与文件读取实现，不改调用逻辑。验收能够说明接口解决依赖替换和静态契约，不能保证真实数据存在，也不能自动生成路由或数据库表。

## 接口描述能力而不是对象来源

调用方只需要一个读取方法时，接口可以让文件、内存或网络实现参与，而不要求它们继承同一个基类。结构兼容给测试和依赖倒置带来便利，但也意味着类型不会自动创建实例或验证远端结构。实现的方法返回承诺，消费者必须等待，接口本身不能保证底层一定成功。

继承接口会检查冲突，派生属性不能任意改成不兼容类型。同名合并用于扩展公开契约，代价是其他声明也可能改变你的接口。模块文件将作用域隔离，脚本中的全局名字可能意外合并；不要靠一个通用名字让所有文件共享隐形契约。

## 两个实现共享一个用例

```ts
interface Reader { read(id: string): Promise<string | undefined> }
async function heading(reader: Reader, id: string): Promise<string> {
  return (await reader.read(id)) ?? '不存在'
}
const memory: Reader = { async read(id) { return id === '1' ? '内存资料' : undefined } }
const missing: Reader = { async read() { return undefined } }
console.log(await heading(memory, '1'), await heading(missing, '1'))
```

预期同一个函数分别返回资料和缺省文案。它不检查具体类，依赖的是公开能力。若以后增加真实文件实现，错误仍需传播，不能为了满足返回类型把权限故障也转换成不存在。接口契约应说明缺失与故障的区别。

## 用在工程的尺度

只使用一次的小对象不必建立多层接口，稳定公共能力与插件扩展更值得命名。接口方法与函数属性在方差上有历史差异，后续单课会解释，不能从某次赋值通过推断绝对安全。

练习为读取器增加一个受控失败实现，调用者捕获而不改业务结构；再尝试遗漏方法和错误返回类型观察编译。验收说明接口隔离什么变化、运行仍需什么证据，不把它当数据库表或路由生成器。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方手册](https://www.typescriptlang.org/docs/handbook/)

[上一课](../01-类型基础/06-对象类型.md) · [下一课](../01-类型基础/08-类型别名type.md)

