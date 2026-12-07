---
title: "Python环境与虚拟环境"
description: "辨认解释器、虚拟环境和依赖锁，建立可重复运行的 Python 服务环境。"
track: fullstack
stage: "04-后端服务开发"
order: 1
date: 2026-12-07
sources:
  - "https://docs.python.org/3/library/venv.html"
  - "https://docs.astral.sh/uv/concepts/projects/sync/"
---

# Python环境与虚拟环境

## 先把解释器与项目分开

本路线从 Python 开始，不要求先学 JavaScript、TypeScript 或 Node.js。前置是能打开终端、切换目录、理解文件路径；后续学习 HTTP 时再补网络基础。配套项目要求 Python 3.12 至 3.14，锁文件同时覆盖这些版本。本次验收分别使用 3.12.13 和 3.14.3，不应把机器上任意一个名叫 python 的命令当成正确环境。

解释器负责执行源码，虚拟环境保存某个项目自己的解释器入口与第三方包，锁文件记录确定的依赖版本和下载校验信息。三者解决不同问题：装了 Python 不代表装了 FastAPI；虚拟环境存在不代表依赖已经同步；只有版本范围也不能保证下次安装得到同一套包。

## 建立可检查的环境

先安装 Python 与 uv，uv 的安装方法以官方文档为准。Windows PowerShell 从仓库根目录执行下面的完整命令；示例目录独立于站点的 pnpm 工程。指定 3.12 时，uv 会选择或准备相应解释器，依赖只写入本项目的 `.venv`。

```powershell
Set-Location examples/fullstack-python-lab
py -0p
uv sync --locked --python 3.12
uv run --locked python -c "import sys, fastapi; print(sys.version.split()[0]); print(sys.executable); print(fastapi.__version__)"
```

预期解释器路径包含当前目录的 `.venv`，FastAPI 为锁定的 `0.128.0`。`--locked` 要求项目声明与锁文件一致，发现差异就报错，而不会悄悄更新锁。Linux 可以省略 Windows 专用的 `py -0p`，其余 uv 命令相同。不安装 uv 时可以用 `python3.12 -m venv .venv` 建环境，但仍需用项目选定的依赖管理流程安装，不能假定虚拟环境自带应用包。

## 激活只是便利

把下面内容保存为示例目录中的 `environment_check.py`，用 `uv run --locked python environment_check.py` 执行。它不修改数据库，也不需要教学 Token。

```python
import sys
from pathlib import Path
from importlib.metadata import version

print("python:", sys.version.split()[0])
print("executable:", Path(sys.executable))
print("isolated:", sys.prefix != sys.base_prefix)
for package in ("fastapi", "pydantic", "uvicorn", "pytest", "httpx"):
    print(package, version(package))
```

预期 `isolated: True`，并逐行输出五个包的版本。激活脚本只是修改当前终端的 PATH，方便把 `python` 指向环境；直接调用 `.venv\Scripts\python.exe` 或通过 uv 执行同样有效。PowerShell 若限制激活脚本，不必为此修改全机执行策略。`python -m pip` 比裸 pip 更容易确认包属于哪个解释器，不过本项目统一通过 uv 同步，避免两套工具轮流改环境。

## 常见失败与取舍

`ModuleNotFoundError` 常见于编辑器选择了另一个解释器，首先比较 `sys.executable`，不要重复全局安装。语法错误也可能来自旧版本，Windows 的 Python 启动器与 PATH 可以指向不同安装。项目内不要创建 `fastapi.py`、`typing.py`、`sqlite3.py`，这些文件会遮蔽同名库，使导入报错看似发生在框架内部。

`.venv` 是可重建产物，不适合提交；`pyproject.toml` 与 `uv.lock` 是复现依据，需要保留。升级依赖时有意更新锁、运行测试、检查破坏性变化，部署时再使用锁同步。锁定版本减少漂移，并不自动解决系统库差异、漏洞或不同平台行为，Python 小版本与操作系统仍应记录在验收结果中。

工作目录也会影响导入和相对文件路径。项目用包入口启动，避免从某个内部文件直接执行而破坏相对导入；配置中的相对数据库路径则明确从示例根目录解析。排查环境时，把执行命令、当前目录和解释器路径一起记录，比只截图一个包版本更容易复现问题。

## 练习与验收

分别在终端和编辑器运行检查脚本，确认解释器一致；再执行 `uv run --locked pytest -q`。能解释为什么环境目录可以删除重建、锁文件需要保留，并知道安装失败与业务测试失败的区别，才算完成环境准备。后续服务默认只监听回环地址，启动所需的两个教学 Token 在项目实战中设置。

## 官方参考

[Python venv](https://docs.python.org/3/library/venv.html) 说明环境机制；[uv 项目同步](https://docs.astral.sh/uv/concepts/projects/sync/) 说明锁定安装与更新。

[返回Python路线](./index.md) · [下一篇：变量容器与类型](./02-变量容器与类型.md)
