---
title: Turborepo任务与缓存：包图上的脚本调度
description: 在真实pnpm成员上运行Turbo验证任务，区分dependsOn、inputs、outputs和环境哈希。
track: engineering
stage: 05-Monorepo
order: 49
date: 2026-12-04
sources:
  - https://turborepo.com/docs/crafting-your-repository/caching
  - https://turborepo.com/docs/reference/configuration
---

<MechanismDiagram id="engineering-workspace-graph" title="Workspace：包依赖与任务依赖分别声明" />

**读图：** 上半图从contracts到domain再到应用，箭头表示提供的公开能力被消费者依赖。下半图是工具依据声明构造的任务顺序，先完成需要的依赖任务再运行消费者，输入和输出影响缓存。两张图相关但不完全相同：不是每个源码包都需要build任务，也不能从同仓推导共同部署或共享运行状态。

# Turborepo任务与缓存：包图上的脚本调度

<MechanismDiagram id="engineering-task-cache-input-output" title="任务缓存：完整输入决定可复用结果" />

**读图：** 左侧构造任务依赖与输入集合，源码、锁文件、影响结果的配置和环境都应进入适用的指纹。右侧比较已有缓存：命中后恢复声明的输出，未命中则按依赖顺序执行任务，成功后记录结果。漏掉环境变量可能错误复用旧产物，漏掉输出可能显示命中却没有可运行文件。受影响任务选择与任务结果缓存是两种不同决策；带发布、发消息等外部副作用的任务不能只靠缓存命中策略保证正确性。

## 它负责哪一层

前置是pnpm workspace和缓存基本契约。目标是让同名包脚本按依赖关系执行，并从日志区分真正运行与缓存恢复。Turbo不是JavaScript运行时，也不是替代pnpm的安装器。它读取工作区包与任务描述，把package.json脚本组织成任务图，适合重复构建、测试等可声明输入输出的工作。

本工作台固定Turbo2.11.13，不依赖云登录。根turbo:check选择@eng/domain的verify，domain依赖contracts，tasks.verify的^verify表示依赖包的同名任务先运行。这个符号描述包图上的任务关系，不是“所有任务都串行”或“先执行根verify”。名称与依赖方向要从实际日志确认。

## 缓存需要完整输入

任务读取源码、配置、锁和某些环境变量，它们都可能影响结果。inputs控制文件范围，env声明影响哈希的环境值，outputs声明要保存和恢复的文件。当前verify只有断言与日志，所以outputs为空；构建任务有dist产物就必须列出，否则命中后只恢复终端输出而缺少文件。

环境变量还涉及秘密与传递。某些变量需要传给任务但不应改变哈希，某些恰恰决定产物；配置应按当前Turbo环境模式明确。不能把所有.env打入缓存或把密钥当成方便共享配置。远程缓存是额外服务与信任边界，本例未配置，不把本地命中宣传为团队缓存已上线。

## 完整命令与配置

下载[工作台](/learning/engineering-workspace.zip)，冻结安装后在根执行。首次可能执行两个共享包验证，再次输入未变时观察cached字样。输出速度不是唯一依据，因为小任务的调度开销也可能接近实际工作量。

```sh
pnpm turbo:check
pnpm turbo:check
pnpm exec turbo run verify --filter=@eng/domain --dry=json
```

```json
{
  "tasks": {
    "verify": {
      "dependsOn": ["^verify"],
      "inputs": ["src/**", "verify.mjs", "package.json"],
      "outputs": []
    },
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"],
      "env": ["NODE_ENV"]
    }
  }
}
```

真实配置在根turbo.json，包脚本在各manifest。dry输出帮助查看选择与依赖，不执行业务副作用；字段与格式按固定版本读取，不能把某个临时键当稳定公共API。若包没定义verify，就不能期待工具自动生成一个能验证它的任务。

## 命中与受影响检查不同

选择哪些任务和任务能否命中缓存是两个问题。filter缩小范围，缓存对已选任务判断复用。错误的filter可能根本没选择消费者，即使所有显示任务都绿色，也漏了重要构建。声明图准确后，再使用受影响策略，不能把缓存命中当成证明全部相关应用都已测试。

两包对同一个输出目录写文件会造成恢复冲突；任务不应依赖另一个任务留下的未声明中间文件。可重复构建要求干净目录也能成功，而不是每次从当前电脑“刚好有”某个dist开始。锁定依赖与明确输出才能让缓存变成优化，而非隐藏依赖的来源。

## 排错与验收

没有命中时先看输入内容、配置、锁、环境和工具版本变化，不先把缓存全删。错误命中时检查漏输入和网络数据。需要临时强制执行可按官方当前选项操作，但最终要修缓存契约。统计构建时间时区分cold、warm和命中，不把三者混合平均后声称编译器更快。

练习给domain源码改一处会影响验证的值，确认重新执行，并观察contracts不变时的复用；再设计一个报告生成任务的outputs。验收保存任务选择、依赖先后、缓存命中与失效证据，说明Turbo与pnpm、Nx的职责和为什么不需要同时在每个项目启用所有工具。参考：[Turbo缓存](https://turborepo.com/docs/crafting-your-repository/caching)。

[上一课](./48-Nx任务图与缓存.md) · [下一课](./50-共享包版本与发布.md) · [阶段目录](./index.md)
