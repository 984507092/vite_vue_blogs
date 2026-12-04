---
title: infer 推导
description: 深入理解infer 推导的推导规则、反例与工程应用。
---

# infer 推导

infer 在条件类型的模式中声明一个待推导类型，适合提取数组元素、函数参数、Promise 结果和字符串片段。它不是全局变量，也不在运行时推断 JSON。只有类型已经具有相应结构，模式才有信息可提取。

```ts
type AwaitedValue<Value> = Value extends Promise<infer Inner> ? Inner : Value
type ReturnValue<Value> = Value extends (...arguments_: never[]) => infer Output ? Output : never
type Loaded = AwaitedValue<Promise<{ id: string }>>
const item: Loaded = { id: '1' }
console.log(item)
```

## 多层提取

递归展开 Promise 可以继续应用 AwaitedValue，但需要考虑 thenable 与标准 Awaited 的完整语义，教学类型不应冒充标准库实现。元组头尾可以用 [infer Head, ...infer Tail] 拆解，字符串可用模板匹配前缀后缀；输入不匹配时要定义明确结果。

同一个 infer 名称出现在多个位置时，协变与逆变位置可能产生联合或交叉，理解方差后再使用复杂技巧。先写小例子验证推导，不直接复制难懂类型体操进业务。

## 推导的边界

泛型函数、重载函数与宽泛 any 会影响推导精度。对重载函数取 ReturnType 往往来自最后签名，不能期待自动得到每次实参对应返回。需要精确调用关系时保持函数签名本身，而不是二次提取再重建。

练习：实现 First、Tail、函数参数提取和路径首段提取，覆盖空元组与不匹配输入。验收说明推导来自已有类型结构，不能把未知字符串内容在运行时变成静态字面量。

## 模式里提取而不是凭空生成

先写一个希望匹配的结构，再在结构某位置声明待提取类型。只有输入符合模式，变量才在真分支可用；不匹配走明示后备。数组、函数、元组和字符串各有结构，推导来自已知声明，不观察运行JSON或函数某次实际返回。

一层承诺提取不会自动递归，也不完全等同标准等待工具；标准工具还考虑嵌套与类似承诺对象等语义。教学简化版应说明范围，不把短表达式宣传为标准库完整替代。复杂问题先取一层、写断言，再决定是否递归。

## 头尾与函数参数的推导

```ts
type Head<Values extends readonly unknown[]> =
  Values extends readonly [infer First, ...unknown[]] ? First : undefined
type Tail<Values extends readonly unknown[]> =
  Values extends readonly [unknown, ...infer Rest] ? Rest : []
type ArgumentsOf<Value> = Value extends (...args: infer Args) => unknown ? Args : never
type Handler = (id: string, revision: number) => boolean
const head: Head<readonly ['a', 2]> = 'a'
const tail: Tail<readonly ['a', 2]> = [2]
const args: ArgumentsOf<Handler> = ['1', 3]
console.log(head, tail, args)
```

匹配元组第一个位置得到文本字面量，剩余位置形成尾元组；函数模式从参数列表提取有顺序的元组。空元组不匹配非空模式，所以返回明确基例。普通数组不保证第一项存在，也未必匹配固定非空元组，不能把两种情况混用。

## 同名推导与方差

同一个推导变量出现在多个输出位置，候选可能合并成联合；出现在多个输入位置，安全要求可能形成交叉。这个机制用于高级工具，但不要只记技巧，不理解方向就复制。方差下一课解释消费者和生产者，类型推导仍要用具体正反例固定。

重载函数提取常依据最后可见调用签名，不能期待工具自动模拟所有实参重载选择。保留原函数直接调用往往比提取后重建更精确。泛型函数本身也可能丢某次关联，复杂提取需测试真实调用表达式。

## 字符串模式与宽输入

模板模式可提取分隔前后，但宽字符串没有固定内容，递归缺基例可能复杂度过高。固定源码路径可推导参数名，用户输入路径仍需解析编码；静态提取不在浏览器运行。别把一个类型工具当正则验证器。

练习实现空元组头尾、非函数参数提取和不含分隔符字符串三组后备，先手算再编译。验收说明匹配结构、变量作用域、多个候选和基例，不把infer当另一个会理解任意数据的智能推断器。

## 推导变量只在模式成功后有意义

提取函数参数时，模式先要求输入可调用，随后得到参数元组；非函数走空集合或你定义的其他后备。变量名字不携带额外语义，换名不会改变计算；重要的是它出现的结构位置。把推导结果用在假分支或模式外并不合法，因为没有证据它存在。

同一个变量有多份候选时，不同方向合并不同。多个生产位置希望得到可容纳各结果的联合，多个消费位置则可能要求同时满足的交叉；混合后很容易出现不可能类型。先用两个简单对象或函数验证，避免不理解就复制联合转交叉技巧。

## 递归提取需要明确范围

拆嵌套承诺可以逐层回到自身，拆元组需要空基例，拆字符串需要不匹配与宽输入政策。只有源码固定结构才有足够静态信息，外部任意文本无法在运行之后让早已编译的泛型重新求值。运行schema提供具体值验证，静态infer提供已有类型关系，两者互补。

标准工具考虑的边界可能比教学短类型多，尤其类似承诺对象、空值与重载。生产优先标准工具，只有业务特定关系再自定义，并写边界测试。验收能解释模式、候选、作用域和终止，不用漂亮返回类型掩盖未验证数据。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方类型运算](https://www.typescriptlang.org/docs/handbook/2/types-from-types.html)

[上一课](../03-类型运算/06-分布式条件类型.md) · [下一课](../03-类型运算/08-工具类型.md)

