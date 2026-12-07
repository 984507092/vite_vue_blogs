---
title: Nest 装饰器执行与反射：定义、启动与请求
description: 通过编译产物与真实metadata区分装饰器定义阶段、容器扫描和处理器调用，理解运行时保留的信息。
track: nest
stage: 09-HTTP框架与模块基础
order: 63
date: 2026-12-04
sources:
  - https://docs.nestjs.com/custom-decorators
  - https://www.typescriptlang.org/tsconfig/emitDecoratorMetadata.html
  - https://github.com/rbuckton/reflect-metadata
---

# Nest 装饰器执行与反射：定义、启动与请求

<MechanismDiagram id="nest-metadata-lifecycle" title="Nest 装饰器：定义时登记、启动时扫描、请求时消费" />

**读图：** 类定义时求值装饰器表达式并登记有限元数据，Nest 启动后扫描路由和注入描述，构建容器及处理链；真实请求到来才调用参数提取、Guard 和业务方法。右列强调纯类型擦除，运行时需要的 token 或 DTO 必须有实际值。箭头表示三个不同时间的依赖，不把装饰器工厂画成每次请求执行，也不声称 reflect-metadata 能恢复完整 TypeScript 类型系统。

## 三个时间必须区分

前置是类、函数、模块导入和TypeScript编译。目标是说明装饰器为什么能描述路由与依赖，以及为什么它不是每次请求都会重新执行的业务函数。第一阶段是模块求值与类定义，装饰器表达式和应用登记元数据；第二阶段是Nest启动时扫描这些数据、解析容器并建立路由；第三阶段才是真实请求触发参数处理与业务方法。

如果把三阶段混在一起，就会误以为写一个@Get已经发送请求，或认为某个装饰器工厂每次请求都读取当前用户。事实上类定义时还没有这次请求。把数据库连接、外网调用或当前请求读取放在定义阶段，会造成启动副作用和难以隔离的测试，通常应交给明确的提供者或请求处理链。

## 本路线采用哪一种装饰器语义

实验固定TypeScript5.9.3，开启experimentalDecorators与emitDecoratorMetadata，并加载reflect-metadata。它采用Nest当前这套旧装饰器与元数据流程，不把新的标准装饰器语义直接混入。只改编译器或打包器而不核对是否生成需要的元数据，可能出现语法能转译、依赖却在运行时缺失的问题。

emitDecoratorMetadata能为某些带装饰器声明写出运行时类型描述，例如构造参数的类身份。它不是完整类型系统的序列化。接口、泛型参数、复杂联合和任意业务约束不会完整保留，TypeScript类型被擦除的原则仍成立。想按接口注入需要显式token，想校验最大长度需要真正验证规则，不能期待反射替你猜出所有信息。

## 从实际类读取元数据

包内NotesController的构造函数依赖NotesService和ClockService，方法context附加lab:route-label。definitionEvents仅记录工厂在类定义时的调用。下面完整脚本不用监听服务，就能看到这些定义阶段的数据，说明它们早于任何HTTP请求。

```js
import assert from 'node:assert/strict'
import 'reflect-metadata'
import { NotesController, definitionEvents } from '../dist/src/nest-app.js'
const types = Reflect.getMetadata('design:paramtypes', NotesController)
assert.deepEqual(types.map(type => type.name), ['NotesService', 'ClockService'])
assert.deepEqual(definitionEvents, ['factory:notes.read'])
assert.equal(Reflect.getMetadata('lab:route-label', NotesController.prototype.context), 'notes.read')
console.log('class-definition metadata exists before any request')
```

下载 [实验包](/learning/http-frameworks-lab.zip)，执行 `npm ci`、`npm run build`、`node lessons/lesson-12.mjs`。预期依赖类名与工厂记录匹配，方法标签为notes.read。接着打开dist/src/nest-app.js，定位装饰器辅助代码和design:paramtypes，比较源码类型标注已消失而部分元数据被额外写出的事实。

## 反射数据由谁消费

元数据是数据，不会自己执行权限策略。Nest读取Controller与路由元数据建立入口；容器读取注入描述解析对象；本包LabelGuard用Reflector读取标签并记录请求上下文。若没有消费者，给方法附加label只会保存一项数据，原方法的返回值不会自动改变。第十八课将用真实Guard把定义与请求连接起来。

反射读取的目标也要准确。方法级元数据通常在处理函数上，类级在类上；把类传给只对方法写入的键，可能得到undefined。继承、覆盖与默认值要显式设计，不要任意回退为“允许”。调试先打印受控目标和键，避免把整个请求或秘密信息暴露在日志。

## 身份、模块与循环依赖

容器依赖的是运行时token身份。两个文件里分别创建同名Symbol不是同一个token，两个副本导入的类也可能不是同一个对象。名字看起来相同不能证明注册关系正确。公共token应从统一无副作用文件导出；循环导入可能使某类在元数据生成时尚未初始化，错误看似DI问题，根源却在模块执行顺序。

需要运行时身份的类不能只用import type后期待反射仍能得到构造函数。反过来，纯类型最好保持类型导入，避免不必要的模块副作用。选择依据是运行时是否需要这个值，而不是为了消除一个编译警告到处更换导入方式。检查实际产物往往比反复添加可选链更有效。

练习将一个接口作为依赖契约，设计显式Symbol token并说明注册与注入必须引用同一值；再记录一个“有元数据但没有消费者”的方法，其调用为何仍保持原行为。验收包含编译选项、实际元数据、三个时间阶段和缺失类型信息的边界，不宣称反射能恢复完整泛型。参考：[元数据编译选项](https://www.typescriptlang.org/tsconfig/emitDecoratorMetadata.html)。

[上一课](./11-请求生命周期与正文响应.md) · [下一课](./13-Controller控制器.md) · [阶段目录](./index.md)
