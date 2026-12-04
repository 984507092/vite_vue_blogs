---
title: null 与 undefined
description: 学习null 与 undefined的静态规则、真实运行边界和可重复实验。
---

# null 与 undefined

null 和 undefined 都可表达缺失，但语义应由业务规定。undefined 常表示属性不存在或函数没有显式返回；null 常用于明确的空值。strictNullChecks 让它们不能随意当作普通字符串使用，减少未检查的属性访问。

```ts
type Profile = { nickname?: string | null }
function display(profile: Profile): string {
  return profile.nickname?.trim() || '匿名'
}
function update(input: { nickname?: string | null }) {
  if (!('nickname' in input)) return '保持原值'
  if (input.nickname === null) return '清空昵称'
  return '设置为：' + input.nickname
}
console.log(display({}), update({ nickname: null }))
```

## 省略、空值和空串

PATCH 接口中省略字段可以表示不修改，null 表示清空，空字符串可能是非法或有效输入。JSON.stringify 会忽略对象中的 undefined，但保留 null，这会影响前后端协议。不要以为静态联合写了 undefined，网络就一定能表达它。

?? 仅在 null 或 undefined 时回退，|| 会把零、空字符串和 false 也当作回退条件。分页零值、开关 false 和空内容应按业务选择，不能机械替换。可选链减少访问错误，但可能让缺失关键数据悄悄变成 undefined，需要验证的边界仍应抛错或返回明确结果。

## 非空断言的代价

感叹号只告诉检查器“相信这里不为空”，不会加入运行时保护。DOM 查询、数组第一项和异步状态都可能不满足假设。优先显式判断，只有外部机制已经保证且有测试支持时才考虑局部断言。

练习：实现昵称 PATCH 解析，覆盖省略、null、空串、合法字符串和数字。验收清楚说明 wire 格式和内部类型的差别，并证明合法 false 或零没有被错误默认值替换。

## 缺失语义会穿过序列化

对象里不存在字段、字段值为缺失、字段值为空值，在语言和传输里不完全相同。JSON通常忽略对象中的缺失值，数组里的表现又不同；空值会保留。因此更新协议不能只靠内部联合类型，必须决定线上到底允许什么表示。省略保持、空值清除是常见选择，但标题可能不允许清空，按字段定义。

可选属性读取仍包含缺失，存在性检查和真假检查不是同一证据。启用精确可选后，省略与显式赋缺失更严格，但运行JS调用仍可绕过，解析器保留拒绝。不要把可选链用作所有错误处理，必需资料缺失时应明确失败，而非继续把未定义值传遍界面。

## 默认值的反例

```ts
function describe(value: number | null | undefined): string {
  return '空值回退=' + (value ?? 10) + ', 真值回退=' + (value || 10)
}
console.log(describe(0), describe(null))
const payload = { omitted: undefined, cleared: null, text: '' }
console.log(JSON.stringify(payload))
```

零在两种回退下不同，序列化保留空值与空串、忽略缺失字段。这个小实验直接说明开关假、计数零和空正文为何不能机械采用真值默认。根据业务选择，再测试，不靠语法看起来简短决定。

## 非空证据与异步

元素查询、数组查找和仓库读取都可能失败，非空断言不会添加判断。一次检查后数据被修改或异步任务改变状态，原证据可能失效；将需要的稳定值放局部，或在使用时重新检查。不要用断言让编译器安静，却把失败延迟成用户看不懂的成员访问异常。

练习为昵称更新设计五种输入并核对传输字符串，包含省略、空值、空串、文本与数字。验收能说明缺失来自哪里、默认何时应用、哪些情况应报错，而不是把所有空值都当相同。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方手册](https://www.typescriptlang.org/docs/handbook/)

[上一课](../01-类型基础/13-any与unknown.md) · [下一课](../01-类型基础/15-类型推断.md)

