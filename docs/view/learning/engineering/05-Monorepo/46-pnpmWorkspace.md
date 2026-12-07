---
title: pnpm Workspace：本地协议、锁与筛选执行
description: 真实安装workspace包并核对导入路径，理解workspace协议、集中锁和filter的选择范围。
track: engineering
stage: 05-Monorepo
order: 46
date: 2026-12-04
sources:
  - https://pnpm.io/workspaces
  - https://pnpm.io/filtering
  - https://pnpm.io/cli/install
---

<MechanismDiagram id="engineering-workspace-graph" title="Workspace：包依赖与任务依赖分别声明" />

**读图：** 上半图从contracts到domain再到应用，箭头表示提供的公开能力被消费者依赖。下半图是工具依据声明构造的任务顺序，先完成需要的依赖任务再运行消费者，输入和输出影响缓存。两张图相关但不完全相同：不是每个源码包都需要build任务，也不能从同仓推导共同部署或共享运行状态。

# pnpm Workspace：本地协议、锁与筛选执行

## 目标与前置

前置是Monorepo与package.json。目标是让本地共享包通过明确名称导入，并能从锁文件重建环境。pnpm workspace不是将所有目录自动变成包；成员由pnpm-workspace.yaml模式选出，每个成员仍有自己的manifest。工作台使用packages/*和apps/*，根私有包负责脚本，不向公共注册表发布。

workspace:*明确要求从本工作区解析目标包。若名称或成员不存在，应该失败，而不是悄悄下载同名远程包。它表达开发时本地关系；打包发布时pnpm会按规则替换协议为真实版本范围。不要直接把含workspace:*的源manifest交给不理解该协议的消费者，然后责怪模块系统。

## 固定版本与安装边界

下载[工作台](/learning/engineering-workspace.zip)，根packageManager记录pnpm12.11.2，Node24。首次安装使用锁，后续验收也用frozen模式，避免命令运行时重新选择依赖版本。安装缓存可复用，但文件解析必须仍指向此项目的依赖结构，不能借博客祖先目录。

```sh
pnpm --version
pnpm install --frozen-lockfile
pnpm --filter @eng/domain verify
pnpm --filter @eng/contracts verify
```

pnpm的内容存储与链接减少重复文件，不等于运行时所有包共享同一可变实例。模块身份、解析路径与执行上下文仍按实际导入决定。更不能把磁盘硬链接缓存当作跨应用业务数据存储。安装脚本可能执行代码，工作区allowBuilds只批准本项目所需工具，不能从“是开发依赖”推导任何安装脚本都可信。

## 直接观察本地包解析

下面保存apps/host/resolve-workspace.mjs，在根执行`node apps/host/resolve-workspace.mjs`。它从真实host包的ESM上下文解析domain，读取其代码入口。实际文件应落在本工程packages内，不应落到另一个仓库。

```js
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const resolved = fs.realpathSync(fileURLToPath(import.meta.resolve('@eng/domain')))
const expected = fileURLToPath(new URL('../../packages/domain/', import.meta.url))
assert.ok(resolved.startsWith(expected))
console.log(resolved)
```

预期显示packages/domain/src/index.js。本包只声明ESM的import入口，因此使用同样的ESM解析条件；不能把require.resolve在不同条件下失败误认为workspace没链接，也不要用../../packages路径绕过公开入口。解析策略与实际运行语义需要保持对应。

## filter选哪些任务

--filter按包名、路径或依赖关系选成员。一个包的命令在该包工作目录运行，根相对路径假设可能因此失效。涉及依赖先后的递归筛选要明确方向：选依赖与选被依赖者不是同一回事，不应凭三个点的位置猜测。先用list观察选择，再执行有副作用命令。

脚本里用完整包名减少误选。build时宿主、子应用和渲染器串行构建，不把pnpm递归默认并发当作无代价。工具构建图和workspace依赖图相关，但脚本没有build任务的共享源码包也不应被盲目要求生成不存在的dist。真实任务应按产物协议安排。

## 故障与验收

找不到包先查成员模式、name、workspace范围与安装，不先删锁。锁不一致时frozen失败是保护信号，要在有意变更依赖时更新并审查。出现幽灵依赖时检查子包dependencies，根装了库不表示每个成员都声明拥有它。不要用放宽hoist作为教学修复，问题在声明边界。

练习把一处workspace包名改错，在隔离副本确认安装或导入失败，再恢复。观察filter只选一个包和含依赖选择的列表差异，解释为何输出目录不会互相覆盖。验收包含冻结安装、真实本地解析和成员任务输出，说明缓存复用不等于依赖泄漏，锁与manifest各负责什么。

[上一课](./45-Monorepo是什么.md) · [下一课](./47-包边界与依赖图.md) · [阶段目录](./index.md)
