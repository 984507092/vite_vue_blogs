---
title: "HTML与XML解析和验收"
description: "Python 进阶：HTML与XML解析和验收，含原资料示例、练习与排错线索。"
stage: "02-进阶"
source: "D:/study/小满zs/Python Agent/docs/进阶/10-常用内建模块.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# HTML与XML解析和验收

> **来源说明**：本页整理自用户提供的本地资料「进阶/10-常用内建模块.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 5 页：[编码与二进制结构](10-01-编码与二进制结构.md) · [摘要认证与安全随机数](10-02-摘要认证与安全随机数.md) · [上下文管理器](10-03-上下文管理器.md) · [urllib请求](10-04-urllib请求.md) · [HTML与XML解析和验收](10-05-HTML与XML解析和验收.md)。所有正文均保留；本页对应原稿第 322–477 行。

## 本页跟学准备

**目标与概念**：理解“HTML与XML解析和验收”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[urllib请求](10-04-urllib请求.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 本文解决什么问题：脚本里那些「二进制怎么传、协议怎么解、密码怎么存、URL 怎么拼」的杂活，标准库其实都有答案，只是散在十几个模块里没人系统讲过。

前提：Windows 环境，Python 3.14.3，`py` 命令可用（`python` 是 2.7，不要直接用）。`05-常用标准库.md` 讲过 `datetime`、`collections`、`itertools`、`functools`、`pathlib`、`re`，也顺带提过 `hashlib` 和 `secrets`；本篇补齐其余高频模块，并把 `hashlib`、`secrets` 讲到能用于生产。字节与十六进制的基础见 [10-进制与位运算](../01-基础/10-进制与位运算.md)。

## 原稿知识点与操作

## 8. html：转义与反转义
**解决什么问题**：用户输入直接拼进 HTML，浏览器会把 `<script>` 当代码执行，这就是 XSS。转义把 `<`、`>`、`&`、引号换成 HTML 实体，浏览器只显示字符、不执行标签。

| API | 说明 |
|---|---|
| `html.escape(s, quote=True)` | 转义 `& < > " '`，`quote=False` 保留引号 |
| `html.unescape(s)` | 实体还原成字符 |

```python
import html

user_input = '<script>alert("xss")</script>'
safe = html.escape(user_input)
print(safe)          # &lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;
print(f"<p>用户留言：{safe}</p>")
print(html.unescape(safe))     # <script>alert("xss")</script>
```

**坑**
- 只对 HTML 文本上下文有效；拼进属性、`href`、JavaScript 仍可能出现 `javascript:` 协议。
- 转义后不要再 `unescape` 回原文再拼页面，等于没转义。
- 用 Jinja2 时默认自动转义，不要关掉 `autoescape` 再手动拼字符串。
- `unescape` 只用于展示已转义内容，不要对用户输入反复解码。

## 9. xml.etree.ElementTree：读写 XML
**解决什么问题**：配置文件、老式 SOAP 接口、Office 文档内部都是 XML。标准库的 `ElementTree` 能解析、遍历、生成，处理几 MB 文件足够，不必为此时安装 `lxml`。

| API | 说明 |
|---|---|
| `ET.fromstring(text)` / `ET.parse(path).getroot()` | 从字符串 / 文件解析 |
| `root.find("book")` / `findall("book")` | 第一个 / 所有匹配子节点 |
| `root.findtext("title")` / `root.iter("author")` | 直接取文本 / 深度遍历 |
| `el.get("id")` / `el.attrib` | 取属性 |
| `ET.Element` / `ET.SubElement` | 创建节点 |
| `ET.indent(root)` / `ET.tostring(root, encoding="unicode")` | 缩进 / 转字符串 |
| `tree.write(path, encoding="utf-8", xml_declaration=True)` | 写入文件 |

```python
import xml.etree.ElementTree as ET

xml_text = """<library>
  <book id="1" price="59.8"><title>Python 入门</title><author>小明</author></book>
  <book id="2" price="89.0"><title>Python 进阶</title><author>小红</author></book>
</library>"""

root = ET.fromstring(xml_text)
for book in root.findall("book"):
    print(book.get("id"), book.findtext("title"), book.get("price"))
# 1 Python 入门 59.8
# 2 Python 进阶 89.0
for author in root.iter("author"):
    print("作者：", author.text)

new_root = ET.Element("books")
book = ET.SubElement(new_root, "book", {"id": "3"})
ET.SubElement(book, "title").text = "Python 实战"
ET.indent(new_root)
print(ET.tostring(new_root, encoding="unicode"))
```

**坑**
- 带命名空间的标签会变成 `{uri}tag`，直接 `find("book")` 找不到，要用 `find("ns:book", {"ns": "http://..."})`。
- `find` 只支持有限路径语法，复杂查询用 `iter` 或 `lxml` 的 XPath；上百 MB 的 XML 用 `iterparse` 增量处理。
- 解析不可信 XML 有实体膨胀风险，生产环境用 `defusedxml`。

## 10. html.parser：标准库解析 HTML
**解决什么问题**：不想装 BeautifulSoup 时，标准库的 `HTMLParser` 可以按事件回调提取标签和文本，适合结构简单、规则固定的页面，比如从模板生成的报表。

| 方法 | 触发时机 |
|---|---|
| `handle_starttag(tag, attrs)` | 开始标签，`attrs` 是 `(名, 值)` 列表 |
| `handle_endtag(tag)` | 结束标签 |
| `handle_data(data)` | 文本 |
| `handle_entityref(name)` / `handle_charref(name)` | 实体引用 |
| `feed(data)` / `close()` | 喂入内容 / 结束解析 |

```python
from html.parser import HTMLParser


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self._href = None

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self._href = dict(attrs).get("href")

    def handle_data(self, data):
        if self._href is not None and data.strip():
            self.links.append((self._href, data.strip()))

    def handle_endtag(self, tag):
        if tag == "a":
            self._href = None


parser = LinkParser()
parser.feed('<p>教程：<a href="/a">第一课</a> 和 <a href="/b">第二课</a></p>')
print(parser.links)     # [('/a', '第一课'), ('/b', '第二课')]
```

**坑**
- `handle_data` 可能被调用多次（文本被标签或注释截断），需要自己拼接。
- 属性值可能为 `None`，如 `<input disabled>`，取值前先判断。
- 默认 `convert_charrefs=True`，`&amp;` 已自动转成 `&`，`handle_entityref` 不触发。
- 不规范 HTML 的解析结果可能和浏览器不一致，复杂页面用 `beautifulsoup4` + `lxml`（见 `11-常用第三方模块.md`）。

## 11. tempfile 与 shutil（简要）
**解决什么问题**：程序要生成中间文件、临时目录又不能污染工作目录；复制、移动、删除目录、查磁盘空间也需要可靠实现。`tempfile` 管「用完自动清理的临时东西」，`shutil` 管「文件与目录的高级操作」。

| API | 说明 |
|---|---|
| `tempfile.TemporaryDirectory()` | 临时目录，`with` 退出递归删除 |
| `tempfile.TemporaryFile()` / `NamedTemporaryFile()` | 临时文件 / 有文件名的临时文件 |
| `tempfile.gettempdir()` | 系统临时目录路径 |
| `shutil.copy` / `copy2` | 复制文件，`copy2` 保留元数据 |
| `shutil.copytree` / `rmtree` / `move` | 复制 / 删除目录，移动或重命名 |
| `shutil.which` / `disk_usage` / `make_archive` | 查可执行文件 / 磁盘 / 打包 |

```python
import shutil
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as tmp:
    src = Path(tmp) / "a.txt"
    src.write_text("临时内容", encoding="utf-8")
    dst = Path(tmp) / "copy.txt"
    shutil.copy(src, dst)
    print(dst.read_text(encoding="utf-8"))   # 临时内容
print(src.exists())                          # False，目录已清理

print(tempfile.gettempdir())
print(f"{shutil.disk_usage('.').free / 1024 ** 3:.1f} GB 可用")
print(shutil.which("py"))
```

**坑**
- Windows 上 `NamedTemporaryFile(delete=True)` 打开期间，别的进程无法再打开同一个文件；要共享就先关闭或 `delete=False` 后自己删。
- `TemporaryDirectory` 一定要用 `with`，否则异常时目录残留；`shutil.rmtree` 不可恢复，路径不要直接拼用户输入。
- 文件读写、目录遍历、CSV/JSON 转换的细节见 [08-文件IO与数据格式](../01-基础/08-01-文件读写与路径.md)。

## 12. 自测清单

1. 把一段中文编码成 base64 再解回原文，解释为什么 base64 比原始字节长约三分之一、十六进制约两倍。
2. 用 `struct` 定义 `>2sBBI` 协议头，打包再解包；把 `>` 改成 `<` 结果如何，为什么必须显式写字节序。
3. 用分块方式计算文件 SHA-256，再用 `hashlib.file_digest` 算一遍，确认一致；说明为什么不能用文本模式。
4. 用 `secrets` 生成盐做加盐 SHA-256；再用 `hmac` 给消息签名并验证，把 `compare_digest` 换成 `==` 有什么风险。
5. 用 `@contextmanager` 写计时器，要求函数抛异常时也输出耗时；再用 `redirect_stdout` 把 `print` 收进字符串。
6. 用 `urllib` 发 GET 和 POST，解释 `urlencode` 与 `quote` 的区别；再用 `ElementTree` 生成一段带属性的 XML。

> 下一篇：`11-常用第三方模块.md` —— 知道有哪些库、怎么评估、怎么用最常见的那几个。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“HTML与XML解析和验收”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[urllib请求](10-04-urllib请求.md)
- 下一知识点：[第三方库选型与requests](11-01-第三方库选型与requests.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
