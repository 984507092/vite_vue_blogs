---
title: "第三方库选型与requests"
description: "Python 进阶：第三方库选型与requests，含原资料示例、练习与排错线索。"
stage: "02-进阶"
source: "D:/study/小满zs/Python Agent/docs/进阶/11-常用第三方模块.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

> **来源说明**：本页整理自用户提供的本地资料「进阶/11-常用第三方模块.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 10 页：[第三方库选型与requests](11-01-第三方库选型与requests.md) · [Pillow图片处理](11-02-Pillow图片处理.md) · [chardet编码检测](11-03-chardet编码检测.md) · [psutil系统信息](11-04-psutil系统信息.md) · [NumPy数值计算](11-05-NumPy数值计算.md) · [pandas表格数据](11-06-pandas表格数据.md) · [matplotlib绘图](11-07-matplotlib绘图.md) · [BeautifulSoup网页解析](11-08-BeautifulSoup网页解析.md) · [openpyxl表格读写](11-09-openpyxl表格读写.md) · [dotenv环境配置与库兼容](11-10-dotenv环境配置与库兼容.md)。所有正文均保留；本页对应原稿第 1–95 行。

## 本页跟学准备

**目标与概念**：理解“第三方库选型与requests”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：按阶段目录完成此前知识点，再开始本组主题。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

## 原稿知识点与操作

# 常用第三方模块

> 本文解决什么问题：Python 的生态有几十万个包，真正需要熟悉的不到二十个；这篇教你怎么判断一个库值不值得用，并把日常最高频的十个库一次用顺。

前提：Windows 环境，Python 3.14.3，`py` 命令可用（`python` 是 2.7，不要直接用）。所有安装命令都要写在项目虚拟环境里，流程见 `06-虚拟环境与依赖管理.md`；本篇的安装命令统一写成 `py -m pip install`。

## 1. 怎么选一个第三方库

**解决什么问题**：搜到一个包就 `pip install`，结果装了个三年没更新、依赖一堆、许可证还不能商用的库，后面想换成本更高。装之前花三十秒做一次检查，能避开大部分坑。

| 指标 | 看什么 | 判断标准 |
|---|---|---|
| 下载量 | PyPI 页面右侧的月下载量 | 同类里明显偏低要谨慎 |
| 最近更新 | Release history | 超过一年没有新版本，先找替代品 |
| Issue 状态 | GitHub Issues 的 open / closed | 大量无人回复的 bug 报告是危险信号 |
| 维护者 | 仓库归属、提交频率 | 个人项目可以，但要接受停更风险 |
| 许可证 | PyPI 的 License 字段 | MIT、BSD、Apache-2.0 可放心；GPL、AGPL 有传染性 |
| 类型标注 | 包里是否有 `py.typed` | 有标注，mypy 和 IDE 补全才准 |

三十秒评估流程：

1. 在 PyPI 搜包名，确认「包名」和「导入名」是否一致。
2. 看最近一次 release 时间与支持的最高 Python 版本。
3. 打开 GitHub 仓库，看 README 是否有可复制的示例、CI 是否绿色。
4. 看依赖列表，如果它自己依赖几十个包，慎重。
5. 在虚拟环境里装上试十分钟，跑一个最小示例。

安装前还要确认解释器没装错：

```powershell
py -m pip install requests
py -c "import requests, sys; print(requests.__file__); print(sys.executable)"
```

两行输出都指向同一个 Python 3.14 环境，才说明装对了。

## 2. requests：HTTP 请求

安装：`py -m pip install requests`

```python
import requests

# 示例访问公开测试接口，需要联网；换成你自己的地址同样适用
resp = requests.get(
    "https://httpbin.org/get",
    params={"q": "python", "page": 1},          # 自动拼到 URL 上
    headers={"User-Agent": "demo/1.0"},
    timeout=10,                                  # 不设超时可能永久挂住
)
print(resp.status_code, resp.ok)
resp.raise_for_status()                          # 4xx/5xx 抛 HTTPError
print(resp.json()["args"])

resp = requests.post(
    "https://httpbin.org/post",
    json={"name": "小明", "age": 18},            # 自动序列化并设 Content-Type
    timeout=10,
)
print(resp.json()["json"])

session = requests.Session()                     # 复用连接与 Cookie
session.headers.update({"User-Agent": "session-demo/1.0"})
for _ in range(2):
    item = session.get("https://httpbin.org/headers", timeout=10).json()
    print(item["headers"]["User-Agent"])
session.close()
```

| API | 说明 |
|---|---|
| `requests.get/post/put/delete(url, ...)` | 发请求，返回 `Response` |
| `params=` | 查询参数，自动 URL 编码 |
| `data=` / `json=` | 表单 / JSON 请求体 |
| `headers=` / `cookies=` / `auth=` | 请求头、Cookie、认证 |
| `timeout=` | 连接与读取超时，生产必填 |
| `resp.status_code` / `resp.ok` | 状态码 / 是否小于 400 |
| `resp.text` / `resp.content` / `resp.json()` | 文本 / 字节 / JSON |
| `resp.raise_for_status()` | 非 2xx 抛 `HTTPError` |
| `requests.Session()` | 连接池、Cookie、默认头复用 |

重试思路：不要自己写 `for` 循环，用适配器统一处理。

```python
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

retry = Retry(total=3, backoff_factor=0.5, status_forcelist=[500, 502, 503, 504])
session = requests.Session()
session.mount("https://", HTTPAdapter(max_retries=retry))
```

适用场景：调 REST 接口、下载文件、登录后抓取、对接第三方服务。只有「一个请求且不能装包」时才退回标准库 `urllib`。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“第三方库选型与requests”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[HTML与XML解析和验收](10-05-HTML与XML解析和验收.md)
- 下一知识点：[Pillow图片处理](11-02-Pillow图片处理.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
