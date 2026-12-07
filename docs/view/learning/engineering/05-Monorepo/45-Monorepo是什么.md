---
title: Monorepo是什么：一个仓库与多个交付边界
description: 用工作台的共享包和独立应用认识原子修改、依赖成本和发布范围，不把同仓库等同单体部署。
track: engineering
stage: 05-Monorepo
order: 45
date: 2026-12-04
sources:
  - https://pnpm.io/workspaces
  - https://nx.dev/docs/concepts/decisions/why-monorepos
---

<MechanismDiagram id="engineering-workspace-graph" title="Workspace：包依赖与任务依赖分别声明" />

**读图：** 上半图从contracts到domain再到应用，箭头表示提供的公开能力被消费者依赖。下半图是工具依据声明构造的任务顺序，先完成需要的依赖任务再运行消费者，输入和输出影响缓存。两张图相关但不完全相同：不是每个源码包都需要build任务，也不能从同仓推导共同部署或共享运行状态。

# Monorepo是什么：一个仓库与多个交付边界

## 目标与前置

前置是包、模块与测试。目标是判断多个相关项目是否适合同仓管理，说明同仓代码怎样共享而不互相乱读。Monorepo表示多个项目放在同一版本控制仓库，和Monolith描述的运行架构不同。一个仓库可以构建独立前后端，也可以只有一个部署；多个仓库同样可能紧密耦合，仓库数量不直接决定系统边界。

本课以[工作台](/learning/engineering-workspace.zip)为实际例子。packages/contracts描述消息协议，packages/domain实现任务规则；apps/host消费它们，apps/child另打包为UMD，apps/render负责渲染。同一修改可以一起更新协议、消费者和测试，减少跨仓协调，但不是允许任何应用直接修改另一个应用内部状态。

## 共享为什么既有收益也有成本

同仓可以在一个变更里更新接口和所有已知消费者，工具看到完整依赖图，更容易做影响分析。统一锁和脚本降低环境漂移，公共包测试也能集中。但安装范围、工具配置和CI成本可能增大，权限与发布需求差异也更难处理。没有共同变化或团队协作收益时，强行合仓可能只是把目录放一起。

原子代码修改不等于原子部署。宿主先发布、子应用后发布仍可能出现版本错配；共享类型的修改也不会自动同步远程运行脚本。运行时消息协议需要兼容策略，发布要记录消费者关系。不要用“同一个Git提交”替代实际的版本与部署确认。

## 工作台的实际结构

解压后根目录是一个独立pnpm workspace。根package.json提供验证和构建入口，pnpm-workspace.yaml明确成员，每个包仍有自己的manifest、dependencies和exports。运行下面命令观察，而不是只看一张架构图。

```sh
pnpm list -r --depth -1
pnpm --filter @eng/domain exec node verify.mjs
pnpm check:boundaries
```

第一项列真实成员，第二项在共享包内运行验证，第三项检查跨包导入声明。根不是第六个业务应用，它只是私有工具入口；公开共享包和私有应用的发布政策不同。目录名也不是包身份，导入使用manifest.name。

## 完整可运行观察

下面脚本放项目根graph-view.mjs，使用已安装workspace链接执行。它只读取清单，不需要运行浏览器。

```js
import fs from 'node:fs'
import path from 'node:path'
const units = ['packages', 'apps'].flatMap(group =>
  fs.readdirSync(group).map(name => {
    const file = path.join(group, name, 'package.json')
    const value = JSON.parse(fs.readFileSync(file, 'utf8'))
    return { name: value.name, private: value.private ?? false,
      workspaceDependencies: Object.entries(value.dependencies ?? {}).filter(([, range]) => range.startsWith('workspace:')).map(([name]) => name) }
  }))
console.log(JSON.stringify(units, null, 2))
```

预期domain依赖contracts，host和child消费共享包，render有自己的Vue依赖。这个图来自声明而非凭想象；静态声明仍可能与源码不一致，边界脚本和实际构建补充检查。大仓还需要更完整解析器，当前脚本不是通用JavaScript依赖分析平台。

## 常见错误与选择

把所有依赖都放根，使子包偶然从祖先node_modules找到包，会掩盖缺失声明。下载、独立发布或不同安装模式下就可能失败。另一个错误是跨目录import其他应用src，绕过公共exports，导致重构时没有稳定契约。共享包应小而清楚，不能成为所有业务状态的隐形全局仓库。

每个应用仍应独立拥有端口、进程和输出目录。任务调度器根据图决定先后，不应让两个构建写同一个dist。测试资源也要隔离，不能因为同仓就共用一个全局临时数据库。依赖边界、任务边界与运行边界要分别画清。

练习列出本项目一次协议字段变化需要改哪些包，再说明子应用独立部署时怎样兼容旧宿主。验收提交真实成员列表、声明图和一项适合或不适合Monorepo的理由。理解组织方式是为协作服务，不以工具名字判断架构先进程度。

[上一阶段](../04-测试与质量/index.md) · [下一课](./46-pnpmWorkspace.md) · [阶段目录](./index.md)
