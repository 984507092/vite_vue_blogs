---
title: npm依赖管理：清单、锁文件与可复现安装
description: 从版本范围、依赖图与磁盘布局出发，实际观察npm安装、冻结重建、本地命令和开发生产依赖的边界。
track: engineering
stage: 05-Monorepo
order: 44.1
date: 2026-12-07
sources:
  - https://docs.npmjs.com/cli/v12/configuring-npm/package-json/
  - https://docs.npmjs.com/cli/v12/configuring-npm/package-lock-json/
  - https://docs.npmjs.com/cli/v12/commands/npm-install/
  - https://docs.npmjs.com/cli/v12/commands/npm-ci/
  - https://docs.npmjs.com/cli/v12/using-npm/scripts/
  - https://github.com/npm/node-semver#ranges
---

# npm依赖管理：清单、锁文件与可复现安装

## 目标与实验边界

前置是会运行Node和终端命令。完成本课后，应能解释一次安装为什么得到这些版本、为什么“我这里能导入”不代表声明完整，以及CI怎样重建依赖。先学单项目依赖管理，再进入[Monorepo](./45-Monorepo是什么.md)，不会把包管理器和仓库组织方式混为一谈。

**实验只在新建临时目录执行。** 博客主站现有`pnpm-lock.yaml`，还保留了`yarn.lock`，根清单没有固定`packageManager`；这不表示应在根目录再生成npm锁。`examples/vue-workbench`等独立示例自带`package-lock.json`，工程化工作台则固定Node 24与pnpm 12.11.2。各自按README、清单和锁安装，本课不迁移任何现有项目。

命令按PowerShell编写，使用已安装的Node与npm；先记录`node --version`、`npm --version`。本课核对的是npm 12官方文档；旧版本的锁格式、peer依赖与配置行为可能不同，团队应约定工具版本。

## 清单表达意图，锁记录一次解析结果

`package.json`声明包身份、脚本、直接依赖及其可接受范围；`package-lock.json`记录解析出的具体依赖树、来源和完整性等信息。直接依赖是自己使用的包，传递依赖是它进一步需要的包，两者都要参与安装。

比如应用声明`is-odd@3.0.1`，它再依赖`is-number@^6.0.0`。即使直接依赖写了精确版本，传递依赖仍可能有范围，所以`--save-exact`不能代替锁文件。应一起审查并提交清单和锁，`node_modules`由安装重建，不手工改锁里的版本来“修复”安装。

| 范围 | 接受的稳定版本范围 |
| --- | --- |
| `1.2.3` | 只接受`1.2.3` |
| `^1.2.3` | `>=1.2.3 <2.0.0` |
| `~1.2.3` | `>=1.2.3 <1.3.0` |
| `^0.2.3` | `>=0.2.3 <0.3.0` |
| `^0.0.3` | `>=0.0.3 <0.0.4` |

`MAJOR.MINOR.PATCH`分别表达不兼容修改、兼容功能和兼容修复的发布约定，不能代替实际回归测试；预发布版本还有单独的范围匹配规则。范围说明“允许什么”，锁说明“本次选了什么”，注册表的`latest`标签也不等于当前锁定版本。

## 完整实验：安装并解释依赖图

下面创建随机目录，避免覆盖练习或从博客的`node_modules`借到包。前四行只准备实验位置，后面的安装均发生在该目录。

```powershell
$npmLab = Join-Path ([System.IO.Path]::GetTempPath()) ('npm-deps-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $npmLab | Out-Null
Set-Location -LiteralPath $npmLab
Get-Location
node --version
npm --version
npm init -y
npm install is-odd@3.0.1 --save-exact
npm install semver@7.7.2 --save-dev --save-exact
npm pkg set 'scripts.check=semver 1.2.3 -r "^1.0.0"'
npm ls --all
npm explain is-number
node -p "require('is-odd')(3)"
npm run check
```

预期清单中`dependencies`有`is-odd: 3.0.1`，`devDependencies`有`semver: 7.7.2`，并生成`package-lock.json`。`npm ls --all`显示`is-odd → is-number@6.0.0`；`npm explain`解释它为什么被安装。最后两项分别输出`true`和匹配到的`1.2.3`，安装摘要中的耗时和包数量不作为验收条件。

逻辑图是“谁依赖谁”；磁盘布局是“文件放哪里”。npm默认hoisted安装会尽量提升和复用可兼容依赖，不兼容版本仍可能嵌套。下图是本实验常见布局，不能从扁平目录推导所有包都互相依赖。

```text
声明图：app ──> is-odd@3.0.1 ──> is-number@6.0.0
          └──> semver@7.7.2（开发工具）
磁盘上：node_modules/is-odd
        node_modules/is-number
        node_modules/semver
        node_modules/.bin/semver（Windows另有命令包装文件）
```

