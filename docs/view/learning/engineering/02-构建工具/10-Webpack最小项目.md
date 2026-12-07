---
title: Webpack最小项目：入口、规则与输出契约
description: 独立运行模块构建、文本Loader与资源报告，验证实际可导入产物。
track: engineering
stage: 02-构建工具
order: 10
date: 2026-12-04
sources:
  - https://webpack.js.org/guides/getting-started/
  - https://webpack.js.org/configuration/output/
---

# Webpack最小项目：入口、规则与输出契约

<MechanismDiagram id="engineering-webpack-lifecycle" title="Webpack：资源转换与编译生命周期" />

**读图：** 左列描述一次构建从配置到输出，compiler创建本轮compilation，模块图构建后进入资源生成与写盘。右列给出两类扩展入口：Loader针对匹配资源转换内容，Plugin在钩子阶段观察或改变本轮结果。箭头是职责连接，不表示所有模块严格串行；完成时必须检查诊断并关闭资源，不能只看旧输出存在。

## 从可验收需求开始

前置是Webpack编译链。需求只有三个：把两个模块合为Node可导入的ES模块，把文本占位符转换成字符串导出，再生成本轮资源报告。没有引入框架、开发服务或复杂模板，这样失败时能清楚定位构建机制。下载 [实验室](/learning/build-tool-lab.zip)，在独立目录执行安装，所有依赖由自己的lock固定。

项目源码library导出label与result，其中result调用math得到六。第二入口读取banner文本，经Loader替换BUILD_NAME。两个入口让测试既能检查普通模块图，又能证明规则和插件真的接入。增加一份配置不是完成项目，产物必须能在目标运行时导入且结果符合预期。

## 启动与检查命令

进入项目根目录，按顺序运行：

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build:webpack
node -e "import('./dist/webpack/library.mjs').then(m=>console.log(m.label,m.result))"
node -e "import('./dist/webpack/loader.mjs').then(m=>console.log(m.message))"
```

预期 `build-tool-lab 6` 与 `Hello, engineering!`，输出目录还应有map和build-report.json。安装若遇到镜像未同步版本，可为本次命令指定官方registry，不应随意降级课程pin或改全局配置。Node目标产物不能直接拿来当完整网页，浏览器页面需要HTML入口与资源服务。

## 配置为何这样组织

context固定到项目根，避免从别的工作目录启动后入口相对路径变化。entry对象给两个入口命名，output用 `[name].mjs` 防止它们互相覆盖。ESM库输出明确声明模块格式，而不是让消费者猜默认导出位置。source-map便于把生成位置连接到math和library源码。

规则只处理txt，Loader使用绝对路径，选项固定为engineering。ReportPlugin在资源总结阶段读取并生成报告。所有内容集中在构建脚本是为了让独立下载包没有隐藏CLI环境；真实团队可以拆配置，但拆分不能改变最终输入输出契约。CLI只是Node API的另一层入口，不是编译链的另一种原理。

## 错误路径也属于项目

将banner导入路径拼错，应得到模块解析错误并退出非零；将Loader选项name设空，应得到明确校验失败；将math改为非法JS，应在模块构建阶段失败。三类问题对应不同层，测试不应把它们都归为“无产物”。旧输出目录可能还留着前次成功文件，不能因为文件存在就认定当前构建成功。

输出清理应限定到该工具自己的目录，不能让一个工具删除其他工具产物。我们的比较实验保留多个独立dist子目录，测试读取对应工具文件。构建产物不要手动修改，下次构建会覆盖；调试修改应回到源码、配置或插件，再重建验证。

## 为什么还要导入执行

构建退出零说明编译器完成其工作，不保证库入口的导出符合调用者需求。CommonJS与ESM的命名差异、外部依赖缺失和目标宿主不匹配，都可能直到运行才暴露。实际导入并断言result、label和message，把产物契约连接到源码需求。报告只作为辅助诊断，不替代真实执行。

本例没有浏览器UI，因此不宣称完成网页HMR或CSS抽取。后续Vite会接同一项目的main与style，形成浏览器闭环。划清目标不是减少教学内容，而是让每次验证准确对应一个功能，读者知道哪一步真正建立了保证。

## 练习与验收

新增一个独立纯函数并从library导出，构建后从产物调用；给文本加入中文、引号和换行验证Loader编码。再注入一次可解释失败，确认退出码非零且旧文件不能作为成功证据。验收提交版本、命令、真实导出结果、报告摘要和失败位置，能独立解释每项配置为何存在。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Webpack编译链：从入口到产物](./09-Webpack编译链.md) · [下一课：Vite开发与生产：按需模块和Rolldown构建](./11-Vite开发生产机制.md)
