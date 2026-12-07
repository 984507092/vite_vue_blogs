---
title: keyof
description: 深入理解keyof的推导规则、反例与工程应用。
---

# keyof

<MechanismDiagram id="typescript-key-projection-mapping" title="键、索引访问与映射类型" />

**读图：** 左列由对象类型得到合法键，再以某个键投影对应的值类型；泛型 K extends keyof T 能让两个位置共享同一个键选择。右列的映射类型遍历的是类型层的键集合，逐项生成属性描述，并可修改修饰符或重映射键名。箭头表示检查器计算，不会在运行时创建字段、删除私密数据或遍历接口；真正投影公开对象仍需要可执行代码。

keyof 取得对象类型的合法键联合，它发生在类型空间，不枚举运行对象。对象键可能是字符串、数字或 symbol，带索引签名时结果也可能比具体几个字段更宽。理解它是后续安全属性读取和映射类型的基础。

```ts
type Article = { id: string; title: string; views: number }
type ArticleKey = keyof Article
function read<Key extends ArticleKey>(article: Article, key: Key): Article[Key] {
  return article[key]
}
console.log(read({ id: '1', title: 'keyof', views: 2 }, 'views'))
```

## 为什么 Object.keys 不直接返回 keyof

运行对象可能比静态类型拥有更多字段，例如结构化赋值保留额外属性。Object.keys 还只返回可枚举字符串键，不包含所有 symbol，数字键也会转为字符串。因此不能把所有 Object.keys(obj) 都无条件断言成 `Array<keyof T>`，否则隐藏运行对象与静态视角的差别。

固定源码配置可以从 as const 对象获得键联合；外部 JSON 则应先解析允许字段。使用 keyof 限制更新字段时，仍需在运行入口验证字段，防止 JavaScript 调用者或不可信输入绕过编译器。

## 键和值的关联

key: keyof Article 只说明键合法，返回 Article[keyof Article] 是全部字段值联合；泛型 Key 保留某次调用的具体键，因此 read(article, 'views') 得到 number。关系来自同一个参数在输入和输出重复出现，不是泛型名字本身有魔法。

练习：实现 select，输入一组合法键并返回相应字段对象。验收测试数字键、可选属性和未知输入，解释静态键联合与运行枚举结果为何不同。

## 从对象结构推导合法键

对一个确定对象，键联合是它声明可访问的属性名集合。对联合对象，安全公共键可能比两个分支所有键的并集少，因为一个值只属于其中之一；想分别提取各分支键，需要有意分发。对交叉对象，则同时具备双方结构。不要凭“或”和“且”的直觉把运行对象合并套到键计算。

索引签名表示允许一类键，字符串索引常同时涉及数字，因为运行属性键会规范化；符号键又有独立身份。合法键的通用上界不是只有文本，公开工具应考虑属性键集合。若功能只生成字符串方法名，先筛选字符串键，别让符号在模板处理中消失得莫名其妙。

## 关联键和值的实验

```ts
function read<Value, Key extends keyof Value>(value: Value, key: Key): Value[Key] {
  return value[key]
}
const item = { title: '课程', count: 2, active: true }
const count = read(item, 'count')
const title = read(item, 'title')
console.log(count.toFixed(), title.toUpperCase())
```

每次调用推断具体键，返回精确值；若参数只是整个键联合，结果就是所有可能值联合。类型参数重复连接输入与输出才保留这种依赖，不是给key随便取个名字就有效。

## 运行枚举为什么更宽

对象可被更窄接口引用，真实仍有更多字段；字符串枚举API还不含不可枚举与符号。所以标准库不能为任意对象保证返回刚好静态键。固定自有配置可以局部建立证据，外部对象则先投影白名单；无条件强制键数组会隐藏真实属性。

练习用含额外字段的对象赋给小接口，再枚举并序列化，观察静态视图与运行内容。设计选择字段函数时，合法键是编译期帮助，输出仍需真正构造，权限仍由用例决定。验收解释键集合、索引签名、联合公共键与运行枚举差异。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方类型运算](https://www.typescriptlang.org/docs/handbook/2/types-from-types.html)

[上一课](../02-控制流与泛型/06-泛型默认值.md) · [下一课](../03-类型运算/02-typeof类型查询.md)

