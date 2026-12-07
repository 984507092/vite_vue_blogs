---
title: "生成器异步与模块加载"
description: "实现同步与异步推进，再把语言模块语义连接到浏览器和Node宿主。"
track: es6
stage: 10-生成器异步与模块加载
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/
---

# 生成器异步与模块加载

实现同步与异步推进，再把语言模块语义连接到浏览器和Node宿主。 本阶段13个独立知识点，保留机制、完整代码、反例与验收；语言标准、宿主能力与应用模式分别标注，不把现代Node能执行的所有功能统称为ES2015。

## 学习顺序

- [yield*：委派产出与结束值](./71-yield委派.md)
- [Generator的throw与return：恢复和清理](./72-Generator-throw与return.md)
- [Thunk：延迟调用与回调完成协议](./73-Thunk与回调适配.md)
- [Generator异步执行器：采用、恢复和错误注入](./74-Generator异步执行器.md)
- [异步迭代器：Promise结果与按需推进](./75-异步迭代器协议.md)
- [for-await-of：顺序等待与提前关闭](./76-for-await-of与关闭.md)
- [AsyncGenerator：排队请求与双向值](./77-AsyncGenerator状态机.md)
- [浏览器模块：URL、链接与执行](./78-浏览器模块加载.md)
- [Node双模块：type、扩展名与互操作](./79-Node双模块加载.md)
- [模块循环：链接成功与初始化失败](./80-循环依赖与初始化.md)
- [动态import：命名空间、失败和缓存](./81-动态import与缓存.md)
- [import.meta：模块自身的宿主信息](./82-import-meta与资源定位.md)
- [顶层await：模块图的异步初始化](./83-顶层await与初始化屏障.md)

## 怎么运行

普通JS块分别保存为.mjs，用Node24执行，不要把不同课同名绑定粘在同一文件。项目代码下载 [es6-lab.zip](/learning/es6-lab.zip)，无需安装依赖，默认npm test单worker运行真实实现与模块夹具。浏览器HTML与未完成提案示意会明确标范围，不用Node通过冒充浏览器或原生@支持。

先预测值、错误和清理顺序，再运行修改一个条件。验收报告区分API语义、业务约束、工具支持与版本证据。函数式和装饰器模型均有明确限制，不复制为不受控执行环境或生产安全边界。

[总路线](../index.md) · [上一阶段](../09-对象函数与类进阶/index.md) · [下一阶段](../11-规格提案与编程实践/index.md)

