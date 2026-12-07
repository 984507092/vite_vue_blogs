---
title: "Git提交与分支"
description: "理解工作区、暂存区、提交图与分支引用，完成可审查的版本变更。"
track: fullstack
stage: "01-计算机与开发基础"
order: 2
date: 2026-12-07
sources:
  - "https://git-scm.com/book/en/v2/Git-Basics-Recording-Changes-to-the-Repository"
  - "https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell"
---

# Git提交与分支

<MechanismDiagram id="fullstack-git-three-areas" title="Git：文件内容、暂存快照与提交指针" />

**读图：** 工作区保存当前文件，git add 把选择的内容更新到暂存区，git commit 将暂存快照保存为新提交并移动当前分支指针。修改文件后若没有重新 add，这次修改不会进入下一次提交。分支是可移动引用，提交中的父关系形成历史图；merge 的结果还需要检查冲突和运行行为，不能把命令成功等同于语义正确。

## 目标与前置

Git 记录文件版本和版本之间的关系。安装 Git，先掌握当前目录与文件路径；以下仅操作一个新建练习仓库。目标是完成一次有意义的提交，开分支修改文件，再检查合并结果。提交应表达一次完整意图，便于审查、重现与回滚。

## 三个区域和一张图

工作区是正在编辑的文件；暂存区记录下一次提交准备收录的内容；提交保存快照、作者、说明和父提交。编辑文件后，最新内容不会自动进入暂存区，因此同一文件可以同时有“已暂存”和“未暂存”的变化。

提交由父关系连接成有向图。分支是指向某个提交的可移动引用，不是复制完整目录；HEAD 通常指向当前分支。提交后该分支前进，其他分支仍指向原处。提交编号能定位构建依据，而“我电脑的最新版”无法表达同样精确的状态。

## 做一个可审查的变更

以下为 PowerShell 命令，要求 Git 支持 init -b。在学习目录使用全新的 git-notes 名称。演示身份仅写入这个仓库，可替换为自己的信息。

~~~powershell
git init -b main git-notes
Set-Location -LiteralPath .\git-notes
git config user.name "Learner"
git config user.email "learner@example.test"
Set-Content README.md "# WorkspaceHub"
git add README.md
git diff --cached
git commit -m "docs: describe WorkspaceHub"
git switch -c docs/add-goal
Add-Content README.md "Team knowledge and tasks"
git add README.md
git commit -m "docs: add the project goal"
git switch main
git merge docs/add-goal
git log --oneline --graph --all
~~~

切回 main 时文件应只有标题；合并后出现目标。这里 main 没有额外提交，通常发生快进合并，main 直接前进到新提交。短编号随提交内容和时间改变，应核对说明与父关系。提交之前还应执行 git diff 观察未暂存变化，用 git diff --cached 审查即将进入提交的内容。

## 分支协作与故障处理

Git 无法判断代码符合不符合需求。提交前看 diff、运行相关检查，把不相关修改拆开，才能降低审查和回滚成本。切分支时未提交内容可能被保留，也可能因为覆盖风险被拒绝；先看 status，不要用强制操作消除提示。

两个分支修改相同位置可能冲突。标记表示 Git 无法自动选择结果，应阅读两侧意图、编辑最终内容，再暂存继续合并。机械地“全部保留”可能留下重复逻辑。已共享的错误提交通常通过 revert 创建反向提交，保留历史；reset 会移动引用，在共享分支上可能破坏其他人的工作基础。

仓库只记录已提交文件，不会自动保存数据库、对象存储和未跟踪配置。忽略规则应在首次提交前配置。密钥进入历史后，即使后来删除文件也仍需更换密钥；不能把“当前目录看不见”当作未泄漏的证据。

## 练习与验收

在两个分支修改 README 同一行，合并并手动解决冲突。展示干净的 status、可读日志与最终文件，说明工作区、暂存区和分支分别是什么。再用 revert 撤销一次变更，解释为什么撤销本身也是新提交。

## 官方参考

[记录变更](https://git-scm.com/book/en/v2/Git-Basics-Recording-Changes-to-the-Repository) 介绍暂存；[分支本质](https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell) 解释引用。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
