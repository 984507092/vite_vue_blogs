---
title: Plugin机制：构建生命周期与产物扩展
description: 通过生成报告的真实Webpack插件理解钩子、编译实例与完成边界。
track: engineering
stage: 01-模块与编译原理
order: 7
date: 2026-12-04
sources:
  - https://webpack.js.org/api/plugins/
  - https://webpack.js.org/api/compiler-hooks/
  - https://webpack.js.org/api/compilation-hooks/
---

<MechanismDiagram id="engineering-webpack-lifecycle" title="Webpack：资源转换与编译生命周期" />

**读图：** 左列描述一次构建从配置到输出，compiler创建本轮compilation，模块图构建后进入资源生成与写盘。右列给出两类扩展入口：Loader针对匹配资源转换内容，Plugin在钩子阶段观察或改变本轮结果。箭头是职责连接，不表示所有模块严格串行；完成时必须检查诊断并关闭资源，不能只看旧输出存在。

# Plugin机制：构建生命周期与产物扩展

<MechanismDiagram id="engineering-plugin-completion-contract" title="插件钩子：一次构建与异步完成契约" />

**读图：** 左列从长生命周期 Compiler 进入每轮 Compilation，插件要在正确生命周期登记和读取本轮资产，不能把上轮结果误当作新一轮状态。右列比较同步、callback与Promise钩子的完成方式：tapAsync必须正确调用完成回调，tapPromise必须交付会正确结算的Promise；异步任务不返回就可能让构建过早结束或永久等待。错误也要走该钩子的失败出口，不能只写日志并继续发布错误产物。

## 从单资源转换走向整个构建

前置是Loader及模块图。Plugin通过构建器提供的钩子进入不同阶段，可以观察解析、模块处理、代码生成、产物处理和完成结果。它适合输出报告、拷贝资源、生成HTML或改变编译行为。它不是运行在浏览器里的业务插件，也不是每次import都会创建的新模块。

Webpack插件通常提供apply方法，编译器在启动时调用并传入compiler。compiler代表配置与较长期构建上下文，compilation代表某一轮构建中的模块与产物，watch模式可能为一个compiler创建多轮compilation。把本轮结果存到全局数组却不清理，会让后续报告重复或保留旧模块。

## 完整报告插件的工作流

下载 [实验室](/learning/build-tool-lab.zip)，`plugins/report-plugin.cjs` 在thisCompilation里注册本轮processAssets处理器，读取当前assets，并调用emitAsset增加JSON报告。核心结构如下，完整版本随项目交付：

```js
class ReportPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap('ReportPlugin', compilation => {
      compilation.hooks.processAssets.tap({ name: 'ReportPlugin', stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE }, () => {
        const assets = compilation.getAssets().map(asset => ({ name: asset.name, bytes: asset.source.size() }));
        compilation.emitAsset('build-report.json', new compiler.webpack.sources.RawSource(JSON.stringify({ assets }, null, 2)));
      });
    });
  }
}
module.exports = ReportPlugin;
```

执行 `npm run build:webpack`，打开 `dist/webpack/build-report.json`，预期包含library与loader模块的文件名和字节数。报告的时点是所选阶段，当时还没写出的后续资源不一定出现；本报告也不递归把自己加入自己。解释报告范围比宣称“完整统计所有发布字节”更准确。

## 钩子类型决定完成方式

同步钩子用tap，支持异步的钩子才可选择tapAsync或tapPromise，并按约定通知完成。随意在同步tap里启动未返回的异步操作，编译器不会自动等待；产物可能先写出，上传或校验却仍在后台。错误要进入钩子的完成协议，不应只console.error后让构建成功。

生命周期也有顺序。processAssets的stage使插件能在适合时点读取或修改资源；若在产物已经封存后再直接改内部对象，可能得到警告或破坏缓存。优先使用公开资源接口和相应Source类型，避免依赖不稳定内部字段。编写兼容插件时还要核对版本与构建器差异。

## 为什么需要区分compiler和compilation

监听模式中，文件变化触发新编译。外层只注册一次的钩子不应每轮再重复注册到同一个持久对象；本轮数据放compilation闭包里更清楚。需要长寿命缓存时，也应按实际输入、构建目标与插件版本形成键，并在关闭时释放文件监听或连接。

插件可以参与模块转换，却不能据此说Loader无用：两种API服务不同接入位置。Vite与Rollup的插件有resolveId/load/transform等模块钩子，Webpack则通过compiler/compilation钩子组织。名称都叫plugin不代表能直接共享一个对象，适配须逐项映射生命周期与数据结构。

## 调试失败与验收

插件没运行先确认实例加入plugins、钩子阶段确实触发、名称没有误导日志；报告为空检查读取时点；watch重复则检查注册和状态归属。测试要执行真实编译，验证产物存在且字段符合契约，再故意抛错确认构建失败，而不是只断言apply方法存在。

练习给报告加入构建器名称与输入摘要，不加入密钥或本机绝对路径。再在处理器中注入受控失败，确认错误能阻止成功交付。验收说明钩子类型、执行阶段、每轮状态与异步完成责任。所有扩展最终都要回到可等待、可失败、可重复的构建过程。

[阶段目录](./index.md) · [工程化路线](../index.md)

[上一课：Loader机制：模块内容怎样进入编译链](./06-Loader机制.md) · [下一课：模块解析与package exports](./08-模块解析与package-exports.md)
