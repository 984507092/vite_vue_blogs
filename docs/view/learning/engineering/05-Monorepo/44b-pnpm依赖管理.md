---
title: pnpm依赖管理：内容存储、链接与声明边界
description: 通过独立单项目实验理解pnpm的store、虚拟存储与链接结构，核对严格依赖、冻结安装和npm命令对应关系。
track: engineering
stage: 05-Monorepo
order: 44.2
date: 2026-12-07
sources:
  - https://pnpm.io/motivation
  - https://pnpm.io/symlinked-node-modules-structure
  - https://pnpm.io/settings/node-modules
  - https://pnpm.io/settings/store
  - https://pnpm.io/cli/install
  - https://pnpm.io/cli/exec
  - https://pnpm.io/cli/add
---

# pnpm依赖管理：内容存储、链接与声明边界

## 目标与实验边界

前置是Node、`package.json`与[上一课的清单和锁](./44a-npm依赖管理.md)。本课先管理一个包：解释pnpm把什么放到store、为什么项目里仍有`node_modules`、为什么传递依赖不应随意导入。单包也可以用pnpm；多包成员、`workspace:`协议和筛选执行留给[46 pnpm Workspace](./46-pnpmWorkspace.md)。

实验在系统临时目录新建，**不要在博客根或已有npm示例里执行**。博客主站同时保留`pnpm-lock.yaml`与`yarn.lock`，独立npm示例有自己的`package-lock.json`；工程化工作台固定Node 24和pnpm 12.11.2。不要把这几份锁合并、删除后重装，或把一个项目的`node_modules`复制给另一个项目。

进入实验目录后记录`node --version`与`pnpm --version`，沿用已经安装的工具；项目固定版本可能与全局命令不同。本课按2026-12-07官方默认isolated布局说明；`nodeLinker`、hoist与导入设置会改变实际结果。现有工作台应遵守其固定版本，本实验不升级全局工具或改主站依赖。

## 清单、锁和磁盘布局是三件事

`package.json`声明直接依赖与版本范围，`pnpm-lock.yaml`记录各项目声明和解析后的依赖关系；同样的`^`、`~`范围语义适用。`^1.2.3`接受`>=1.2.3 <2.0.0`的稳定版本，锁才固定本次具体版本；精确直接版本不能固定所有传递依赖。

依赖图回答“谁需要谁”，`node_modules`布局回答“解析时到哪里找”。pnpm并未改变JavaScript导入语法，也不是绕开Node解析而从远程store运行代码。下面是`app → is-odd → is-number`在默认布局下的简化关系，省略锁索引、命令包装与可能的peer上下文后缀。

```text
内容寻址store：按内容复用文件（具体位置用pnpm store path观察）
                     │ 文件导入：硬链接 / 写时复制 / 复制
项目/node_modules/.pnpm/                     ← 项目虚拟存储
  is-odd@3.0.1/node_modules/is-odd/           ← 包文件
  is-odd@3.0.1/node_modules/is-number ──┐    ← 依赖目录链接
  is-number@6.0.0/node_modules/is-number/ <─┘
项目/node_modules/is-odd ──> .pnpm/is-odd@3.0.1/node_modules/is-odd
```

store是可跨项目复用的内容存储，不是当前项目的依赖清单。`.pnpm`是项目虚拟存储，组织具体版本与依赖上下文；顶层目录链接提供直接依赖入口，包旁的链接让包找到自己的依赖。因此磁盘占用可以减少，包与包的声明边界仍然存在。

硬链接是同一文件内容的另一个目录入口，符号链接是指向目标的路径，两者用途不同。官方`packageImportMethod: auto`会按平台与文件系统选择硬链接、clone或复制，不能断言每个包文件都是硬链接；clone表示写时复制。硬链接不能跨文件系统，store在另一盘时可能复制，Windows目录链接还可能表现为junction。

遇到不支持链接的文件系统、容器挂载或权限错误，先确认真实路径、磁盘和配置，再按环境解决；不要把管理员运行或关闭全部边界当成通用方案。也不要直接编辑`node_modules`：链接或共享内容的修改可能产生意外影响，正确入口是源码、版本声明或受管理的补丁。

## 完整实验：安装并观察解析入口

命令按PowerShell编写，两个依赖与npm课一致；随机新目录避免从祖先目录找到博客的包。`pnpm init`创建清单，`add`维护声明和锁；`-D`表示开发依赖，`-E`保存精确版本。

```powershell
$pnpmLab = Join-Path ([System.IO.Path]::GetTempPath()) ('pnpm-deps-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $pnpmLab | Out-Null
Set-Location -LiteralPath $pnpmLab
node --version
pnpm --version
pnpm init
pnpm add is-odd@3.0.1 -E
pnpm add semver@7.7.2 -D -E
pnpm list --depth 2
pnpm why is-number
pnpm store path
Get-ChildItem -LiteralPath node_modules -Force
node -p "require.resolve('is-odd')"
node -p "require('is-odd')(3)"
pnpm exec semver 1.2.3 -r '^1.0.0'
```

预期生成`pnpm-lock.yaml`，清单将is-odd放到`dependencies`、semver放到`devDependencies`。依赖树与`why`显示is-number是is-odd带来的`6.0.0`，解析路径通常经过`.pnpm/is-odd@3.0.1/node_modules/is-odd`，最后两项输出`true`与`1.2.3`。store的绝对路径依机器而变，不把教程里的盘符抄成配置。

PowerShell用`Get-Item -LiteralPath node_modules/is-odd | Format-List FullName,LinkType,Target`观察目录链接，用`Get-ChildItem node_modules/.pnpm -Force`观察虚拟存储。目录的LinkType不能证明包内文件是硬链接；文件复用方式还取决于`packageImportMethod`和文件系统。

