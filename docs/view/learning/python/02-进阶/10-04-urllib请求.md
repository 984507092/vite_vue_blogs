---
title: "urllib请求"
description: "Python 进阶：urllib请求，含原资料示例、练习与排错线索。"
stage: "02-进阶"
source: "D:/study/小满zs/Python Agent/docs/进阶/10-常用内建模块.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# urllib请求

> **来源说明**：本页整理自用户提供的本地资料「进阶/10-常用内建模块.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 5 页：[编码与二进制结构](10-01-编码与二进制结构.md) · [摘要认证与安全随机数](10-02-摘要认证与安全随机数.md) · [上下文管理器](10-03-上下文管理器.md) · [urllib请求](10-04-urllib请求.md) · [HTML与XML解析和验收](10-05-HTML与XML解析和验收.md)。所有正文均保留；本页对应原稿第 250–321 行。

## 本页跟学准备

**目标与概念**：理解“urllib请求”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[上下文管理器](10-03-上下文管理器.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 本文解决什么问题：脚本里那些「二进制怎么传、协议怎么解、密码怎么存、URL 怎么拼」的杂活，标准库其实都有答案，只是散在十几个模块里没人系统讲过。

前提：Windows 环境，Python 3.14.3，`py` 命令可用（`python` 是 2.7，不要直接用）。`05-常用标准库.md` 讲过 `datetime`、`collections`、`itertools`、`functools`、`pathlib`、`re`，也顺带提过 `hashlib` 和 `secrets`；本篇补齐其余高频模块，并把 `hashlib`、`secrets` 讲到能用于生产。字节与十六进制的基础见 [10-进制与位运算](../01-基础/10-进制与位运算.md)。

## 原稿知识点与操作

## 7. urllib：标准库发 HTTP 请求
**解决什么问题**：不能装第三方包的环境、只发一个请求的小脚本、内网工具，标准库就够了。`urllib` 分三块：`request` 发请求、`parse` 拼 URL、`error` 定义异常，缺点是比 `requests` 啰嗦。

| API | 说明 |
|---|---|
| `parse.urlencode(dict, doseq=True)` | 字典转查询字符串，列表要 `doseq` |
| `parse.quote(s)` / `unquote(s)` | 单个值百分号转义 / 反转义 |
| `parse.urlsplit(url)` / `urlparse(url)` | 拆 URL，前者 5 段，后者 6 段 |
| `request.urlopen(url, data=None, timeout=5)` | 发请求，返回响应对象 |
| `request.Request(url, data=..., headers=..., method=...)` | 构造更完整的请求 |
| `error.HTTPError` / `error.URLError` | 4xx/5xx 与网络错误 |

下面示例启动一个本地 HTTP 服务，不依赖外网，复制即可运行：

```python
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib import parse, request


class Handler(BaseHTTPRequestHandler):
    def _reply(self, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._reply({"method": "GET", "query": parse.parse_qs(parse.urlsplit(self.path).query)})

    def do_POST(self):
        raw = self.rfile.read(int(self.headers["Content-Length"]))
        self._reply({"method": "POST", "body": raw.decode("utf-8")})


server = HTTPServer(("127.0.0.1", 0), Handler)   # 0 表示随机空闲端口
port = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
api = f"http://127.0.0.1:{port}/api"

with request.urlopen(api + "?" + parse.urlencode({"q": "中文"}), timeout=5) as resp:
    print(resp.status, json.loads(resp.read().decode("utf-8")))

data = parse.urlencode({"name": "小明"}).encode("utf-8")      # data 必须是 bytes
req = request.Request(api, data=data, method="POST")
with request.urlopen(req, timeout=5) as resp:
    print(resp.status, json.loads(resp.read().decode("utf-8")))

server.shutdown()

print(parse.urlencode({"ids": [1, 2]}, doseq=True))       # ids=1&ids=2
print(parse.quote("中文/路径?x=1"), parse.unquote("%E4%B8%AD%E6%96%87"))
print(parse.urlsplit("https://example.com/a?x=1#top").netloc)   # example.com
```

| 维度 | urllib | requests |
|---|---|---|
| 安装 | 标准库自带 | 需 `py -m pip install requests` |
| GET / POST | 拼串 / 手动编码设头 | `params=` / `json=` 一行 |
| 连接复用 | 自己构建 opener | `Session` |
| 异常 | `HTTPError` / `URLError` | 统一继承 `RequestException` |
| 适用 | 零依赖、小脚本、受限环境 | 日常开发默认选择 |

**坑**
- `urlopen` 不传 `timeout` 可能永久挂住，生产代码必须设置。
- 4xx/5xx 会抛 `HTTPError`，它本身也是响应对象，可读 `e.code`、`e.read()`。
- `urlencode` 遇到列表默认转成整串，要加 `doseq=True`。
- `quote` 不要对整个 URL 用，会把 `://` 也转义；只转义参数值。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“urllib请求”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[上下文管理器](10-03-上下文管理器.md)
- 下一知识点：[HTML与XML解析和验收](10-05-HTML与XML解析和验收.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
