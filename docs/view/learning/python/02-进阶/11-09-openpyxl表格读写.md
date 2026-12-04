---
title: "openpyxl表格读写"
description: "Python 进阶：openpyxl表格读写，含原资料示例、练习与排错线索。"
stage: "02-进阶"
source: "D:/study/小满zs/Python Agent/docs/进阶/11-常用第三方模块.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# openpyxl表格读写

> **来源说明**：本页整理自用户提供的本地资料「进阶/11-常用第三方模块.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 10 页：[第三方库选型与requests](11-01-第三方库选型与requests.md) · [Pillow图片处理](11-02-Pillow图片处理.md) · [chardet编码检测](11-03-chardet编码检测.md) · [psutil系统信息](11-04-psutil系统信息.md) · [NumPy数值计算](11-05-NumPy数值计算.md) · [pandas表格数据](11-06-pandas表格数据.md) · [matplotlib绘图](11-07-matplotlib绘图.md) · [BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md) · [openpyxl表格读写](11-09-openpyxl表格读写.md) · [dotenv环境配置与库兼容](11-10-dotenv环境配置与库兼容.md)。所有正文均保留；本页对应原稿第 358–394 行。

## 本页跟学准备

**目标与概念**：理解“openpyxl表格读写”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 本文解决什么问题：Python 的生态有几十万个包，真正需要熟悉的不到二十个；这篇教你怎么判断一个库值不值得用，并把日常最高频的十个库一次用顺。

前提：Windows 环境，Python 3.14.3，`py` 命令可用（`python` 是 2.7，不要直接用）。所有安装命令都要写在项目虚拟环境里，流程见 `06-虚拟环境与依赖管理.md`；本篇的安装命令统一写成 `py -m pip install`。

## 原稿知识点与操作

## 10. openpyxl：读写 Excel

安装：`py -m pip install openpyxl`

```python
from openpyxl import Workbook, load_workbook

wb = Workbook()
ws = wb.active
ws.title = "成绩"
ws.append(["姓名", "科目", "分数"])      # 追加一行
ws.append(["小明", "数学", 95])
ws["D1"] = "备注"
ws["D2"] = "=C2+5"                       # 写入公式
wb.save("scores.xlsx")

wb = load_workbook("scores.xlsx")
ws = wb["成绩"]
print(ws.max_row, ws.max_column)          # 2 4
for row in ws.iter_rows(min_row=2, values_only=True):
    print(row)                            # ('小明', '数学', 95, '=C2+5')
print(ws["B2"].value, ws["D2"].value)     # 数学 =C2+5
```

| API | 说明 |
|---|---|
| `Workbook()` / `wb.active` | 新建工作簿 / 活动工作表 |
| `wb["表名"]` / `wb.create_sheet("表名")` | 取 / 建工作表 |
| `ws.append(list)` | 在末尾追加一行 |
| `ws["A1"]` / `ws.cell(row=1, column=2)` | 按坐标取单元格 |
| `ws.iter_rows(values_only=True)` | 逐行读取，只要值 |
| `ws.max_row` / `max_column` | 已用行数 / 列数 |
| `load_workbook(path, data_only=True)` | 读公式的缓存结果而不是公式串 |
| `load_workbook(path, read_only=True)` | 超大文件只读模式，省内存 |

适用场景：生成报表、批量填写模板、把数据库结果导出成 Excel。只处理 `.xlsx`；老的 `.xls` 需要 `xlrd`。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“openpyxl表格读写”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md)
- 下一知识点：[dotenv环境配置与库兼容](11-10-dotenv环境配置与库兼容.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
