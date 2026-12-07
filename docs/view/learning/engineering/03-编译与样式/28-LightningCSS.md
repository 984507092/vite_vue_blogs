---
title: Lightning CSS：语法、目标转换与压缩
description: 运行真实CSS转换与映射，区分语法兼容、压缩和浏览器布局结果。
track: engineering
stage: 03-编译与样式
order: 28
date: 2026-12-04
sources:
  - https://lightningcss.dev/docs.html
  - https://lightningcss.dev/transpilation.html
  - https://lightningcss.dev/minification.html
---

<MechanismDiagram id="engineering-css-processing-chain" title="CSS处理链：语法转换与页面应用" />

**读图：** 左列给出可选样式转换步骤，只有项目需要并配置时才执行相应环节；纯CSS不必先经过预处理器。右列将结果交给开发注入或生产资源输出，并在实际浏览器检查层叠与资源请求。箭头表示输入输出关系，不保证每个构建器固定采用相同插件顺序；多次转换还需持续组合Source Map。

# Lightning CSS：语法、目标转换与压缩

## 它处理的是什么

前置是PostCSS与CSS处理链。Lightning CSS提供CSS解析、转换、压缩及相关能力，核心使用原生实现。本课程固定1.33.0，通过Node API传入字节并取得生成CSS。它可以根据目标浏览器处理支持的兼容转换，但不是给任何新CSS能力都补一个运行时，也不替代真实布局与视觉验收。

压缩并非只删除空格。工具可能合并、规范化或缩短等价表达，前提是保持目标范围内语义。不同目标与选项会改变输出，不能拿两个未对齐目标的文件大小比较工具质量。是否启用CSS Modules、依赖分析或bundle也有独立接口，不应把单次transform理解成扫描完整项目资源。

## 可运行字节转换

下载 [实验室](/learning/build-tool-lab.zip)，保存 `lightning-demo.mjs`，在项目根目录执行 `node lightning-demo.mjs`：

```js
import { transform } from 'lightningcss';
const result = transform({
  filename: 'input.css',
  code: Buffer.from('.card { color: #ff0000; padding: 0px 0px; }'),
  minify: true, sourceMap: true,
});
console.log(result.code.toString());
console.log(JSON.parse(result.map.toString()).sources);
```

预期得到更紧凑但仍含card规则的CSS，并保留input.css来源。具体最短颜色拼写可能随版本和目标改变，测试应断言语义必要片段与可解析性，不硬编码所有格式。Buffer是Node宿主数据表示，CSS引擎处理的是编码后的内容，文件名则帮助诊断和映射。

## 浏览器目标必须明确

target描述哪些浏览器版本需要兼容，工具根据支持表选择相应语法处理。未指定目标和指定旧目标可能输出不同。浏览器列表来源、环境与锁定工具版本也是可重复构建输入，不应只在开发者本机隐式生效。

转换支持有边界。有些效果无法单靠静态CSS重写完整模拟，某些浏览器实现bug也可能超出工具能力。转换退出零只证明语法与工具规则通过，不代表所有尺寸、字体和交互状态视觉一致。针对实际目标浏览器运行页面，才建立布局和可用性证据。

## 与PostCSS怎样组合

PostCSS擅长可组合JavaScript插件生态，Lightning CSS提供一组集成转换和优化。项目可以先用受控PostCSS插件生成规范CSS，再交给Lightning处理；也可能由构建器直接选其中一种。不要为了“全都用上”重复执行相同压缩和前缀策略，可能增加时间并使调试困难。

组合时继续传递map，明确每层from/to与输入映射。若前层改变值却未保留来源，下层不能自动猜回原始行。默认测试将品牌token经PostCSS再压缩，检查正确颜色，并分别检查各层map；尚未把前一层映射传给下一层组合，因此不声称已验证整条转换链回溯到最初源码。

## CSS Modules与资源的边界

CSS Modules将局部类名映射到输出名，通常还需要JS侧导出映射并保持引用一致。单独压缩CSS不会自动更新模板里手写类名。url资源处理也涉及解析、复制、哈希与public path，transform选项未必等同完整bundle。选择API时先确认要处理单文件语法还是整个资源图。

错误诊断应保留文件与位置，输出未更新先查构建器是否实际使用该CSS处理器。原生包加载失败则先处理平台安装，不将其归为CSS语法问题。环境与编译错误分开能减少无效修改。

## 练习与验收

为同一CSS设置两个公开目标，观察输出差异并查对应支持；再将项目token插件接入压缩，验证颜色、map和未命中声明。验收提交固定版本、输入、选项、实际输出和浏览器验证范围。能解释压缩、兼容转换、CSS Modules与资源打包是不同需求，才不会把一个transform函数当成整个样式工程。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：PostCSS：CSS语法树与插件流水线](./27-PostCSS.md) · [下一课：CSS处理链：预处理、模块化、资源与输出](./29-CSS处理链.md)
