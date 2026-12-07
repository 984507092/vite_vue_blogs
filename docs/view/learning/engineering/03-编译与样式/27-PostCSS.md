---
title: PostCSS：CSS语法树与插件流水线
description: 实际运行声明转换插件，理解CSS解析、处理顺序、警告与Source Map。
track: engineering
stage: 03-编译与样式
order: 27
date: 2026-12-04
sources:
  - https://postcss.org/api/
  - https://github.com/postcss/postcss/blob/main/docs/writing-a-plugin.md
---

<MechanismDiagram id="engineering-css-processing-chain" title="CSS处理链：语法转换与页面应用" />

**读图：** 左列给出可选样式转换步骤，只有项目需要并配置时才执行相应环节；纯CSS不必先经过预处理器。右列将结果交给开发注入或生产资源输出，并在实际浏览器检查层叠与资源请求。箭头表示输入输出关系，不保证每个构建器固定采用相同插件顺序；多次转换还需持续组合Source Map。

# PostCSS：CSS语法树与插件流水线

## PostCSS核心并不预设所有转换

前置是AST与插件机制。PostCSS把CSS解析成可遍历结构，插件在规则、声明、注释和at-rule等节点上处理，再生成CSS和可选Source Map。它本身不等于Sass，也不自动添加所有浏览器前缀；具体能力由配置的插件决定。知道这一点，才能解释“装了PostCSS为什么输出没变化”。

本课程固定PostCSS8.5.34，使用一个小型token插件做完整实验。目标是把声明值中的course-brand替换为固定颜色，只处理明确受控值，不实现完整设计token语言。项目无需额外预处理器，也不把这个转换当成兼容所有浏览器的证明。

## 完整插件与调用

下载 [实验室](/learning/build-tool-lab.zip)，plugins/postcss-brand.mjs已经提供插件。保存下面为 `postcss-demo.mjs`，在项目根目录执行：

```js
import postcss from 'postcss';
import brandPlugin from './plugins/postcss-brand.mjs';
const result = await postcss([brandPlugin()]).process('.card { color: course-brand; }', {
  from: 'input.css', to: 'output.css', map: { inline: false },
});
console.log(result.css.includes('#206b45'));
console.log(result.map.toJSON().sources);
console.log(result.warnings().length);
```

预期true、包含input.css的来源列表和零条警告。插件的Declaration回调处理声明节点，修改value；结果仍是CSS而非JS模块。CSS最终如何被浏览器应用，由后续注入、抽取和资源加载链决定，不是PostCSS核心完成的工作。

插件对象用postcssPlugin命名，实际工厂可接受有限选项并校验。若转换产生警告，应通过结果收集并在构建策略中分类，不用console日志替代可追踪诊断。错误应有位置和规则说明，生成无效CSS再等浏览器忽略，会使故障更难查。

## AST修改的范围与顺序

CSS包含复杂值、函数、字符串和自定义属性，任意字符串替换可能误改内容。本例的token语法被刻意限定；如果扩展成通用颜色和选择器转换，应使用相应解析器理解子语法。PostCSS主树中的声明值通常仍是一段文本，不代表内部每个函数参数都已分析。

多个插件顺序会影响结果：预处理、规范化、兼容转换和压缩可能期待不同输入。一个插件先删除的节点，另一个就看不到；先压缩再依赖特定文本格式，也可能失败。先定义每层输入输出与目标浏览器，再选择顺序，而不是把网上列表直接复制。

## 映射与构建集成

from/to提供来源与输出身份，map选项生成定位关系。接在Sass等阶段之后时，应传入前一步map，才能回到原始样式源码；后续压缩也要继续传递。只保留最后一层map会把调试停在中间CSS。测试时修改已知源位置，检查最终浏览器能否定位，不能只看map文件存在。

构建器可能自动加载PostCSS配置，也可能要求显式插件，具体按工具和版本确认。配置文件查找范围不同会造成命令行与应用构建不一致，排查先记录有效插件列表。独立API实验用显式数组避免外部配置污染，便于学习机制。

## 兼容与性能边界

Autoprefixer等插件依据目标选择前缀，但加前缀不能让所有新CSS特性完整降级。运行时布局、字体、浏览器bug和资源路径仍需真实页面验证。解析成功不等于样式视觉正确，CSS很多无效声明会被浏览器忽略而不抛JS错误。

大型样式文件的多次解析、正则与插件全量扫描都占CPU。优化应先减少重复流水线，再量测必要工作；不因工具叫插件就认为成本可忽略。缓存输入包括CSS、配置、浏览器目标和插件版本，漏掉任何关键项都可能复用旧结果。

## 练习与验收

给token插件增加两个明确映射，测试未命中声明保持不变、同一输入重复处理稳定、输出map可追溯。再注入非法选项，确认构建明确失败。验收提交输入CSS、插件、输出、警告和映射来源，并说明它没有承担预处理、CSS Modules、浏览器布局与部署职责。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Oxc：解析、语义工具与转换](./26-Oxc.md) · [下一课：Lightning CSS：语法、目标转换与压缩](./28-LightningCSS.md)
