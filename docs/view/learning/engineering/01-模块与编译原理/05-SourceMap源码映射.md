---
title: SourceMap：转换产物如何定位源码
description: 区分生成位置、原始位置和映射链，验证真实构建的源码引用。
track: engineering
stage: 01-模块与编译原理
order: 5
date: 2026-12-04
sources:
  - https://tc39.es/ecma426/
  - https://webpack.js.org/configuration/devtool/
  - https://esbuild.github.io/api/#sourcemap
---

# SourceMap：转换产物如何定位源码

<MechanismDiagram id="engineering-sourcemap-composition" title="SourceMap：多次转换要保留映射链" />

**读图：** 左列表示源码经过编译与压缩产生最终输出，每一步改变行列位置。右列保存每一步生成位置到上一份输入位置的映射，工具需要组合映射才能把线上堆栈定位回原始源码。只生成最后一步映射可能仅回到中间代码；缺失 sourcesContent、路径或部署版本不一致也会让定位失败。SourceMap不会改变正在执行的代码，也不能替代真实断点和调用栈证据。

## 为什么压缩后还要找原文件

前置是AST与生成代码。构建可能删除空白、重命名局部变量、合并模块并转换语法，浏览器执行的是产物位置，开发者却希望看到原始源码的行列。Source Map记录二者的对应关系，供调试器和错误平台映射。它不改变代码执行，也不是把压缩代码“反编译”回原项目的算法。

下载 [实验室](/learning/build-tool-lab.zip)，执行 `npm run build:esbuild` 会生成library产物与独立map。源码映射文件通常包含版本、sources、names、mappings和可选sourcesContent。映射是位置关系，不保证每个生成字符都能找到唯一原始字符；合并、删除和生成的辅助代码都可能使某些位置没有一一对应。

## 查看真实映射输入

在实验项目根目录保存 `map.mjs`，先构建再执行 `node map.mjs`：

```js
import fs from 'node:fs/promises';
const text = await fs.readFile('dist/esbuild/library.mjs', 'utf8');
const map = JSON.parse(await fs.readFile('dist/esbuild/library.mjs.map', 'utf8'));
console.log(map.version, map.sources.length, map.mappings.length > 0);
console.log(map.sources.some(source => source.endsWith('math.js')));
console.log(text.includes('sourceMappingURL='));
```

预期版本三、来源非空、映射非空，并能看到math来源。生成文件中的sourceMappingURL告诉支持的工具如何寻找映射。单纯map文件存在不等于服务端实际可访问，也不等于错误平台上传了匹配版本；产物哈希、路径、部署前缀和发布标识必须对应。

## 多次转换需要映射链

假设TS先经编译器生成JS，再经打包器压缩。第二次映射若只指向中间JS，最终堆栈仍无法直接回到TS。后一个阶段需要接受前一阶段的映射并组合，形成最终到原始源码的关系。Loader、Babel插件与CSS处理器如果丢弃映射，下游通常无法凭空补回精确位置。

因此转换接口不应只有字符串：需要时同时返回code与map，保留来源文件名并传递输入映射。插件注入横幅、删除行或拼接文件也会影响位置。调试时制造一个已知行的错误，在实际产物环境验证原文件和行列，比只检查source-map开关更可靠。

## 内联、外链与公开范围

内联映射把数据放进生成文件，开发方便但增加传输体积；外链映射独立请求，便于缓存和按需使用；隐藏映射可以生成却不在公开产物声明链接，适合配合错误平台私有上传。不同工具的选项名称和质量级别不同，不能将Webpack的devtool字符串直接当成其他构建器配置。

包含sourcesContent的map可能带完整业务源码，是否公开取决于部署需求。源码映射不是密钥保护机制，构建前端本来就不该包含服务器密钥。即便只把map私下上传，也需要控制访问、删除测试数据并确保版本匹配。产品调试体验、体积和源码分发是独立决策，不能只用“生产关掉更快”概括。

## 常见失败怎么定位

浏览器报找不到map时，先确认生成文件末尾链接及相对路径，再确认静态服务实际返回正确内容而非HTML兜底。映射到错误版本时，核对部署产物与上传map的发布ID；映射到中间文件时，检查转换链有没有传入input map。路径带本机绝对目录还要检查sourceRoot与工具配置，避免污染公开诊断。

选择只含行信息的廉价映射，可能无法精确定位同一行多个表达式。生产压缩常把大量语句合到一行，这时列信息很重要。不要用一段短代码的良好结果证明所有转换都正确，至少测试普通模块、异常堆栈和经过自定义插件处理的文件。

## 练习与验收

分别比较带sourcesContent和不带时的map内容，为一个已知原始行制造错误并在对应产物中检查堆栈映射。验收提交源码、产物、map字段、sourceMappingURL与匹配版本说明。能解释映射链、公开范围及路径解析，再进入自定义Loader，避免只会开一个布尔配置。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：AST：从文本语法到可变换结构](./04-AST抽象语法树.md) · [下一课：Loader机制：模块内容怎样进入编译链](./06-Loader机制.md)
