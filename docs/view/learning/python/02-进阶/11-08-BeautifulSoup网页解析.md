---
title: "BeautifulSoup网页解析"
description: "Python 进阶：BeautifulSoup网页解析，含原资料示例、练习与排错线索。"
stage: "02-进阶"
source: "D:/study/小满zs/Python Agent/docs/进阶/11-常用第三方模块.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# BeautifulSoup网页解析

> **来源说明**：本页整理自用户提供的本地资料「进阶/11-常用第三方模块.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 10 页：[第三方库选型与requests](11-01-第三方库选型与requests.md) · [Pillow图片处理](11-02-Pillow图片处理.md) · [chardet编码检测](11-03-chardet编码检测.md) · [psutil系统信息](11-04-psutil系统信息.md) · [NumPy数值计算](11-05-NumPy数值计算.md) · [pandas表格数据](11-06-pandas表格数据.md) · [matplotlib绘图](11-07-matplotlib绘图.md) · [BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md) · [openpyxl表格读写](11-09-openpyxl表格读写.md) · [dotenv环境配置与库兼容](11-10-dotenv环境配置与库兼容.md)。所有正文均保留；本页对应原稿第 325–357 行。

## 本页跟学准备

**目标与概念**：理解“BeautifulSoup网页解析”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[matplotlib绘图](11-07-matplotlib绘图.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 本文解决什么问题：Python 的生态有几十万个包，真正需要熟悉的不到二十个；这篇教你怎么判断一个库值不值得用，并把日常最高频的十个库一次用顺。

前提：Windows 环境，Python 3.14.3，`py` 命令可用（`python` 是 2.7，不要直接用）。所有安装命令都要写在项目虚拟环境里，流程见 `06-虚拟环境与依赖管理.md`；本篇的安装命令统一写成 `py -m pip install`。

## 原稿知识点与操作

## 9. beautifulsoup4 + lxml：解析 HTML

安装：`py -m pip install beautifulsoup4 lxml`

```python
from bs4 import BeautifulSoup

html_text = """
<div class="list">
  <a href="/a" class="item">第一课</a>
  <a href="/b" class="item">第二课</a>
  <span data-id="3">备注</span>
</div>
"""
soup = BeautifulSoup(html_text, "lxml")          # 也可用 "html.parser"
for a in soup.select("div.list a.item"):
    print(a.get_text(strip=True), a["href"])
print(soup.select_one("span").get("data-id"))    # 3
print(soup.find("a", class_="item")["href"])     # /a
```

| API | 说明 |
|---|---|
| `BeautifulSoup(html, "lxml")` | 解析器，`lxml` 快，`html.parser` 无需安装 |
| `soup.find("a", class_="x")` | 第一个匹配 |
| `soup.find_all("a", href=True)` | 所有匹配，可加属性条件 |
| `soup.select("div.list a")` / `select_one` | CSS 选择器 |
| `tag.get_text(strip=True)` | 取纯文本 |
| `tag["href"]` / `tag.get("href")` | 取属性，后者属性缺失不报错 |
| `tag.attrs` / `tag.parent` | 属性字典 / 父节点 |

适用场景：抓取静态页面、提取链接与表格、清洗富文本。JavaScript 渲染的页面它拿不到内容，需要换浏览器自动化或找接口。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“BeautifulSoup网页解析”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[matplotlib绘图](11-07-matplotlib绘图.md)
- 下一知识点：[openpyxl表格读写](11-09-openpyxl表格读写.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