试运行`node -p "require.resolve('is-number')"`，默认提升布局下可能成功，但应用并未声明它，这就是常说的幽灵依赖。上游升级、换安装策略或只打包本项目时可能失效；代码直接使用的包应直接声明，再用`npm ls`与实际导入核对。

## install与ci各负责什么

`npm install`用于日常安装与有意变更依赖。无参数安装时，若锁中版本仍满足清单范围，会复用锁；不满足时可重新解析并更新锁。它不是“每次都自动升级全部包”。`npm install 包@范围`修改声明，`npm update`用于请求范围内更新，两者的锁差异都应审查。

`npm ci`要求已有与清单一致的锁，只安装整个项目；已有`node_modules`会先被移除，它不写清单或锁。它适合CI和干净重建，也可能需要下载缓存中没有的文件。若生成锁时使用了会改变依赖树的配置，CI也要使用一致配置，不能靠删锁绕过错误。

```powershell
$npmLockHash = (Get-FileHash -LiteralPath package-lock.json).Hash
npm ci
npm run check
(Get-FileHash -LiteralPath package-lock.json).Hash -eq $npmLockHash
```

预期脚本仍输出`1.2.3`，最后输出`True`。这证明当前条件下按锁重建且锁未改变；操作系统、CPU、可选依赖、原生构建和生命周期脚本仍会影响安装产物，不承诺各平台目录逐字节一致。

再故意制造一次失败，验证CI能发现清单与锁不一致：

```powershell
npm pkg set dependencies.is-odd=2.0.0
npm ci
$LASTEXITCODE
npm pkg set dependencies.is-odd=3.0.1
npm ci
```

中间的`npm ci`应以非零退出码拒绝安装；恢复清单后重建成功。若退出码为零，先确认当前路径、实际清单和锁，再判断是否复现了预期输入。真实业务要有意修改依赖时，应运行普通安装更新锁并审查，而不是长期让清单与锁互相矛盾。

## 开发依赖、生产依赖与本地命令

`dependencies`用于包的运行或消费所需依赖，`devDependencies`用于开发、测试和构建。二者描述用途，不代表代码是否可信。部署Node服务时运行库通常必须保留；构建前端静态产物时，构建阶段仍需Vite等工具，不能在构建前省略开发依赖。静态文件服务器最终需要哪些包，应按交付产物判断。

`npm run check`会把本项目的`node_modules/.bin`加入脚本的`PATH`，因此能找到本地semver。无需全局安装同名工具，也不要把全局工具的成功误判为项目可重建。通过`npm run 脚本 -- 参数`传入脚本参数；`npx`或`npm exec`在缺包时可能下载执行，不能当成“已安装”的证据。

```powershell
npm ci --omit=dev
Test-Path -LiteralPath node_modules/semver
node -p "require('is-odd')(3)"
npm ci
npm run check
```

预期semver目录检查为`False`，业务调用仍是`true`；最后完整重建恢复开发工具。`--omit=dev`改变磁盘安装集合，锁仍保留开发依赖的解析信息；不要把“未安装”理解为从清单或锁删除。若误在此时执行开发脚本失败，先检查是否省略了工具，再检查本地命令和PATH。

## 故障定位与练习

| 现象 | 优先检查 |
| --- | --- |
| `npm ci`缺锁或报告清单不同步 | 路径、是否提交锁、有意变更是否已正常安装并审查 |
| peer依赖冲突 | 消费者和插件的兼容版本；不要直接把忽略冲突当成修复 |
| 本地可运行、CI缺命令 | 工具是否声明、是否省略dev依赖、工具版本和安装配置 |
| 下载或完整性失败 | 注册表与网络、锁中来源、缓存校验；保留错误再缩小范围 |

练习一：把`^0.2.3`和`~1.2.3`各写成上下界，说明为什么锁内版本仍满足范围时不必更新。练习二：在实验副本把semver从开发依赖改为业务依赖，观察清单、锁与`--omit=dev`的差异。练习三：指出应用直接导入is-number时应该补充什么声明。

验收提交Node/npm版本、依赖树、`npm explain`结果、冻结重建的哈希比较与一次清单冲突的非零退出码，并解释每项证据说明什么。下一课用相同的小依赖观察pnpm如何改变磁盘布局与解析边界。

2026-12-07本机以Node 24.18.0、npm 12.2.0实际执行了上述主线：脚本输出`1.2.3`，冻结重建哈希不变，清单冲突返回`EUSAGE`与退出码1，生产安装省略semver后业务调用仍返回`true`。这是小型单项目实验的结果，不代表博客或其他示例已经换用npm。

[上一阶段](../04-测试与质量/index.md) · [下一课](./44b-pnpm依赖管理.md) · [阶段目录](./index.md)
