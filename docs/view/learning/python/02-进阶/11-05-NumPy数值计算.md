---
title: "NumPy数值计算"
description: "Python 进阶：NumPy数值计算，含原资料示例、练习与排错线索。"
stage: "02-进阶"
source: "D:/study/小满zs/Python Agent/docs/进阶/11-常用第三方模块.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# NumPy数值计算

> **来源说明**：本页整理自用户提供的本地资料「进阶/11-常用第三方模块.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 10 页：[第三方库选型与requests](11-01-第三方库选型与requests.md) · [Pillow图片处理](11-02-Pillow图片处理.md) · [chardet编码检测](11-03-chardet编码检测.md) · [psutil系统信息](11-04-psutil系统信息.md) · [NumPy数值计算](11-05-NumPy数值计算.md) · [pandas表格数据](11-06-pandas表格数据.md) · [matplotlib绘图](11-07-matplotlib绘图.md) · [BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md) · [openpyxl表格读写](11-09-openpyxl表格读写.md) · [dotenv环境配置与库兼容](11-10-dotenv环境配置与库兼容.md)。所有正文均保留；本页对应原稿第 204–247 行。

## 本页跟学准备

**目标与概念**：理解“NumPy数值计算”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[psutil系统信息](11-04-psutil系统信息.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 本文解决什么问题：Python 的生态有几十万个包，真正需要熟悉的不到二十个；这篇教你怎么判断一个库值不值得用，并把日常最高频的十个库一次用顺。

前提：Windows 环境，Python 3.14.3，`py` 命令可用（`python` 是 2.7，不要直接用）。所有安装命令都要写在项目虚拟环境里，流程见 `06-虚拟环境与依赖管理.md`；本篇的安装命令统一写成 `py -m pip install`。

## 原稿知识点与操作

## 6. numpy：数值计算

安装：`py -m pip install numpy`

```python
import time

import numpy as np

a = np.array([[1, 2, 3], [4, 5, 6]])
print(a.shape, a.dtype)                # (2, 3) int64
print(a.sum(), a.sum(axis=0))          # 21 [5 7 9]，axis=0 按列
print(a * 2 + 1)                       # 逐元素运算，不用写循环
print(a.mean())                        # 3.5

b = np.arange(6).reshape(2, 3)
print(a + b)                           # 同形状逐元素相加
print(a + np.array([10, 20, 30]))      # 广播：每行加同一个向量
print((a @ a.T).shape)                 # (2, 2)，@ 是矩阵乘法

data = list(range(200_000))
start = time.perf_counter()
squares = [x * x for x in data]
print(f"列表推导 {time.perf_counter() - start:.4f}s")

arr = np.arange(200_000)
start = time.perf_counter()
squares = arr * arr
print(f"numpy {time.perf_counter() - start:.4f}s")
```

| API | 说明 |
|---|---|
| `np.array(list)` / `np.arange(n)` | 从列表创建 / 等差序列 |
| `np.zeros` / `ones` / `linspace` | 全零 / 全一 / 等分区间 |
| `.shape` / `.reshape` / `.T` | 形状 / 变形 / 转置 |
| `.dtype` / `.astype(type)` | 元素类型 / 类型转换 |
| `.sum/.mean/.max/.min(axis=)` | 聚合，`axis=0` 按列，`axis=1` 按行 |
| `a + b` / `a * b` | 逐元素运算（不是矩阵乘法） |
| `a @ b` / `np.dot(a, b)` | 矩阵乘法 |
| `a[a > 3]` | 布尔索引，取满足条件的元素 |

适用场景：批量数值运算、图像矩阵、机器学习预处理、替换慢的 `for` 循环。广播规则：从最后一维往前对齐，维度相等或其中一个为 1 才能运算。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“NumPy数值计算”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[psutil系统信息](11-04-psutil系统信息.md)
- 下一知识点：[pandas表格数据](11-06-pandas表格数据.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
