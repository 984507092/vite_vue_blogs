---
title: "matplotlib绘图"
description: "Python 进阶：matplotlib绘图，含原资料示例、练习与排错线索。"
stage: "02-进阶"
source: "D:/study/小满zs/Python Agent/docs/进阶/11-常用第三方模块.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# matplotlib绘图

> **来源说明**：本页整理自用户提供的本地资料「进阶/11-常用第三方模块.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 10 页：[第三方库选型与requests](11-01-第三方库选型与requests.md) · [Pillow图片处理](11-02-Pillow图片处理.md) · [chardet编码检测](11-03-chardet编码检测.md) · [psutil系统信息](11-04-psutil系统信息.md) · [NumPy数值计算](11-05-NumPy数值计算.md) · [pandas表格数据](11-06-pandas表格数据.md) · [matplotlib绘图](11-07-matplotlib绘图.md) · [BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md) · [openpyxl表格读写](11-09-openpyxl表格读写.md) · [dotenv环境配置与库兼容](11-10-dotenv环境配置与库兼容.md)。所有正文均保留；本页对应原稿第 290–324 行。

## 本页跟学准备

**目标与概念**：理解“matplotlib绘图”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[pandas表格数据](11-06-pandas表格数据.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 本文解决什么问题：Python 的生态有几十万个包，真正需要熟悉的不到二十个；这篇教你怎么判断一个库值不值得用，并把日常最高频的十个库一次用顺。

前提：Windows 环境，Python 3.14.3，`py` 命令可用（`python` 是 2.7，不要直接用）。所有安装命令都要写在项目虚拟环境里，流程见 `06-虚拟环境与依赖管理.md`；本篇的安装命令统一写成 `py -m pip install`。

## 原稿知识点与操作

## 8. matplotlib：画图

安装：`py -m pip install matplotlib`

```python
import matplotlib
matplotlib.use("Agg")                   # 不弹窗，直接存文件
import matplotlib.pyplot as plt

plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei"]
plt.rcParams["axes.unicode_minus"] = False      # 负号正常显示

days = ["周一", "周二", "周三", "周四"]
sales = [120, 135, 90, 160]

fig, axes = plt.subplots(1, 2, figsize=(8, 3))
axes[0].plot(days, sales, marker="o")
axes[0].set_title("每日销量")
axes[1].bar(days, sales)
axes[1].set_title("销量对比")
fig.tight_layout()
fig.savefig("sales.png", dpi=150)
```

| API | 说明 |
|---|---|
| `plt.plot(x, y)` / `bar` / `scatter` | 折线 / 柱状 / 散点 |
| `set_title` / `set_xlabel` / `set_ylabel` | 标题与轴标签 |
| `plt.legend()` | 图例，需要给 `label=` |
| `plt.subplots(行, 列, figsize=)` | 一次创建多张子图 |
| `fig.savefig(path, dpi=)` | 保存图片 |
| `plt.rcParams["font.sans-serif"]` | 中文字体，解决「方框」 |

适用场景：趋势图、对比图、报表配图、数据初探。要交互式缩放改用 `plotly`；要出版级排版考虑 `seaborn`。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“matplotlib绘图”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[pandas表格数据](11-06-pandas表格数据.md)
- 下一知识点：[BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
