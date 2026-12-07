---
title: Husky提交钩子：本地反馈、prepare与可绕过边界
description: 在独立Git练习仓库使用现代Husky初始化方式，观察提交前失败与CI门禁的责任区别。
track: engineering
stage: 04-测试与质量
order: 35
date: 2026-12-07
sources:
  - https://typicode.github.io/husky/get-started.html
  - https://typicode.github.io/husky/how-to.html
  - https://typicode.github.io/husky/troubleshoot.html
  - https://git-scm.com/docs/githooks
---

# Husky提交钩子：本地反馈、prepare与可绕过边界

## 从Git事件理解执行时机

前置是Git暂存区、npm脚本和进程退出码。Git在提交等事件附近执行约定钩子；`pre-commit`返回非零会中断这次提交。Husky帮助项目安装钩子入口并维护可版本管理的脚本，检查本身仍由脚本调用的工具完成。

把快速检查放在提交前，能缩短发现问题的时间；它不等于团队统一强制执行。开发者可以没有安装钩子、关闭钩子或使用Git跳过选项，因此中央仓库仍要通过CI运行同一检查。

## 创建隔离的Git练习仓库

这些命令只在博客仓库之外的新目录执行。现有工程化示例没有引入Husky，本课不修改主站Git设置，也不要求在学习仓库里实际提交。Node.js使用24，首次安装生成锁文件。

```sh
mkdir husky-lab
cd husky-lab
git init
npm init -y
npm pkg set private=true --json
npm install --save-dev --save-exact husky prettier
npm pkg set "scripts.format:check=prettier . --check"
npm pkg set "scripts.format=prettier . --write"
npx husky init
```

现代`husky init`会创建`.husky/pre-commit`并更新`package.json`中的`prepare`脚本，通常调用`husky`。检查实际文件差异，而不是再复制旧教程中的`husky install`、`husky add`或过时的初始化头。依据见[Get started](https://typicode.github.io/husky/get-started.html)。

`prepare`是npm生命周期入口，后续正常安装依赖时用于建立当前克隆的钩子。它不能替代首次初始化，也不会把任意下载ZIP自动变成Git仓库。没有`.git`的教学包与真实克隆有不同边界。

## 给钩子一个短而明确的检查

保存`.prettierrc.json`：

```json
{
  "singleQuote": true,
  "semi": false
}
```

保存`.prettierignore`，排除工具生成内容：

```text
node_modules/
dist/
coverage/
.husky/_/
```

将`.husky/pre-commit`的内容替换为：

```sh
npm run format:check
```

这个钩子只检查，不改写文件，也不把内容重新暂存。现代Husky管理其生成的`.husky/_`入口，业务检查写在受版本管理的`.husky/pre-commit`。不要编辑生成入口，把初始化细节复制进每个钩子。

再保存`hello.js`：

```js
export const message="hello"
```

在命令行执行相同的`npm run format:check`应先失败，证明工具自身可以运行。格式修复前，不需要靠反复尝试Git提交来定位基本配置问题。

## 观察提交被拒绝，再主动修复

下面的提交只发生在隔离练习仓库。如果Git尚未配置作者身份，按个人实际身份配置本仓库的`user.name`和`user.email`；不要照抄虚构身份或修改全局设置。

```sh
git add package.json package-lock.json .prettierrc.json .prettierignore hello.js .husky/pre-commit
git commit -m "practice: verify formatting hook"
npm run format
npm run format:check
git add package.json package-lock.json .prettierrc.json .prettierignore hello.js .husky/pre-commit
git commit -m "practice: add formatted files"
git status --short
```

预期第一次提交被格式检查阻止，格式修复并重新暂存后提交成功。若先出现作者身份错误，应先解决Git身份，再重复观察钩子错误，不能把另一层失败算成Husky成功拒绝了格式问题。

暂存区是本次提交的快照，工作区是当前磁盘内容。本例检查整个工作区，可能同时发现尚未暂存的格式问题；修复后必须重新`git add`，否则提交快照仍可能是旧内容。检查绿色也不能证明暂存区和工作区完全一致。

## 全量与暂存文件检查的取舍

小练习全量格式检查简单可解释。大型仓库可通过lint-staged等工具只检查暂存文件，但那需要额外的文件选择、部分暂存处理与路径转义策略。不要把`git diff`输出直接拼成不带转义的shell命令，带空格路径会产生错误。

钩子应保持反馈快且结果确定；长时间端到端测试通常更适合CI。Husky不是任务调度器，不能凭增加一个hook就获得构建缓存、远程执行或跨平台一致性。

## 绕过能力为什么要求CI重复检查

Git允许`git commit --no-verify`跳过特定本地钩子，Husky也支持`HUSKY=0`关闭执行。这些是工具能力，不是线上质量保证。CI必须直接执行`npm run format:check`等脚本，不能只执行`prepare`后假设提交已经被检查。见[How to](https://typicode.github.io/husky/how-to.html)与[Git hooks](https://git-scm.com/docs/githooks)。

在CI或只安装生产依赖的环境，可能需要按部署政策禁用Husky初始化；不能通过永远吞掉`prepare`失败掩盖开发安装损坏。开发克隆缺钩子先检查`git config --get core.hooksPath`、`prepare`是否执行和本地依赖是否齐全。

Windows钩子也由Git提供的shell执行，应使用POSIX兼容写法。交互终端可以找到npm而图形Git客户端找不到时，检查PATH和运行环境；不要把个人绝对Node路径提交给团队。详细排查见[故障说明](https://typicode.github.io/husky/troubleshoot.html)。

## 练习与验收

1. 记录错误格式导致提交失败、修复并重新暂存后提交成功的两个结果。
2. 比较暂存与工作区差异，解释全量检查为什么可能阻止一个只修改少量文件的提交。
3. 写出CI中应直接运行的命令，说明本地钩子被绕过后哪一层继续守住门禁。

验收保留锁文件、`prepare`、钩子内容和反例输出；不提交`node_modules`与生成的`.husky/_`。通过标准是理解Git事件、检查退出码和CI约束的连接，不是仅看到`.husky`目录。

[上一课](./34-Prettier代码格式化.md) · [下一课](./41-Vitest运行与配置.md) · [阶段目录](./index.md)
