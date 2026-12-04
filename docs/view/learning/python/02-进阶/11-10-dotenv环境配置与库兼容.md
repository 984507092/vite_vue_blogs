---
title: "dotenv环境配置与库兼容"
description: "Python 进阶：dotenv环境配置与库兼容，含原资料示例、练习与排错线索。"
stage: "02-进阶"
source: "D:/study/小满zs/Python Agent/docs/进阶/11-常用第三方模块.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# dotenv环境配置与库兼容

> **来源说明**：本页整理自用户提供的本地资料「进阶/11-常用第三方模块.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 10 页：[第三方库选型与requests](11-01-第三方库选型与requests.md) · [Pillow图片处理](11-02-Pillow图片处理.md) · [chardet编码检测](11-03-chardet编码检测.md) · [psutil系统信息](11-04-psutil系统信息.md) · [NumPy数值计算](11-05-NumPy数值计算.md) · [pandas表格数据](11-06-pandas表格数据.md) · [matplotlib绘图](11-07-matplotlib绘图.md) · [BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md) · [openpyxl表格读写](11-09-openpyxl表格读写.md) · [dotenv环境配置与库兼容](11-10-dotenv环境配置与库兼容.md)。所有正文均保留；本页对应原稿第 395–478 行。

## 本页跟学准备

**目标与概念**：理解“dotenv环境配置与库兼容”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[openpyxl表格读写](11-09-openpyxl表格读写.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 本文解决什么问题：Python 的生态有几十万个包，真正需要熟悉的不到二十个；这篇教你怎么判断一个库值不值得用，并把日常最高频的十个库一次用顺。

前提：Windows 环境，Python 3.14.3，`py` 命令可用（`python` 是 2.7，不要直接用）。所有安装命令都要写在项目虚拟环境里，流程见 `06-虚拟环境与依赖管理.md`；本篇的安装命令统一写成 `py -m pip install`。

## 原稿知识点与操作

## 11. python-dotenv：读取 .env 配置

安装：`py -m pip install python-dotenv`

项目根目录放一个 `.env`（不要提交到 Git）：

```text
DB_HOST=127.0.0.1
DB_PORT=5432
DEBUG=true
```

```python
import os

from dotenv import load_dotenv

load_dotenv()                     # 读取当前目录的 .env，不覆盖已有环境变量
print(os.getenv("DB_HOST"))       # 127.0.0.1
print(os.getenv("DEBUG"))         # true，仍然是字符串
print(int(os.getenv("DB_PORT")) + 1)
```

| API | 说明 |
|---|---|
| `load_dotenv(path, override=False)` | 加载到环境变量，`override=True` 覆盖已有值 |
| `dotenv_values(path)` | 返回字典，不污染 `os.environ` |
| `find_dotenv()` | 向上查找 `.env` 的位置 |

适用场景：本地开发放数据库密码、API Key；生产环境仍应使用真正的环境变量或密钥管理服务。

## 12. 版本与兼容

- 项目必须锁版本：`py -m pip freeze > requirements.txt`，换机器用 `py -m pip install -r requirements.txt` 还原；只想锁直接依赖时，在 `pyproject.toml` 写范围，如 `requests>=2.32,<3`。
- 库不再维护的信号：一年以上没有 release、issue 无人回复、README 还写着只支持 Python 3.7、没有 CI、没有类型标注。
- 许可证要注意：MIT、BSD、Apache-2.0 宽松，商用基本没问题；GPL 要求衍生作品开源；AGPL 连网络服务也算分发。公司项目引入前先确认。
- 有 `py.typed` 的库才能被 mypy 正确检查；没有标注的库，类型检查器只能当 `Any` 处理。

## 13. 常见坑

**包名和导入名经常不一致**，安装看左边，代码写右边：

| `py -m pip install` | 代码里 `import` |
|---|---|
| `pillow` | `PIL` |
| `opencv-python` | `cv2` |
| `beautifulsoup4` | `bs4` |
| `python-dotenv` | `dotenv` |
| `scikit-learn` | `sklearn` |
| `PyYAML` | `yaml` |
| `python-dateutil` | `dateutil` |

- **装错解释器**：`pip install` 可能装进 Python 2.7 或另一个 3.x。永远用 `py -m pip install`，再 `py -c "import requests, sys; print(requests.__file__); print(sys.executable)"` 确认两个路径一致。
- **numpy 版本冲突**：报 `A module that was compiled using NumPy 1.x cannot be run in NumPy 2.x` 时，要么把 pandas、matplotlib 升到支持 NumPy 2 的版本，要么临时锁 `numpy<2`，不要只降 numpy 不管上层。
- **matplotlib 中文变方框**：设置 `font.sans-serif` 后仍不生效，删掉字体缓存 `~/.matplotlib/fontlist-*.json` 再运行。
- **`import PIL` 以为装错**：`PIL` 是 Pillow 的导入名，`PIL.__version__` 能正常打印就说明装对了。

## 14. 自测清单

1. 判断一个库是否值得用，列出四个指标，并说明在 PyPI 页面哪里看最近更新时间。
2. 用 `requests` 发一次带 `params` 的 GET 和一次带 `json` 的 POST，设置超时并调用 `raise_for_status`；说明 `Session` 解决了什么问题。
3. 用 Pillow 把一张图缩到宽 200 并保存为 JPEG，说明 `thumbnail` 与 `resize` 的区别。
4. 用 numpy 计算两个矩阵的逐元素乘积和矩阵乘法，说明 `*` 与 `@` 的区别，以及广播成立的条件。
5. 用 pandas 读一个 CSV，按某列分组求均值，把缺失值填 0 后另存新文件。
6. 用 `beautifulsoup4` + `lxml` 提取页面所有链接文字，并解释为什么安装的是 `beautifulsoup4` 而导入的是 `bs4`。

小练习：用 `requests` 抓取 `https://example.com`，用 `bs4` 提取所有链接标题，用 pandas 存成 CSV。

```python
import pandas as pd
import requests
from bs4 import BeautifulSoup

resp = requests.get("https://example.com", timeout=10)
resp.raise_for_status()
soup = BeautifulSoup(resp.text, "lxml")
titles = [a.get_text(strip=True) for a in soup.select("a")]

pd.DataFrame({"标题": titles}).to_csv("titles.csv", index=False, encoding="utf-8-sig")
print("共", len(titles), "条")
```

> 上一篇：`10-常用内建模块.md` —— 能不装包就先翻标准库。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“dotenv环境配置与库兼容”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[openpyxl表格读写](11-09-openpyxl表格读写.md)
- 下一知识点：[IO 编程](12-IO编程.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
