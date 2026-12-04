---
title: "TypeScript 类型与编译"
description: "掌握对象、联合、接口和泛型，认识类型擦除与运行时校验的差别。"
track: "NestJS"
stage: "01-环境与基础"
order: 2
date: 2026-12-04
sources:
  - https://docs.nestjs.com/first-steps.md
---

# TypeScript 类型与编译

## 本课目标

前置是最小Nest启动。本课掌握读懂服务和DTO所需的TypeScript，不追求一次学完类型体操。类型帮助编辑器和编译器发现错误，但编译后会消失；HTTP传入的JSON不会因为标注接口就自动可信。

interface描述结构，type可以表达联合类型，class既有运行时构造函数又能作类型。Nest需要运行时DTO构造函数，因此不能只用interface替代DTO类。unknown表示尚未检查的值，比any更能迫使你做安全缩小。

## 独立编译实验

在nest-lab根目录建lesson.ts：

```ts
interface Note {
  id: string;
  title: string;
}
type Result<Value> =
  | { ok: true; value: Value }
  | { ok: false; message: string };

function parseNote(input: unknown): Result<Note> {
  if (!input || typeof input !== 'object') return {ok:false,message:'需要对象'};
  if (!('id' in input) || !('title' in input)) return {ok:false,message:'缺少字段'};
  if (typeof input.id !== 'string' || typeof input.title !== 'string') {
    return {ok:false,message:'字段类型错误'};
  }
  return {ok:true,value:{id:input.id,title:input.title}};
}
for(const input of [{id:'1',title:'Nest'}, {id:1,title:'错误'}]) {
  const result=parseNote(input);
  console.log(result.ok ? result.value.title : result.message);
}
```

运行：

```sh
npx tsc lesson.ts --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --outDir .lesson
node .lesson/lesson.js
```

预期Nest和“字段类型错误”。这里tsc来自已锁定本地依赖，不要求全局安装。此文件在src之外，实验命令单独编译，不改变完整项目build范围。

## 类型不能代替校验

`JSON.parse(text) as Note`只是在告诉编译器“相信我”，不会增加if检查；错误输入仍然流入数据库。非空断言!同样不产生运行时检查。DTO课将用class-validator在请求边界验证，而服务内部用严格类型减少重复判断。

泛型`Result<Value>`让成功值保留具体类型，联合中的`ok`作为判别字段；只有`ok`为true时才能访问`value`。不要为了让错误消失到处`as any`，这会把编译期保护关掉。

## 练习与验收

给Note增加tags:string[]，用Array.isArray和逐项typeof验证unknown输入。新增错误数字标签用例应被拒绝。再把title故意赋成数字，运行tsc应报错；修复后再次通过。

若遇到导入扩展名提示，NodeNext下相对TS导入写编译后的.js路径；若找不到模块，先确认npm ci完成和工作目录。验收能明确说出类型检查发生在编译时，网络输入验证发生在运行时。

## 类型系统帮助你发现哪类错误

对象结构类型关注值具有哪些成员，不要求它来自同一个类名。接口可以描述一个仓库能力，让服务只依赖所需方法；联合类型可以表达成功或失败两种互斥结果，迫使调用方先判断再访问。泛型则保留输入输出之间的关系，而不是把所有东西都变成任意类型。理解用途比先记复杂语法更重要。

类型推导能减少重复标注，但边界仍需要明确。函数参数、公开返回值和外部协议最好表达意图；局部变量可让编译器推断。过度断言会告诉编译器停止质疑，却不会修改运行数据。网络、文件和数据库返回仍需要运行时验证或可信驱动契约，不能只写一个接口就宣布输入合法。

未知类型和任意类型的差别在于是否要求你证明。未知值在访问属性前需要检查，任意值会让错误传播到很远；为了让编译通过到处使用任意类型，相当于关闭最有价值的保护。学习项目中的外部输入先当未知，再缩小为确定对象，是可迁移的习惯。

## 编译发生了什么

编译器检查类型后生成JavaScript，类型别名和接口消失，类与函数保留。输出路径、模块格式和解析策略决定运行时怎样加载；它们不是代码风格选项。当前工程使用现代模块解析，相对导入在源码写运行后的扩展名，编译器能关联到对应源文件，运行时再找到产物。

装饰器相关选项会生成额外元数据供容器使用，这是本路线依赖的特殊编译行为。只做类型擦除的执行方式不一定产生同样信息。不能因为一个普通脚本在某工具里能跑，就认为带构造函数注入的框架应用也完全等价。验证应包含真实服务依赖，而不是只有一个打印语句。

严格模式会暴露可能缺失、空值与未初始化字段。DTO里的明确赋值断言表达框架稍后填充，但它不代表网络一定给了值；运行验证仍负责拒绝缺字段。可选属性同样不意味着接受任何空值，创建与更新要各自定义，测试显式空值尤其重要。

## 用类型表达业务状态

将任务状态写成任意字符串，调用方可能拼错仍编译通过；用有限联合可让未处理状态更明显。成功对象含答案，失败对象含错误，限额对象含未完成信息，比一个对象所有字段都可选更容易正确使用。后续Agent终态就是这种思想，即使纯JavaScript实现也应在契约中清楚描述。

不要让类型复杂到读者无法判断运行行为。某些高级映射类型减少重复，却不能替代业务不变量；数据库事务、权限和取消仍是运行机制。先用清晰小结构表达，再在真实重复出现时抽泛型，不为了展示技巧让一个简单标题验证变成难维护的类型迷宫。

## 调试与练习验收

让函数可能返回缺失值，观察调用方如何被要求判断；把成功与失败结果混用，编译器应提示；再把错误JSON强制断言成接口，运行观察它仍是错误数据。三组对照说明静态保护有效范围，不把类型系统夸成安全边界。

最后把一个仓库接口和两个实现放到独立文件，服务只使用接口方法，运行测试验证不同实现行为。验收能解释结构、联合、泛型、类型擦除、模块产物和运行校验的关系，知道编译成功只排除部分错误，不证明数据库或网络功能已工作。

## 继续学习

[上一课](../01-环境与基础/01-环境与第一个Nest应用.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../01-环境与基础/03-类装饰器与元数据.md)

