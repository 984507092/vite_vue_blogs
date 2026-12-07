---
title: Loader机制：模块内容怎样进入编译链
description: 用真实文本Loader验证规则匹配、选项、返回模块源码与缓存依赖。
track: engineering
stage: 01-模块与编译原理
order: 6
date: 2026-12-04
sources:
  - https://webpack.js.org/api/loaders/
  - https://webpack.js.org/concepts/loaders/
---

<MechanismDiagram id="engineering-webpack-lifecycle" title="Webpack：资源转换与编译生命周期" />

**读图：** 左列描述一次构建从配置到输出，compiler创建本轮compilation，模块图构建后进入资源生成与写盘。右列给出两类扩展入口：Loader针对匹配资源转换内容，Plugin在钩子阶段观察或改变本轮结果。箭头是职责连接，不表示所有模块严格串行；完成时必须检查诊断并关闭资源，不能只看旧输出存在。

# Loader机制：模块内容怎样进入编译链

## Loader解决哪个问题

前置是模块图、AST与Source Map。Webpack加载模块资源后，需要把不是最终JavaScript模块的内容转换成编译器可以继续处理的结果，Loader就在这个阶段发挥作用。它通常针对一个资源做转换，能读取配置、声明依赖和返回代码；Plugin则接入更广的构建生命周期。两者不是同一种扩展接口的不同叫法。

例如导入文本，希望得到一个字符串模块；导入TS，希望擦除类型并生成JS；导入CSS，可能先转成模块，再由其他环节注入或抽取。Loader并不等于文件扩展名处理器：规则还可以依据目录、资源查询和其他条件匹配，同一扩展名的不同资源可走不同链。

## 项目里的完整文本Loader

下载 [实验室](/learning/build-tool-lab.zip)，`plugins/banner-loader.cjs` 是真实实现：

```js
module.exports = function bannerLoader(source) {
  const options = this.getOptions();
  if (typeof options.name !== 'string' || !options.name) throw new TypeError('name is required');
  this.cacheable(true);
  const value = source.replaceAll('BUILD_NAME', options.name);
  return 'export default ' + JSON.stringify(value) + ';';
};
```

源码先取得规则传入的name，校验后替换受控占位符，最后用JSON.stringify正确编码成字符串字面量。不能直接拼接原文到引号中，否则文件中的引号、换行和反斜杠会破坏生成语法。此例只把文本变成字符串，不需要对任意JavaScript做字符串替换。

执行 `npm run build:webpack`，再运行 `node -e "import('./dist/webpack/loader.mjs').then(m=>console.log(m.message))"`，预期 `Hello, engineering!`。同一Loader也由Rspack兼容接口运行，具体兼容范围以锁定版本和实际构建为证，不推导所有Webpack生态插件都能无差别替换。

## 规则与执行顺序

配置在 `scripts/build.mjs` 中：匹配txt规则，use数组指定绝对Loader路径与选项。多个普通Loader通常从右到左执行，所以先把Sass变CSS，再处理CSS模块时，数组顺序必须对应输入输出类型。pitch阶段另有顺序和短路机制，不能把“全部Loader永远只从右到左”当成完整描述。

Loader要返回后续链可接受的结果，最后进入JavaScript解析时应是有效模块代码；若处理链需要AST或映射，要按接口传递。同步结果可以return，异步处理则通过this.async取得回调并恰好完成一次。把async函数直接当作随意回调并重复return，可能造成结果完成协议混乱。

## 缓存正确性来自输入声明

`this.cacheable(true)` 表示满足缓存前提时可缓存，不会自动发现Loader偷偷读取的所有文件。若转换读取外部词典或配置，应通过addDependency声明，使监控和缓存能够随其变化失效。还应避免输出依赖当前时间或全局可变状态却没有相应输入，重构建才可能可重复。

Loader不是安全沙箱。读取路径、访问网络和执行自定义代码的能力与进程权限有关，应把构建依赖视为可执行工具。对输入大小与选项做明确约束，不从远程文本动态eval插件。缓存可能掩盖缺失依赖，所以调试要分别验证首次构建与修改附属文件后的增量构建。

## 失败排查与验收

出现“意外字符”先检查Loader是否真的匹配资源、最后输出是否是合法JS。出现this为空，检查是否误用箭头函数丢失Loader上下文；出现旧结果，检查外部输入是否登记。我们的Loader用普通函数、固定选项与受控文本，默认测试会验证真实产物而非只调用函数返回类型。

练习给占位符加入引号与中文，证明生成模块仍能正确导入；将name设为空，确认构建明确失败。再增加外部配置文件，声明依赖并验证修改触发更新。验收提交规则、输入、Loader源码、实际输出和缓存前提，解释模块转换与全局编译钩子的边界。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：SourceMap：转换产物如何定位源码](./05-SourceMap源码映射.md) · [下一课：Plugin机制：构建生命周期与产物扩展](./07-Plugin机制.md)