## 严格声明减少幽灵依赖

应用只声明了is-odd，is-number由is-odd自己的依赖上下文使用。现在从实验根尝试导入这个传递依赖：

```powershell
node -p "require.resolve('is-number')"
$LASTEXITCODE
```

在本课默认isolated配置下，预期`MODULE_NOT_FOUND`与非零退出码，而`require('is-odd')(3)`仍可成功。这证明消费者与依赖自身拥有不同的可见集合。若应用确实直接使用is-number，应运行`pnpm add is-number@6.0.0 -E`明确声明，再验证直接导入；不要通过穿透`.pnpm`内部路径解决。

“严格”不是任何配置下都绝无泄漏。`nodeLinker: hoisted`、public hoist配置、祖先目录和自定义解析行为都可能改变可见性；pnpm也有兼容依赖内部解析的提升机制。如果实验竟然成功，先检查路径、配置和祖先依赖，而不是宣布所有传递依赖都应该声明到根。修复一处业务直接使用，只补该消费者需要的直接声明。

## 普通安装与冻结安装

`pnpm install`在清单与锁允许时复用已锁版本，必要时更新锁；有意升级用`pnpm update`或修改版本后正常安装并审查。`pnpm install --frozen-lockfile`禁止生成或更新锁，缺锁或清单不同步时失败。CI常默认冻结，脚本显式写出更容易复现；这不等于npm ci会先清除整个`node_modules`的行为。

下面接着原始实验执行；若已完成上节的直接声明练习，保留新增声明即可。修改的是is-odd范围，故障输入不依赖其他字段。

```powershell
$pnpmLockHash = (Get-FileHash -LiteralPath pnpm-lock.yaml).Hash
pnpm install --frozen-lockfile
(Get-FileHash -LiteralPath pnpm-lock.yaml).Hash -eq $pnpmLockHash
node -e "const fs=require('node:fs');const p=require('./package.json');p.dependencies['is-odd']='2.0.0';fs.writeFileSync('package.json',JSON.stringify(p,null,2)+'\n')"
pnpm install --frozen-lockfile
$LASTEXITCODE
node -e "const fs=require('node:fs');const p=require('./package.json');p.dependencies['is-odd']='3.0.1';fs.writeFileSync('package.json',JSON.stringify(p,null,2)+'\n')"
pnpm install --frozen-lockfile
```

预期哈希比较为`True`，不一致时报告过期锁并非零退出，恢复后安装通过。缺store内容时冻结安装仍可能联网；`--offline`才限制只用本地store，缺内容会失败，缓存命中不能代替锁。冻结也不保证不同平台的可选依赖和原生二进制完全相同。

## 脚本与常用命令对照

项目脚本通过`pnpm run 脚本名`执行；`pnpm exec`把本地`node_modules/.bin`加入PATH，适合直接调用已安装工具。`pnpm dlx`会临时获取并执行包，不能替代声明开发工具。部署时`pnpm install --prod --frozen-lockfile`省略dev依赖的磁盘安装，但锁仍记录它们；需要构建工具的阶段应完整安装。

| 目的 | npm | pnpm |
| --- | --- | --- |
| 添加运行依赖 | `npm install 包` | `pnpm add 包` |
| 添加开发依赖 | `npm install 包 -D` | `pnpm add 包 -D` |
| 更新范围内版本 | `npm update 包` | `pnpm update 包` |
| 删除声明并更新锁 | `npm uninstall 包` | `pnpm remove 包` |
| 按现有锁重建 | `npm ci` | `pnpm install --frozen-lockfile` |
| 运行项目脚本 | `npm run check` | `pnpm run check` |
| 调用本地命令 | `npm exec -- semver --version` | `pnpm exec semver --version` |
| 解释依赖来源 | `npm explain is-number` | `pnpm why is-number` |

表中“按锁重建”比较目标，不能据此假定两条命令清理目录、处理配置和缺锁时的所有细节相同；npm exec缺本地工具时也可能获取包。不要在同一项目混用两种安装命令来“比较速度”，应分别用独立副本和各自清单、锁、缓存条件比较。

## 故障与验收练习

冻结失败先检查当前目录、实际工具版本和清单差异；导入失败先查直接声明、包的exports和Node模块模式；链接失败先看文件系统和路径权限。删锁、复制别处node_modules或扩大hoist会掩盖原因。涉及安装脚本时按项目批准规则处理，生产依赖或开发依赖分类本身不决定脚本权限。

练习一：分别标出store、虚拟存储、直接入口和传递依赖入口，解释文件导入与目录链接的区别。练习二：保留一次未声明导入的失败，再直接声明并确认成功。练习三：解释冻结安装在缓存缺失时为何仍可能访问网络，以及为什么单项目使用pnpm不自动构成Monorepo。

验收提交版本、`list`与`why`输出、真实解析路径、冻结安装的哈希比较和一次清单冲突失败。能够说明依赖声明、版本解析、磁盘布局各负责什么后，再进入仓库组织与多包工作区。

2026-12-07本机以Node 24.18.0、临时目录中的pnpm 12.26.0实际执行了本课：未声明导入返回`MODULE_NOT_FOUND`与退出码1，直接声明后导入成功；冻结重建哈希不变，清单冲突返回`ERR_PNPM_OUTDATED_LOCKFILE`与退出码1。工程化工作台仍固定12.11.2，不能把本实验版本当成工作台升级指令。

[上一课](./44a-npm依赖管理.md) · [下一课](./45-Monorepo是什么.md) · [阶段目录](./index.md)
