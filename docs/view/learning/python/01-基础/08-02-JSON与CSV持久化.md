---
title: "JSON与CSV持久化"
description: "Python 基础：JSON与CSV持久化，含原资料示例、练习与排错线索。"
stage: "01-基础"
source: "D:/study/小满zs/Python Agent/docs/基础/08-文件IO与数据格式.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# JSON与CSV持久化

> **来源说明**：本页整理自用户提供的本地资料「基础/08-文件IO与数据格式.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 2 页：[文件读写与路径](08-01-文件读写与路径.md) · [JSON与CSV持久化](08-02-JSON与CSV持久化.md)。所有正文均保留；本页对应原稿第 227–451 行。

## 本页跟学准备

**目标与概念**：理解“JSON与CSV持久化”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[文件读写与路径](08-01-文件读写与路径.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 这份文档解决什么问题：让程序把数据存到硬盘、下次还能读回来，掌握文本读写、路径处理、JSON 和 CSV，并亲手做一个用 JSON 文件保存数据的通讯录。

> 运行方式：示例默认在脚本所在目录创建文件，统一用 `py 08-demo.py` 运行。本机的 `python` 是 Python 2.7，不要用。

---

## 原稿知识点与操作

## 8. JSON

JSON 是互联网最通用的数据格式，本质是**字符串**。Python 对象和 JSON 的对应关系：

| Python | JSON | 注意 |
|---|---|---|
| `dict` | object `{}` | 键必须是字符串 |
| `list` / `tuple` | array `[]` | 元组读回来会变成列表 |
| `str` / `int` / `float` | string / number | — |
| `True` / `False` / `None` | `true` / `false` / `null` | — |

四个核心函数：

| 函数 | 方向 | 操作对象 |
|---|---|---|
| `json.dumps(obj)` | Python → JSON 字符串 | 字符串 |
| `json.loads(text)` | JSON 字符串 → Python | 字符串 |
| `json.dump(obj, f)` | Python → 文件 | 文件对象 |
| `json.load(f)` | 文件 → Python | 文件对象 |

```python
import json

data = {"name": "小明", "scores": [90, 95], "active": True, "note": None}

text = json.dumps(data, ensure_ascii=False, indent=2)
print(text)   # {"name": "小明", "scores": [90, 95], "active": true, "note": null}

print(json.loads(text)["name"])     # 小明

with open("user.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

with open("user.json", "r", encoding="utf-8") as f:
    loaded = json.load(f)

print(loaded["scores"])             # [90, 95]
```

- `ensure_ascii=False`：不然中文会变成 `\u5c0f\u660e`，人能看懂才方便检查
- `indent=2`：缩进 2 空格，文件可读；`sort_keys=True` 可以按键排序
- `json.dump` 必须配文本模式打开的文件，并指定 `encoding="utf-8"`

JSON 不能直接序列化 `set`、`datetime`、自定义对象，会报 `TypeError: Object of type ... is not JSON serializable`。先转成可序列化的类型（如 `list(dt.isoformat())`），或自己写转换函数。读取格式错误的 JSON 会抛 `json.JSONDecodeError`。

---

## 9. CSV

CSV 是逗号分隔的表格文本，用 Excel 能直接打开。Python 用标准库 `csv` 读写。

### 9.1 写入

```python
import csv

rows = [["name", "score"], ["小明", 90], ["小红", 95]]

with open("scores.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.writer(f)
    writer.writerows(rows)          # 批量写，writerow 写一行
```

`newline=""` **必须写**。Windows 上不写，`csv` 写出的 `\r\n` 会被再转换一次，结果每行之间多一个空行。

### 9.2 读取

```python
with open("scores.csv", "r", newline="", encoding="utf-8") as f:
    for row in csv.reader(f):
        print(row)      # ['name', 'score']、['小明', '90']
```

注意：读出来的每个字段都是**字符串**，`"90"` 不是 `90`，要计算得自己 `int()` 转换。

### 9.3 字典方式（推荐，字段名清晰）

```python
import csv

students = [
    {"name": "小明", "score": 90},
    {"name": "小红", "score": 95},
]

with open("students.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["name", "score"])
    writer.writeheader()                # 写表头
    writer.writerows(students)

with open("students.csv", "r", newline="", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        print(row["name"], row["score"])   # 小明 90
```

`DictReader` 把表头当成键，每一行是一个字典，字段多了也不用数下标。

给 Excel 用时，把 `encoding` 换成 `"utf-8-sig"`，它会带 BOM，Excel 打开中文不乱码。

---

## 10. 二进制文件

图片、音频不能用文本模式读写。文本模式会尝试按编码解码，二进制数据通常不是合法 UTF-8，直接报错。

```python
# 复制一张图片：分块读写，不一次性占满内存
with open("source.jpg", "rb") as src, open("copy.jpg", "wb") as dst:
    while chunk := src.read(1024 * 1024):   # 每次读 1MB
        dst.write(chunk)
```

更简单的复制用标准库：`shutil.copyfile("source.jpg", "copy.jpg")`。

二进制模式下 `read()` 返回 `bytes`，写入也必须给 `bytes`；`encoding` 参数不适用。

---

## 11. 小实战：JSON 通讯录

保存成 `contact_book.py`，运行 `py contact_book.py`。数据存在脚本同目录的 `contacts.json`，重启程序数据还在。

```python
import json
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent / "contacts.json"

def load_contacts():
    if not DATA_FILE.exists():
        return {}
    with DATA_FILE.open("r", encoding="utf-8") as f:
        return json.load(f)

def save_contacts(contacts):
    with DATA_FILE.open("w", encoding="utf-8") as f:
        json.dump(contacts, f, ensure_ascii=False, indent=2)

def add_contact(contacts, name, phone):
    contacts[name] = phone
    save_contacts(contacts)
    print(f"已添加：{name} -> {phone}")

def find_contact(contacts, name):
    phone = contacts.get(name)
    if phone is None:
        print(f"没有找到：{name}")
    else:
        print(f"{name}：{phone}")

def delete_contact(contacts, name):
    if contacts.pop(name, None) is None:
        print(f"没有找到：{name}")
    else:
        save_contacts(contacts)
        print(f"已删除：{name}")

def show_all(contacts):
    if not contacts:
        print("通讯录为空")
        return
    for name, phone in sorted(contacts.items()):
        print(f"{name}：{phone}")

def main():
    contacts = load_contacts()
    actions = {
        "1": lambda: add_contact(contacts, input("姓名：").strip(), input("电话：").strip()),
        "2": lambda: find_contact(contacts, input("姓名：").strip()),
        "3": lambda: delete_contact(contacts, input("姓名：").strip()),
        "4": lambda: show_all(contacts),
    }
    while True:
        print("\n1 添加  2 查找  3 删除  4 查看全部  5 退出")
        choice = input("请选择：").strip()
        if choice == "5":
            print("再见")
            break
        action = actions.get(choice)
        if action is None:
            print("无效选项")
        else:
            action()

if __name__ == "__main__":
    main()
```

选择 1 输入姓名和电话即可添加，选择 5 退出；此时 `contacts.json` 的内容是 `{"小明": "13800000000"}`。

设计要点：

- `DATA_FILE` 用 `__file__` 推导，数据文件和脚本在一起，不受启动目录影响
- 每次增删后立即 `save_contacts`，避免程序崩溃丢数据
- 用字典存「姓名 → 电话」，天然去重：同名再添加就是覆盖
- 读写都显式 `encoding="utf-8"`，`ensure_ascii=False` 让中文可读
- 所有逻辑拆成函数，`main()` 只负责菜单循环

---

## 12. 常见坑

1. **忘记 encoding**：Windows 默认 GBK，读 UTF-8 文件报 `UnicodeDecodeError`，写出来在别处乱码。始终写 `encoding="utf-8"`。
2. **`"w"` 模式清空文件**：打开即清空，无法撤销。要保留原内容用 `"a"`，要防覆盖用 `"x"`。
3. **读完后指针在末尾**：`f.read()` 后再 `f.read()` 得到空字符串，需要 `f.seek(0)`。
4. **相对路径依赖当前工作目录**：不是脚本目录。用 `Path(__file__).parent` 定位脚本附近文件。
5. **目录不存在直接写文件**：`FileNotFoundError`。先 `Path(dir).mkdir(parents=True, exist_ok=True)`。
6. **JSON 序列化失败**：`set`、`datetime`、自定义对象不能直接 `json.dump`，先转成列表/字符串。
7. **CSV 读取全是字符串**：`"90"` 要 `int()`；写 CSV 忘记 `newline=""` 会多空行。
8. **文本/二进制混用**：文本模式写 `bytes` 或二进制模式写 `str` 都会 `TypeError`。
9. **JSON 文件手写坏了**：多一个逗号就 `JSONDecodeError`，改动后用 `json.load` 验证。

---

## 13. 自测清单（6 题）

1. 写一个程序：把三行中文写进 `note.txt`（UTF-8），再读出来逐行打印，并统计行数。
2. 有一个大文本文件，用逐行迭代统计总行数、最长一行的长度，要求不把整个文件读进内存。
3. 用 `pathlib` 完成：创建 `data/logs` 目录，写入 `today.txt`，再列出 `data` 下所有 `.txt` 文件。
4. 把一个学生列表（姓名、年龄、成绩）保存成 `students.json`，要求中文不转义、缩进 2 空格；再读回来按成绩排序打印。
5. 用 `csv.DictWriter` 写一个成绩表，再用 `csv.DictReader` 读出来，计算平均分。注意读取到的分数是字符串。
6. 在通讯录实战的基础上加两个功能：修改电话、按姓名模糊搜索；并说明为什么增删后要立刻保存。

> 下一篇：[09-错误与异常.md](09-错误与异常.md) —— 程序出错时不再崩溃，能看懂报错并优雅处理。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“JSON与CSV持久化”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[文件读写与路径](08-01-文件读写与路径.md)
- 下一知识点：[错误与异常](09-错误与异常.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
