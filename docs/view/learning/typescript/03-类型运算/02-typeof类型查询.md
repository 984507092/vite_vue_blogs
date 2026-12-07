---
title: typeof 类型查询
description: 深入理解typeof 类型查询的推导规则、反例与工程应用。
---

# typeof 类型查询

<MechanismDiagram id="typescript-key-projection-mapping" title="键、索引访问与映射类型" />

**读图：** 左列由对象类型得到合法键，再以某个键投影对应的值类型；泛型 K extends keyof T 能让两个位置共享同一个键选择。右列的映射类型遍历的是类型层的键集合，逐项生成属性描述，并可修改修饰符或重映射键名。箭头表示检查器计算，不会在运行时创建字段、删除私密数据或遍历接口；真正投影公开对象仍需要可执行代码。

JavaScript 的 typeof 运算符在运行时返回字符串，TypeScript 类型位置的 typeof 查询一个变量或属性的静态类型。相同拼写作用于不同空间，不能把运行时的 typeof 返回值当成完整类型信息。

```ts
const settings = { retries: 3, mode: 'safe' as const }
type Settings = typeof settings
function start(config: Settings) {
  console.log(config.mode, config.retries)
}
start({ retries: 2, mode: 'safe' })
console.log(typeof settings)
```

## 从值建立单一来源

固定路由、状态标签和配置经常先定义运行对象，再用 typeof 与 keyof 推导类型，避免重复维护两份列表。要保留具体值联合时通常需要字面量信息，不然 mode 可能已放宽为 string。推导是否准确取决于原变量的类型，typeof 不会恢复被提前擦掉的信息。

typeof 查询不能任意执行函数表达式。想取得函数返回类型，用 `ReturnType<typeof fn>`；想取得构造实例，用 `InstanceType<typeof Constructor>`。这些工具取的是声明关系，不会真的调用函数，也不观察某次运行返回值。

## 不要过度耦合实现

公开 API 若直接 typeof 某个巨大内部对象，内部增加字段可能意外改变对外契约。可以使用明确接口或 satisfies 稳定边界。推导适合减少重复，抽象边界则要根据版本兼容性决定。

练习：从固定事件字典推导事件名和值类型，比较加 as const 前后结果。验收说明值空间、类型空间和运行输出三者，并解释为什么 typeof 未知 JSON 不能替代解析。

## 类型空间不会执行表达式

在类型位置引用变量描述，检查器利用已有静态信息，不真的求值。运行位置的同名运算得到类别文字，不能包含对象每个字段。先区分两个空间，就不会试图把任意函数调用塞进类型查询；返回关系用工具提取，真实执行仍由函数调用完成。

值可在运行导出，类型可在编译使用，两者同名也可能分别存在。类尤其同时提供构造值和实例类型，获取构造类型与实例类型要看位置。模块只导入类型后不能在运行读取它，后续模块课会检查输出。

## 单一来源的配置实验

```ts
const limits = { small: 10, large: 100 } as const
type Size = keyof typeof limits
type Limit = typeof limits[Size]
function maximum(size: Size): Limit { return limits[size] }
console.log(maximum('large'), typeof limits)
function makeUser() { return { id: '1', name: 'A' } }
type User = ReturnType<typeof makeUser>
const user: User = makeUser()
console.log(user.name)
```

前半从运行字典推导键和值，后半从函数声明提取返回。它们避免手写两套列表，但不会让函数未来某次运行返回额外内容自动改变编译结果。已放宽为数字字典的信息也不会被查询恢复成十和一百。

## 公开边界何时不直接推导

内部对象加一个调试字段，若公开类型直接查询它，消费者可能无意多出依赖。固定公共契约加显式映射能稳定版本；内部有限配置则适合推导减少重复。选择依据是变化边界，不是所有地方都追求少写接口。

练习比较宽注解、满足约束和常量断言后得到的键值，写出信息在哪一步被保留或丢失。再把运行类别文字打印，与类型查询不能打印的事实对照。验收能解释静态关系来源，不把它当反射任意未知数据的运行工具。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [官方类型运算](https://www.typescriptlang.org/docs/handbook/2/types-from-types.html)

[上一课](../03-类型运算/01-keyof.md) · [下一课](../03-类型运算/03-索引访问类型.md)

