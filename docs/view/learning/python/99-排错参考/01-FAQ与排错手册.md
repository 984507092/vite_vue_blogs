---
title: "Python 学习 FAQ 与排错手册"
description: "Python 跨阶段排错：Python 学习 FAQ 与排错手册，含原资料示例、练习与排错线索。"
stage: "99-排错参考"
source: "D:/study/小满zs/Python Agent/docs/FAQ.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

> **来源说明**：本页整理自用户提供的本地资料「FAQ.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。

# Python 学习 FAQ 与排错手册

> 这份文档解决「代码报错、环境不对、结果和预期不一样时，下一步该查什么」的问题，按现象检索即可拿到原因和可直接执行的修复命令。

用法：先在第十二章速查表按关键词定位，再跳到对应小节。本机 `python` 是 2.7，统一用 `py`；项目命令默认在 `2-todo-api` 根目录执行，激活 `.venv` 后用 `python`，否则用 `.\.venv\Scripts\python.exe`。

## 目录

一、环境与版本　二、pip 与依赖　三、import 与项目结构　四、语法与运行时错误　五、编码与文件　六、函数、类与设计错误　七、并发与异步　八、Web 与 FastAPI　九、测试与调试　十、数据库　十一、学习 FAQ　十二、快速自查清单

## 一、环境与版本

### 1.1 输入 python 跑起来是 2.7
**现象**：`python --version` 显示 `Python 2.7.18`；`print("你好")` 输出 `('你好',)`；f-string 报 `SyntaxError`。
**原因**：PATH 中 `C:\Python27` 排在前面，`python` 命中的是 2.7；`py` 启动器默认选最高版本 3.14。
**解决**：先确认再改习惯，所有命令统一用 `py`，锁版本用 `py -3.14`。

```powershell
where python
py --version
py -0p
py main.py
```

`py -0p` 输出里带 `*` 的是默认版本。不建议删 2.7 的 PATH，老工具可能还在用。

相关：[基础/01-环境与运行.md](../01-基础/01-环境与运行.md)

### 1.2 py 不是内部或外部命令
**现象**：`py : 无法将“py”项识别为 cmdlet、函数、脚本文件或可运行程序的名称`。
**原因**：安装 Python 3 时没勾选 `py launcher`，或 `C:\Windows` 不在 PATH。
**解决**：重跑安装包选 Modify 勾选 py launcher；临时用 `where py` 检查，或直接调用 `C:\Windows\py.exe --version` 和 Python 安装目录下的 `python.exe`。重装后要新开终端。

相关：[基础/01-环境与运行.md](../01-基础/01-环境与运行.md)

### 1.3 装了多个 Python，pip 装到了别的地方
**现象**：`pip install requests` 显示成功，代码仍报 `ModuleNotFoundError`；`pip list` 有包，程序里没有。
**原因**：`pip` 是某个解释器的附属命令，可能属于 2.7、全局 3.14 或另一个虚拟环境。
**解决**：用「目标解释器 + `-m pip`」，并用 `-V` 核对归属。

```powershell
py -3.14 -m pip -V
py -3.14 -m pip install requests
py -3.14 -c "import requests; print(requests.__file__)"
```

输出路径应落在你期望的 `site-packages` 下。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 1.4 命令行找不到项目里的模块
**现象**：在项目根执行 `py app\main.py`，报 `ModuleNotFoundError: No module named 'app'`。
**原因**：直接运行文件时 `sys.path[0]` 是脚本所在的 `app` 目录，项目根不在搜索路径里。
**解决**：回到项目根用模块方式运行，或设置 `PYTHONPATH`；不要用 `sys.path.append("..")` 硬凑。

```powershell
cd "d:\study\小满zs\Python Agent\2-todo-api"
py -c "import app.main; print(app.main.app)"
$env:PYTHONPATH = (Get-Location).Path
```

相关：[基础/07-模块与包.md](../01-基础/07-模块与包.md)

### 1.5 虚拟环境激活失败（PowerShell 执行策略）
**现象**：`.\.venv\Scripts\Activate.ps1 : 无法加载文件 ... 因为在此系统上禁止运行脚本`。
**原因**：PowerShell 默认执行策略是 Restricted，拦截所有 `.ps1`，与 Python 无关。
**解决**：给当前用户放开本地脚本，或只对当前窗口临时放行。

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
Set-ExecutionPolicy -Scope Process Bypass
.\.venv\Scripts\Activate.ps1
```

不想改策略就改用 cmd 的 `activate.bat`，或不激活、直接用 `.\.venv\Scripts\python.exe`。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 1.6 激活后 pip 还是装到全局
**现象**：提示符已有 `(.venv)`，`pip install` 后仍找不到包；`pip -V` 指向全局 Python。
**原因**：PATH 里全局 `Scripts` 排在虚拟环境前面；或混用了 `py -m pip`，`py` 是版本启动器。
**解决**：激活后统一用 `python -m pip`，并确认 `python -c "import sys; print(sys.executable)"` 以 `\.venv\Scripts\python.exe` 结尾。装错时先卸载再重装。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 1.7 怎么确认当前解释器路径
**现象**：不确定终端、IDE、脚本到底用了哪个 Python。
**原因**：机器上同时有 2.7、3.14 和多个虚拟环境。
**解决**：命令行执行 `py -c "import sys; print(sys.executable, sys.version_info[:3])"`，代码里打印 `sys.executable`，IDE 看右下角。路径带 `Python27` 就是用错了。

相关：[基础/01-环境与运行.md](../01-基础/01-环境与运行.md)

## 二、pip 与依赖

### 2.1 pip 不是内部或外部命令
**现象**：`pip : 无法将“pip”项识别为 ...`。
**原因**：Python 的 `Scripts` 目录不在 PATH，或当前实际是 2.7 环境。
**解决**：一律用 `py -m pip --version`；pip 损坏时先 `py -m ensurepip --upgrade`，再 `py -m pip install --upgrade pip`。不要把多个版本的 `Scripts` 都塞进 PATH。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 2.2 下载超时、SSL 证书错误、公司网络代理
**现象**：`ReadTimeoutError`、`SSLError(SSLCertVerificationError)`、`ProxyError`、`ConnectionResetError`。
**原因**：默认源在境外；代理没配置；公司网关替换了 HTTPS 证书，根证书校验失败。
**解决**：换国内镜像并延长超时；有代理就显式传入；公司根证书用 `PIP_CERT` 指定。

```powershell
py -m pip install fastapi -i https://pypi.tuna.tsinghua.edu.cn/simple --timeout 60 --retries 5
$env:HTTPS_PROXY = "http://127.0.0.1:7890"
py -m pip install fastapi --proxy http://127.0.0.1:7890
py -m pip install fastapi --cert "C:\certs\company-root.pem"
```

`--trusted-host` 只建议临时使用，长期应安装并信任公司证书。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 2.3 国内镜像怎么配（临时 + 永久）
**现象**：每次安装都很慢，或总忘记加 `-i`。
**原因**：pip 默认源 `pypi.org` 在国内访问不稳定。
**解决**：临时 `py -m pip install requests -i https://mirrors.aliyun.com/pypi/simple`；永久执行 `py -m pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple`，再用 `py -m pip config list` 验证。配置写在 `%APPDATA%\pip\pip.ini`。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 2.4 安装成功但 import 报 ModuleNotFoundError
**现象**：`pip install xxx` 显示 `Successfully installed`，代码仍报 `No module named 'xxx'`。
**原因**：装错了解释器或虚拟环境；包名与导入名不同；本地同名文件遮蔽（见 3.3）。
**解决**：用 `py -m pip show -f 包名` 定位安装位置，再确认导入名。常见对应：`Pillow → PIL`、`beautifulsoup4 → bs4`、`python-dotenv → dotenv`、`PyYAML → yaml`、`opencv-python → cv2`、`scikit-learn → sklearn`、`PyJWT → jwt`。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 2.5 版本冲突、依赖地狱、怎么锁版本
**现象**：`ERROR: Cannot install A and B because these package versions have conflicting dependencies`，或 `ResolutionImpossible`。
**原因**：两个库对同一个间接依赖要求不同版本；全局环境只能保留一份。
**解决**：每项目独立 venv；一次性安装让解析器求全局解；`py -m pip check` 查冲突，`pipdeptree` 看依赖树，`py -m pip freeze > requirements.txt` 锁版本。应用项目锁精确版本，库项目在 `pyproject.toml` 写区间，如 `fastapi>=0.115,<1.0`。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 2.6 权限错误、需要管理员、--user
**现象**：`PermissionError: [WinError 5] 拒绝访问`；提示 `Consider using the --user option`。
**原因**：往 `C:\Program Files` 下的全局 Python 装包，当前用户没有写权限；或文件被占用。
**解决**：优先建 venv；不能建时用 `py -m pip install --user requests` 装到 `%APPDATA%\Python\Python314\site-packages`；最后才用管理员终端。管理员装包会让 IDE 和其他用户找不到。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

### 2.7 卸载不干净、缓存问题
**现象**：卸载后还能 `import`；重装仍是旧版本；本地改了 wheel 但安装结果没变。
**原因**：卸载的是另一个环境；`site-packages` 有残留目录；pip 复用了本地 wheel 缓存。
**解决**：先 `py -m pip show -f 包名` 看 `Location`，再 `py -m pip uninstall -y 包名`；清缓存 `py -m pip cache purge`；强制重装 `py -m pip install --no-cache-dir --force-reinstall 包名`。手工删残留时只删该目录下的包文件夹。

相关：[进阶/06-虚拟环境与依赖管理.md](../02-进阶/06-虚拟环境与依赖管理.md)

## 三、import 与项目结构

### 3.1 ModuleNotFoundError 的 6 种原因逐一排查
**现象**：`ModuleNotFoundError: No module named 'app'`、`'requests'`、`'utils'`。
**原因**：按顺序排查六项。

| 序号 | 原因 | 验证方式 |
|---|---|---|
| 1 | 包根本没装 | `py -m pip show requests` |
| 2 | 装到了别的解释器 | 对比 `py -m pip -V` 与 `sys.executable` |
| 3 | 包名不等于导入名 | 查文档，如 `Pillow` 要 `import PIL` |
| 4 | 运行目录不在项目根 | `py -c "import sys; print(sys.path[0])"` |
| 5 | 缺少包结构 `__init__.py` | 查看包目录，补上空文件 |
| 6 | 本地同名文件遮蔽 | `py -c "import json; print(json.__file__)"` |

**解决**：先打印 `sys.executable` 和 `sys.path`，再按表逐条排除，不要一上来就重装。

相关：[基础/07-模块与包.md](../01-基础/07-模块与包.md)

### 3.2 循环导入报错
**现象**：`ImportError: cannot import name 'func' from partially initialized module 'b' (most likely due to a circular import)`。
**原因**：`a.py` 顶层导入 `b`，`b.py` 顶层又导入 `a`，导入到一半时对方的名字还没定义。
**解决**：把导入移进函数；抽出公共模块；或用 `TYPE_CHECKING` 加字符串注解打断运行时依赖。最稳的是让两边都依赖 `common`。

```python
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from a import A


def use(a: "A") -> None:
    ...
```

相关：[基础/07-模块与包.md](../01-基础/07-模块与包.md)

### 3.3 自己写的文件与标准库同名
**现象**：`AttributeError: module 'random' has no attribute 'randint'`；`json.loads` 不存在；换个目录运行又正常。
**原因**：项目里的 `random.py`、`json.py`、`types.py` 被 `sys.path[0]` 优先导入，遮住了标准库。
**解决**：重命名文件，删掉 `__pycache__`，再用 `py -c "import random; print(random.__file__)"` 验证。输出应指向 `Lib\random.py`；不要用 `socket.py`、`queue.py`、`email.py` 练手。

相关：[基础/07-模块与包.md](../01-基础/07-模块与包.md)

### 3.4 相对导入报错
**现象**：`ImportError: attempted relative import with no known parent package`。
**原因**：直接执行 `py app\api\routes\todos.py`，文件被当成顶层脚本，`__package__` 是 `None`。
**解决**：从项目根用 `py -m app.api.routes.todos` 运行，或把包内导入统一改成绝对导入 `from app.api.deps import get_repository`。

相关：[基础/07-模块与包.md](../01-基础/07-模块与包.md)

### 3.5 直接运行包内文件 vs python -m
**现象**：同一份代码，`py app\main.py` 失败，`py -m app.main` 成功。
**原因**：两种方式对 `sys.path[0]`、`__name__`、`__package__` 的设置不同。

| 方式 | `sys.path[0]` | `__package__` | 适用场景 |
|---|---|---|---|
| `py app\main.py` | `app` 目录 | `None` | 独立脚本 |
| `py -m app.main` | 当前工作目录 | `app` | 包内模块、项目入口 |

**解决**：包内入口一律用 `-m`，单文件脚本才直接运行；`-m` 不会自动加入脚本目录，必须站在项目根执行。

相关：[基础/07-模块与包.md](../01-基础/07-模块与包.md)

### 3.6 时好时坏：跟运行目录有关
**现象**：昨天能跑，今天换个终端就报 `ModuleNotFoundError` 或 `FileNotFoundError`。
**原因**：`sys.path[0]` 取决于启动方式，相对路径取决于当前工作目录。
**解决**：固定在项目根执行，设置 `PYTHONPATH`，并在代码里用 `print(Path.cwd())` 和 `print(Path(__file__).resolve().parent)` 核对基准目录。长期方案是把入口、测试、配置都约定在项目根。

相关：[基础/01-环境与运行.md](../01-基础/01-环境与运行.md)

## 四、语法与运行时错误

### 4.1 IndentationError / TabError
**现象**：`IndentationError: expected an indented block`；`TabError: inconsistent use of tabs and spaces in indentation`；`unindent does not match any outer indentation level`。
**原因**：冒号后没缩进；Tab 与空格混用；从网页复制进不可见字符。
**解决**：统一 4 个空格，开启「Tab 转空格」，用 `py -m tabnanny app\main.py` 定位；VS Code 执行 `Convert Indentation to Spaces`，再打开 `Render Whitespace` 查看隐藏字符。

相关：[基础/01-环境与运行.md](../01-基础/01-环境与运行.md)

### 4.2 SyntaxError 常见诱因
**现象**：`SyntaxError: invalid syntax`、`expected ':'`、`unmatched ')'`。
**原因**：括号不配对；`if/for/def/class` 末尾少冒号；用了中文标点；`if x = 1` 把比较写成赋值；复制了 Python 2 的 `print "hi"`。
**解决**：看 `^` 指向的位置以及上一行，逐项对照；先执行 `py -m py_compile demo.py` 做语法检查。

```python
# 错误：中文冒号、少右括号
if age > 18：
    print("成年")
print(len([1, 2, 3])

# 正确
if age > 18:
    print(len([1, 2, 3]))
```

相关：[基础/03-运算符与流程控制.md](../01-基础/03-01-运算符与短路.md)

### 4.3 NameError / UnboundLocalError
**现象**：`NameError: name 'nmae' is not defined. Did you mean: 'name'?`；`UnboundLocalError: cannot access local variable 'count' where it is not associated with a value`。
**原因**：拼写错误或忘记导入；函数里只要对变量赋值，它就变成局部变量，赋值前读取即报错。
**解决**：按提示改名或补 import；确实要改外部变量时用 `global` 或 `nonlocal`，更好的做法是传参并返回，如 `def add(count): return count + 1`。

相关：[基础/06-函数.md](../01-基础/06-函数.md)

### 4.4 TypeError 常见场景
**现象**：`can only concatenate str (not "int") to str`；`len() takes exactly one argument (0 given)`；`'NoneType' object is not callable`；`func() missing 1 required positional argument: 'b'`。
**原因**：字符串与数字直接相加；参数个数不对；变量被 `None` 覆盖后还当函数调用；实例方法漏写 `self`（见 6.3）。
**解决**：先 `print(type(x))` 看类型，再用 `str(age)` 或 f-string 转换、补齐参数。看到 `'NoneType' object is not callable`，向上找哪个变量本该是函数却被赋成了 `None`。

相关：[基础/02-变量与数据类型.md](../01-基础/02-变量与数据类型.md)

### 4.5 ValueError（int 转换失败）
**现象**：`invalid literal for int() with base 10: '12.5'`、`'abc'`、`''`；`too many values to unpack (expected 2)`。
**原因**：字符串不是合法整数；`int()` 不认小数点；空串和带单位的 `"18岁"` 也会失败。
**解决**：先 `strip()` 清洗，小数先 `float` 再 `int`：`int(float(" 12.5 ".strip()))`；不可信输入用 `try/except ValueError`，不要用裸 `except:`。

相关：[基础/02-变量与数据类型.md](../01-基础/02-变量与数据类型.md)

### 4.6 KeyError / IndexError
**现象**：`KeyError: 'name'`；`IndexError: list index out of range`。
**原因**：字典取了不存在的键；列表索引越界，常见于空列表取 `[0]`、`range(len(xs) + 1)` 的差一错误。
**解决**：字典用 `user.get("name", "匿名")` 或先判断 `in`；列表先判空和长度，遍历用 `enumerate`；环境变量用 `os.environ.get("KEY", "")`。

相关：[基础/05-列表-元组-字典-集合.md](../01-基础/05-01-列表与容器选型.md)

### 4.7 AttributeError（NoneType 没有属性）
**现象**：`AttributeError: 'NoneType' object has no attribute 'group'`、`'append'`、`'strip'`。
**原因**：上一步返回了 `None`：函数忘写 `return`；`re.search` 没有匹配；`dict.get` 链式调用。
**解决**：使用前判空，如 `m = re.search(...); text = m.group(0) if m else ""`；并检查上游函数是否真的返回值。类型注解写 `str | None` 让编辑器提醒。

相关：[基础/09-错误与异常.md](../01-基础/09-错误与异常.md)

### 4.8 如何读 traceback
**现象**：一屏红色报错，不知道从哪里看起。
**原因**：traceback 是调用栈，最下面是最终异常，中间可能夹着库内部帧。
**解决**：按「最后一行 → 最后一个自己的文件 → 行号对应代码 → 往上找调用者」的顺序读。

```text
Traceback (most recent call last):
  File "D:\code\demo.py", line 9, in <module>
    main()
  File "D:\code\demo.py", line 6, in main
    print(10 / n)
ZeroDivisionError: division by zero
```

最后一行说明「错在哪类问题」，`demo.py line 6` 是「自己的哪一行」。看到 `During handling of the above exception...`，先看第一个异常。交互排查用 `py -m pdb demo.py`。

相关：[基础/09-错误与异常.md](../01-基础/09-错误与异常.md)

### 4.9 进制与数字字面量
本小节处理数字写法引发的 `SyntaxError`、`ValueError` 和「打印结果看不懂」。

#### 4.9.1 `010` 报 SyntaxError
**现象**：`SyntaxError: leading zeros in decimal integer literals are not permitted; use an 0o prefix for octal integers`。
**原因**：Python 3 禁止十进制字面量带前导零；八进制必须写 `0o10`。
**解决**：去掉前导零写 `10`；确实要八进制写 `0o10`，值为 8，例如权限 `0o755` 等于 493。

相关：[基础/10-进制与位运算.md](../01-基础/10-进制与位运算.md)

#### 4.9.2 `int("08")` 其实正常
**现象**：以为 `int("08")` 会像字面量 `08` 一样报错，实际返回 `8`。
**原因**：`int()` 解析的是十进制字符串，允许前导零；报错的是源码字面量。
**解决**：放心用；只有 `base=8` 时才会报错。

```python
int("08")          # 8
int("08", 8)       # ValueError: invalid literal for int() with base 8: '08'
int("0o10", 0)     # 8，base=0 按前缀自动判断
```

相关：[基础/10-进制与位运算.md](../01-基础/10-进制与位运算.md)

#### 4.9.3 `bin()` 返回带前缀字符串
**现象**：`bin(10)` 得到 `'0b1010'` 而不是 `1010`；拿它参与计算报 `TypeError`。
**原因**：`bin()`、`oct()`、`hex()` 返回的是带进制前缀的字符串。
**解决**：要数值就保留原整数；要显示可切片 `bin(10)[2:]` 或用 `f"{10:b}"`；字符串转回数值用 `int("0b1010", 0)`。

相关：[基础/10-进制与位运算.md](../01-基础/10-进制与位运算.md)

#### 4.9.4 负数补码看不懂
**现象**：`bin(-5)` 输出 `'-0b101'`，看不到补码；`-5 & 0xFF` 却是 `251`。
**原因**：Python 整数是任意精度，负数按符号加绝对值显示；位运算按无限位补码语义执行。
**解决**：要看固定位宽的补码就与掩码相与；判断某一位用移位和 `& 1`。

```python
print(-5 & 0xFF)               # 251
print(f"{-5 & 0xFF:08b}")      # 11111011
print((-5 >> 1) & 1)           # 1
```

相关：[基础/10-进制与位运算.md](../01-基础/10-进制与位运算.md)

#### 4.9.5 十六进制大小写
**现象**：字面量 `0xFF` 和 `0xff` 都能跑，`hex(255)` 却固定输出小写 `'0xff'`。
**原因**：字面量大小写不敏感；`hex()` 按 Python 约定输出小写。
**解决**：比较数值而不是字符串（`0xFF == 0xff` 为 `True`）；需要大写用 `f"{255:X}"` 或 `hex(255).upper()`。

相关：[基础/10-进制与位运算.md](../01-基础/10-进制与位运算.md)

## 五、编码与文件

### 5.1 UnicodeDecodeError: 'gbk' codec can't decode
**现象**：`UnicodeDecodeError: 'gbk' codec can't decode byte 0xe4 in position 0: illegal multibyte sequence`。
**原因**：文件是 UTF-8，`open()` 没写 encoding，Windows 中文系统默认用 cp936（GBK）解码。
**解决**：读写都显式 UTF-8；带 BOM 的文件用 `utf-8-sig`。

```python
with open("data.txt", encoding="utf-8") as f:
    text = f.read()

with open("scores.csv", encoding="utf-8-sig") as f:
    text = f.read()
```

相关：[基础/08-文件IO与数据格式.md](../01-基础/08-01-文件读写与路径.md)

### 5.2 中文乱码（读写都乱、只在 Windows 乱）
**现象**：读出来是 `锟斤拷` 或 `����`；同一份代码在 Linux 上正常。
**原因**：写入与读取的编码不一致；或终端代码页是 936，程序输出的却是 UTF-8 字节。
**解决**：文件统一 UTF-8；终端执行 `chcp 65001`；需要时设置 `$env:PYTHONUTF8 = "1"`，用 `sys.stdout.encoding` 和 `sys.getdefaultencoding()` 查看实际编码。该变量只影响当前窗口。

相关：[基础/01-环境与运行.md](../01-基础/01-环境与运行.md)

### 5.3 open 忘记 encoding
**现象**：本机读别人的 UTF-8 文件报错，写出的文件在别的机器上乱码。
**原因**：`open()` 的默认 encoding 来自系统 locale，中文 Windows 是 `cp936`，Python 3.14 仍是这个行为。
**解决**：把「所有 open 都写 encoding」当硬规则，或用 `Path("data.txt").read_text(encoding="utf-8")` 和 `write_text(..., encoding="utf-8")`。查默认编码用 `py -c "import locale; print(locale.getencoding())"`。

相关：[基础/08-文件IO与数据格式.md](../01-基础/08-01-文件读写与路径.md)

### 5.4 路径含中文或空格
**现象**：`cd d:\study\小满zs\Python Agent` 报「参数过多」；Python 里 `'C:\Users\new'` 变成换行。
**原因**：命令行未加引号；字符串里 `\n`、`\t` 被当成转义；拼接路径时漏了分隔符。
**解决**：命令行加引号 `cd "d:\study\小满zs\Python Agent"`；Python 用原始字符串 `r"C:\Users\98450\Desktop"` 或 `Path`；调用外部命令传列表 `subprocess.run(["py", "demo.py"], cwd=...)`，不要用 `os.system("py " + path)`。

相关：[基础/01-环境与运行.md](../01-基础/01-环境与运行.md)

### 5.5 FileNotFoundError
**现象**：`FileNotFoundError: [Errno 2] No such file or directory: 'data/a.txt'`。
**原因**：相对路径相对于「当前工作目录」，不是脚本所在目录；目录不存在；Windows 隐藏扩展名，实际是 `a.txt.txt`。
**解决**：打印 `path.resolve()` 核对；用脚本目录作基准；写文件前先建目录。

```python
from pathlib import Path

base = Path(__file__).resolve().parent
path = base / "data" / "a.txt"
path.parent.mkdir(parents=True, exist_ok=True)
path.write_text("内容", encoding="utf-8")
```

相关：[基础/08-文件IO与数据格式.md](../01-基础/08-01-文件读写与路径.md)

### 5.6 PermissionError / 文件被占用
**现象**：`PermissionError: [Errno 13] Permission denied`；`[WinError 32] 另一个程序正在使用此文件，进程无法访问`。
**原因**：文件正被 Excel、WPS 或编辑器打开；目标目录只读；写到了 `C:\Program Files`。
**解决**：关闭占用程序；换可写目录；先写 `out.tmp` 再用 `Path("out.tmp").replace("out.txt")` 替换。排查占用可在资源监视器里搜索文件名。

相关：[基础/08-文件IO与数据格式.md](../01-基础/08-01-文件读写与路径.md)

### 5.7 写文件把原内容清空（w vs a）
**现象**：第二次运行脚本，文件里只剩最后一次写入的内容。
**原因**：`"w"` 打开即截断；只有 `"a"` 是追加。

| 模式 | 行为 | 文件不存在时 |
|---|---|---|
| `"r"` | 只读 | 报错 |
| `"w"` | 清空后写 | 新建 |
| `"a"` | 末尾追加 | 新建 |
| `"x"` | 独占创建 | 新建，已存在则报错 |
| `"r+"` | 读写，不清空 | 报错 |

**解决**：日志追加用 `open("log.txt", "a", encoding="utf-8")`；读改写时先读入内存，再整体写回。

相关：[基础/08-文件IO与数据格式.md](../01-基础/08-01-文件读写与路径.md)

### 5.8 json 中文变成 \uXXXX
**现象**：`json.dumps({"title": "学习"})` 输出 `{"title": "\u5b66\u4e60"}`，文件里全是转义。
**原因**：`json.dumps` 默认 `ensure_ascii=True`，非 ASCII 字符会被转义。
**解决**：设置 `ensure_ascii=False`，并保证写文件时 `encoding="utf-8"`。

```python
import json

data = {"title": "学习 Python"}
print(json.dumps(data, ensure_ascii=False))
with open("todo.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
```

转义形式仍是合法 JSON，读取后会自动还原，只是人看不懂。

相关：[基础/08-文件IO与数据格式.md](../01-基础/08-01-文件读写与路径.md)

## 六、函数、类与常见设计错误

### 6.1 可变默认参数导致状态串味
**现象**：不传参数连续调用，列表越来越长；两个实例互相影响。
**原因**：默认值在函数定义时只求值一次，所有调用共享同一个列表或字典。
**解决**：默认值用 `None`，函数体内再创建。

```python
def add_item(item, items=None):
    if items is None:
        items = []
    items.append(item)
    return items

print(add_item("a"))   # ['a']
print(add_item("b"))   # ['b']
```

相关：[基础/06-函数.md](../01-基础/06-函数.md)

### 6.2 类属性当实例属性用
**现象**：`a.tags.append("x")` 后，`b.tags` 也多了 `"x"`。
**原因**：类体里的可变对象属于类，所有实例共享；通过实例修改不会新建副本。
**解决**：在 `__init__` 里写 `self.tags = []`；类属性只放常量或有意共享的状态。

相关：[进阶/01-面向对象.md](../02-进阶/01-面向对象.md)

### 6.3 忘记写 self / super().__init__()
**现象**：`TypeError: greet() takes 0 positional arguments but 1 was given`；子类实例缺父类字段，报 `AttributeError`。
**原因**：实例方法第一个参数必须是 `self`；子类 `__init__` 覆盖父类后没调用 `super().__init__()`。
**解决**：补 `self`；子类先 `super().__init__(name)` 再设置自己的字段；不需要实例状态的方法用 `@staticmethod`。

相关：[进阶/01-面向对象.md](../02-进阶/01-面向对象.md)

### 6.4 修改函数参数里的列表影响了外部
**现象**：调用函数后，外部列表顺序变了或多出元素。
**原因**：列表是可变对象，传参传的是引用；`append`、`sort`、`clear` 都是原地修改。
**解决**：函数内先复制，或用 `sorted(items)` 返回新列表；必须在原地修改时，在函数名和文档里写清楚，如 `sort_in_place`。

相关：[基础/06-函数.md](../01-基础/06-函数.md)

### 6.5 浅拷贝导致改一个全变
**现象**：`b = a.copy()` 后修改 `b[0][0]`，`a` 也变了。
**原因**：浅拷贝只复制外层容器，内层还是同一个对象；`[[0] * 3] * 3` 更是三行同一引用。
**解决**：嵌套结构用 `copy.deepcopy(a)`；二维表用 `[[0] * 3 for _ in range(3)]` 逐行创建。

相关：[基础/05-列表-元组-字典-集合.md](../01-基础/05-01-列表与容器选型.md)

### 6.6 迭代时修改列表跳过元素
**现象**：删除列表里的所有偶数，结果只删了一半。
**原因**：`for` 按索引递增，删除元素后后面的元素前移，下一个被跳过。
**解决**：用推导式 `nums = [n for n in nums if n % 2 != 0]`；必须原地改时倒序遍历或遍历副本 `for n in nums[:]:`。

相关：[基础/05-列表-元组-字典-集合.md](../01-基础/05-01-列表与容器选型.md)

## 七、并发与异步

### 7.1 Windows 多进程报 RuntimeError
**现象**：`RuntimeError: An attempt has been made to start a new process before the current process has finished its bootstrapping phase`。
**原因**：Windows 用 spawn 启动子进程，会重新导入主模块；没有入口保护就会无限创建进程。
**解决**：所有多进程代码放进 `if __name__ == "__main__":`。

```python
from concurrent.futures import ProcessPoolExecutor


def square(n: int) -> int:
    return n * n


if __name__ == "__main__":
    with ProcessPoolExecutor() as pool:
        print(list(pool.map(square, range(5))))
```

相关：[高级/01-并发编程.md](../03-高级/01-并发编程.md)

### 7.2 多线程没变快（GIL）、什么时候用多进程
**现象**：开 8 个线程做数值计算，耗时和单线程差不多，CPU 只跑满一个核。
**原因**：CPython 有 GIL，同一时刻只有一个线程执行字节码；线程适合等待 IO，不适合纯计算。

| 任务类型 | 首选 | 原因 |
|---|---|---|
| 文件、网络请求 | 线程、asyncio | 大部分时间在等待 |
| 数值计算、图像处理 | 多进程 | 绕开 GIL，用多核 |
| 简单脚本 | 单线程 | 并发开销可能更大 |

**解决**：先用 `time.perf_counter` 测量再优化；IO 密集用线程或 asyncio，CPU 密集用多进程。

相关：[高级/01-并发编程.md](../03-高级/01-并发编程.md)、[高级/03-性能优化.md](../03-高级/03-性能优化.md)

### 7.3 死锁、锁没释放
**现象**：程序卡住不退出，CPU 很低；日志停在「等待锁」。
**原因**：两个线程以相反顺序获取两把锁；或 `acquire()` 后发生异常，`release()` 没执行。
**解决**：用 `with lock:` 保证释放；统一加锁顺序；`acquire(timeout=1)` 设超时；缩小临界区。排查卡死可注册 `faulthandler.dump_traceback_later(10, repeat=True)`。

相关：[高级/01-并发编程.md](../03-高级/01-并发编程.md)

### 7.4 协程忘记 await、返回的是 coroutine 对象
**现象**：打印 `<coroutine object fetch at 0x...>`；`RuntimeWarning: coroutine 'fetch' was never awaited`。
**原因**：调用 `async def` 只创建协程对象，必须 `await` 或交给事件循环才会执行。
**解决**：在 async 函数里 `await`；批量任务用 `asyncio.gather`；入口只调一次 `asyncio.run(main())`。

```python
async def main() -> None:
    print(await fetch(1))
    print(await asyncio.gather(fetch(2), fetch(3)))

asyncio.run(main())
```

相关：[高级/02-异步编程.md](../03-高级/02-异步编程.md)

### 7.5 RuntimeError: Event loop is closed / already running
**现象**：`RuntimeError: Event loop is closed`；`This event loop is already running`；`asyncio.run() cannot be called from a running event loop`。
**原因**：多次调用 `asyncio.run`；在 Jupyter、FastAPI 等已有事件循环的环境里再调；复用已关闭的 loop。
**解决**：一个进程只用一个入口 `asyncio.run(main())`；已有循环时直接 `await`；库代码不要自己创建或关闭循环。`nest_asyncio` 只能临时救急。

相关：[高级/02-异步编程.md](../03-高级/02-异步编程.md)

### 7.6 在 async 里调 time.sleep/requests 卡死
**现象**：并发 10 个请求实际一个接一个；服务端无响应。
**原因**：`time.sleep`、`requests.get`、同步文件读写都会阻塞事件循环，其他协程无法推进。
**解决**：改用 `asyncio.sleep` 和 `httpx.AsyncClient`；无法替换的同步调用放进线程：`await asyncio.to_thread(requests.get, url, timeout=10)`。CPU 密集不要用 `to_thread`，它对 GIL 无效。

相关：[高级/02-异步编程.md](../03-高级/02-异步编程.md)

### 7.7 gather 一个异常导致全部失败
**现象**：`asyncio.gather` 中一个任务抛异常，整批直接报错，其他结果拿不到。
**原因**：默认 `return_exceptions=False`，第一个异常立即向上抛，并取消其余任务。
**解决**：设置 `return_exceptions=True` 后逐个检查 `isinstance(r, Exception)`；需要「一个失败就整体失败」时保留默认行为，并用 `try/except` 记录是哪个任务失败。

相关：[高级/02-异步编程.md](../03-高级/02-异步编程.md)

## 八、Web 与 FastAPI

### 8.1 uvicorn 启动报 Could not import module "app.main"
**现象**：`ERROR: Error loading ASGI app. Could not import module "app.main".`
**原因**：不在项目根执行；虚拟环境不对；`app/main.py` 不存在或变量名不是 `app`；导入期异常被包装成这句话。
**解决**：进入项目根，用 venv 的解释器，先手工 import 看真实 traceback，再启动。

```powershell
cd "d:\study\小满zs\Python Agent\2-todo-api"
.\.venv\Scripts\python.exe -c "import app.main; print(app.main.app)"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

也可以用 `--app-dir` 指定根目录。

相关：[高级/04-Web开发.md](../03-高级/04-01-HTTP与REST.md)

### 8.2 端口被占用
**现象**：`[WinError 10048] 通常每个套接字地址(协议/网络地址/端口)只允许使用一次`。
**原因**：上一次 uvicorn 没退干净；或别的程序占用了 8000。
**解决**：`Get-NetTCPConnection -LocalPort 8000 | Select-Object OwningProcess` 找 PID，`taskkill /PID 12345 /F` 结束；或换端口 `--port 8001`。不要同时开多个 `--reload` 进程指向同一端口。

相关：[高级/07-部署与Docker.md](../03-高级/07-01-ASGI生产进程与代理.md)

### 8.3 404 / 405 / 422 / 307 分别代表什么、怎么排查
**现象**：接口「明明写了」却返回这些状态码。
**原因与处理**：

| 状态码 | 含义 | 常见原因 | 怎么查 |
|---|---|---|---|
| 404 | 路径不存在 | `prefix` 拼错、多/少斜杠、路由没注册 | 打开 `/docs` 看真实路径 |
| 405 | 方法不允许 | 用 GET 调 POST 接口，或漏写 `@router.post` | 看响应头 `allow` |
| 422 | 参数校验失败 | 请求体缺字段、类型不对、路径参数不是 int | 读 `detail[0].loc/msg` |
| 307 | 临时重定向 | 访问 `/todos` 而路由是 `/todos/` | 用 `curl -L` 或改成带斜杠 |

**解决**：打印 `app.routes` 里每个路由的 `methods` 和 `path`，最快定位 404；422 的 `detail` 会精确指出字段和原因，例如 `body.title: String should have at least 1 character`。

相关：[高级/09-路由与APIRouter.md](../03-高级/09-路由与APIRouter.md)

### 8.4 CORS 报错（浏览器控制台）
**现象**：`Access to fetch at ... has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present`。
**原因**：浏览器的同源策略；服务端没有返回允许来源的响应头。curl 不受同源策略限制，所以测不出来。
**解决**：加 `CORSMiddleware`，开发期允许前端来源；带 Cookie 时不能用 `allow_origins=["*"]`。

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

改完必须重启服务；预检 `OPTIONS` 也必须能通过。

相关：[高级/04-Web开发.md](../03-高级/04-01-HTTP与REST.md)

### 8.5 依赖注入拿不到同一个实例
**现象**：`POST /todos` 返回 id 1，紧接着 `GET /todos/1` 却 404；列表永远是空。
**原因**：依赖函数每次请求都被调用，里面 `return InMemoryTodoRepository()` 就每次新建仓库；测试里用 `lambda` 覆盖也会绕过缓存。
**解决**：用单例 `@lru_cache` 或 `app.state`；测试覆盖时用闭包捕获同一个实例，而不是每次新建。

```python
from functools import lru_cache


@lru_cache
def get_repository() -> InMemoryTodoRepository:
    return InMemoryTodoRepository()


repo = InMemoryTodoRepository()
app.dependency_overrides[get_repository] = lambda: repo
```

口诀：覆盖函数要返回「同一个对象」，而不是「能创建对象的函数」。

相关：[项目实战/03-测试与质量保障.md](../04-项目实战/03-测试与质量保障.md)

### 8.6 PATCH 传 null 把字段清空
**现象**：只想改 `title`，结果 `done` 变成 `null`，数据库非空约束报错。
**原因**：把整个请求体当成新对象覆盖；没有区分「没传」和「显式传 null」。
**解决**：字段全部默认 `None`，用 `model_dump(exclude_unset=True)` 只取真正传了的字段；`exclude_none=True` 会连显式 null 一起忽略。

```python
class TodoUpdate(BaseModel):
    title: str | None = None
    done: bool | None = None

updates = payload.model_dump(exclude_unset=True)
```

相关：[高级/05-数据库与ORM.md](../03-高级/05-01-SQL与索引.md)

### 8.7 返回 ORM 对象报错（from_attributes）
**现象**：`ResponseValidationError`，提示 `Input should be a valid dictionary or instance of TodoOut`；或 `Object of type Todo is not JSON serializable`。
**原因**：响应模型只认 dict 或 Pydantic 模型；ORM 对象需要开启 `from_attributes` 才能按属性读取。
**解决**：Pydantic v2 在响应模型里配置 `model_config = ConfigDict(from_attributes=True)`，并用 `response_model=TodoOut` 声明；v1 的 `orm_mode = True` 不能与 v2 混用。

```python
from pydantic import BaseModel, ConfigDict


class TodoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
```

相关：[高级/05-数据库与ORM.md](../03-高级/05-01-SQL与索引.md)

### 8.8 改了代码没生效
**现象**：修改路由或返回值，浏览器和接口结果还是旧的。
**原因**：没开 `--reload`；reload 只监视已导入的模块；改了 `.env`、依赖或启动参数不会自动重载；旧进程还占着端口。
**解决**：用 `--reload --reload-dir app` 启动，先结束占用端口的旧进程；改 `.env`、依赖或启动参数后手动重启。验证是否真的换了代码：加一个返回版本号的 `/health`，或看启动日志。

相关：[高级/04-Web开发.md](../03-高级/04-01-HTTP与REST.md)

## 九、测试与调试

### 9.1 pytest 找不到用例 / 收集不到文件
**现象**：`collected 0 items`；明明写了测试，一个都没跑。
**原因**：文件名不是 `test_*.py`，函数不是 `test_*`，类不是 `Test*`；在错误目录执行；`testpaths` 指错。
**解决**：按命名约定改，在项目根执行 `py -m pytest --collect-only -q` 只看收集结果，再 `py -m pytest -q` 全量运行。

相关：[项目实战/03-测试与质量保障.md](../04-项目实战/03-测试与质量保障.md)

### 9.2 测试里 import 失败（pythonpath 配置）
**现象**：`ModuleNotFoundError: No module named 'app'`，但应用本身能启动。
**原因**：pytest 的导入根目录与项目根不一致；从子目录执行；没有使用项目的 venv。
**解决**：在 `pyproject.toml` 写 `[tool.pytest.ini_options]`，设置 `testpaths = ["tests"]` 和 `pythonpath = ["."]`，然后从项目根执行 `py -m pytest`。`pythonpath` 需要 pytest 7 及以上；老项目可在根目录放 `conftest.py` 或设置 `PYTHONPATH`。

相关：[项目实战/03-测试与质量保障.md](../04-项目实战/03-测试与质量保障.md)

### 9.3 测试之间互相影响
**现象**：单个跑通过，全量跑失败；换个顺序结果又不一样。
**原因**：模块级全局状态、单例、`lru_cache`、数据库未清理、`dependency_overrides` 没清、fixture 作用域过大。
**解决**：每个用例独立数据；在 `finally` 或 fixture 结束时 `app.dependency_overrides.clear()`；用 `tmp_path`、`monkeypatch`；避免共享可变对象。

```python
@pytest.fixture
def client():
    repo = InMemoryTodoRepository()
    app.dependency_overrides[get_repository] = lambda: repo
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
```

相关：[进阶/07-测试与调试.md](../02-进阶/07-测试与调试.md)

### 9.4 断点不生效、breakpoint() 进入后怎么操作
**现象**：加了 `breakpoint()` 但程序直接跑完；pytest 里卡住或提示无法从 stdin 读取。
**原因**：`PYTHONBREAKPOINT=0` 禁用了断点；pytest 默认捕获输入，需要 `-s`；IDE 调试器没附加到子进程或用错解释器。
**解决**：设置 `$env:PYTHONBREAKPOINT = "pdb"`；pytest 加 `-s`，如 `py -m pytest -s -k test_create`；或直接 `py -m pdb demo.py`。进入后常用命令：`n` 下一行、`s` 进入函数、`c` 继续、`l` 看代码、`p 表达式` 打印、`pp` 美化打印、`b 行号` 断点、`w` 调用栈、`q` 退出、`h` 帮助。

相关：[进阶/07-测试与调试.md](../02-进阶/07-测试与调试.md)

### 9.5 覆盖率报告怎么看
**现象**：报告一堆数字，不知道多少算合格。
**原因**：覆盖率只说明「哪些行被执行」，不说明断言是否有效。
**解决**：安装 `pytest-cov` 后执行 `py -m pytest --cov=app --cov-report=term-missing`，先看 `Missing` 列定位没跑到的行；再用 `--cov-report=html` 生成 `htmlcov/index.html` 逐文件查看；加 `--cov-branch` 统计分支。

相关：[项目实战/03-测试与质量保障.md](../04-项目实战/03-测试与质量保障.md)

## 十、数据库

### 10.1 sqlite3 database is locked
**现象**：`sqlite3.OperationalError: database is locked`。
**原因**：另一个连接持有写事务未提交；连接没关；多线程共用一个连接；长事务卡住。
**解决**：用 `with conn:` 自动提交或回滚，`finally` 里关闭，连接时设 `timeout=30`；并发写多时开 WAL `PRAGMA journal_mode=WAL`。SQLite 只适合单机、低并发写入。

```python
import sqlite3

conn = sqlite3.connect("todo.db", timeout=30)
try:
    with conn:
        conn.execute("INSERT INTO todo(title) VALUES (?)", ("学习",))
finally:
    conn.close()
```

相关：[高级/05-数据库与ORM.md](../03-高级/05-01-SQL与索引.md)

### 10.2 SQLAlchemy 忘了 commit / session 关闭
**现象**：接口返回 200，重启后数据没了；同一请求里查不到刚插入的记录。
**原因**：`session.add()` 只是把对象放进事务，没 `commit` 不会落库；session 未关闭导致连接泄漏。
**解决**：正常路径 `session.commit()`，需要立即读回时 `session.refresh(todo)`；FastAPI 依赖里用 `yield`，在 `finally` 中 `rollback` 和 `close`。

相关：[高级/05-数据库与ORM.md](../03-高级/05-01-SQL与索引.md)

### 10.3 连接池耗尽
**现象**：`sqlalchemy.exc.TimeoutError: QueuePool limit of size 5 overflow 10 reached, connection timed out, timeout 30.00`。
**原因**：session 没关闭；请求里开了长事务；每个请求新建 engine；worker 数远超池容量。
**解决**：确保每条路径都关闭 session；全局只建一个 engine；按并发调整 `pool_size`、`max_overflow`、`pool_timeout`，并加 `pool_pre_ping=True`。排查泄漏可临时打开 `echo=True` 看连接获取和归还。

相关：[高级/05-数据库与ORM.md](../03-高级/05-01-SQL与索引.md)

### 10.4 中文存入变问号
**现象**：写入「学习」后查出来是 `??`；终端显示正常，数据库里却是问号。
**原因**：MySQL 连接或表字符集不是 `utf8mb4`；客户端编码不对；早期用 GBK 写入的数据被错误转码。SQLite 本身按 UTF-8 存储。
**解决**：连接串加 `?charset=utf8mb4`，建库建表统一 `utf8mb4`；用 `SHOW VARIABLES LIKE 'character_set%'` 和 `SHOW CREATE TABLE todo` 核对。SQLite 出现问号，先确认是不是在 GBK 终端里看 UTF-8 数据。

相关：[高级/05-数据库与ORM.md](../03-高级/05-01-SQL与索引.md)

### 10.5 时区问题
**现象**：接口返回的时间比本地时间少 8 小时；`datetime.utcnow()` 出现弃用警告。
**原因**：存 UTC 还是本地时间没有约定；naive（无时区）与 aware（有时区）混用；SQLite 不保存时区。
**解决**：统一存 UTC aware 时间，展示时再转本地时区。

```python
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

now = datetime.now(timezone.utc)
print(now.astimezone(ZoneInfo("Asia/Shanghai")).isoformat())
```

Pydantic 会把 aware datetime 序列化成带 `+00:00` 或 `Z` 的字符串。SQLite 用 `DateTime(timezone=True)` 仍可能丢时区，读取后统一补 UTC。

相关：[高级/05-数据库与ORM.md](../03-高级/05-01-SQL与索引.md)

## 十一、学习 FAQ

### 11.1 看懂了但写不出来怎么办
看懂是识别，写出来是回忆和构造，两者不是一种能力。关掉教程，从空白文件重写当天的最小例子；写不出来只看一行提示再继续；把例子改一个需求，比如换输入、加校验、拆函数；每天固定输出 30 到 50 行可运行代码。判断标准不是「和答案一样」，而是「能独立跑通并解释每一行」。

相关：[基础/README.md](../01-基础/index.md)

### 11.2 要不要背 API
不用背全部。需要背的是常用容器操作、字符串格式化、文件读写、异常处理、虚拟环境命令。其余 API 记住「有这个能力」即可，用 IDE 补全和官方文档查参数。把反复查的十条整理成自己的速查表，比背一百个函数签名有效。

相关：[基础/04-字符串.md](../01-基础/04-字符串.md)

### 11.3 报错看不懂怎么办
先读最后一行，确定异常类型和消息；再搜原文，去掉路径、变量名和版本号；然后做最小复现，把无关代码删到十行以内；最后查官方文档或搜索「异常名 + 场景」。把每次解决的报错记一行「现象 → 原因 → 改法」，一个月后会发现高频错误就那么几类。

相关：[基础/09-错误与异常.md](../01-基础/09-错误与异常.md)

### 11.4 先学框架还是先学基础
先学到「能独立写一个读写文件、调用接口、处理异常的小脚本」，再上框架。框架会倒逼你补基础：路由逼你理解模块，依赖注入逼你理解函数和对象，ORM 逼你理解类和数据库。完全不懂函数、类、异常就学 FastAPI，只会在报错里打转；但也不必把语法书读完才开始，项目和基础交替推进最快。

相关：[项目实战/01-需求与架构设计.md](../04-项目实战/01-需求与架构设计.md)

### 11.5 学到什么程度可以找工作 / 做项目
能做项目：CRUD、数据库建模、接口设计、测试、部署、看日志，这五件事能独立完成。找工作还要加上数据结构与算法、计算机网络、操作系统、数据库原理，以及一个能讲清设计取舍的项目。作品比证书有用：把 `2-todo-api` 扩展出认证、分页、筛选、Docker 部署和测试覆盖率，再写清 README。

相关：[项目实战/05-复刻清单与扩展.md](../04-项目实战/05-复刻清单与扩展.md)

### 11.6 要不要学算法和数据结构
要，但分阶段。日常脚本先熟练 `list/dict/set` 的适用场景和复杂度；想走后端或面试，再系统学数组、链表、栈队列、哈希、树、排序、二分、动态规划。建议刷 100 到 150 道高频题，重点是能说出思路和复杂度，而不是背代码。Python 的 `dict`、`set`、`heapq`、`collections.deque` 要会用。

相关：[基础/05-列表-元组-字典-集合.md](../01-基础/05-01-列表与容器选型.md)

### 11.7 英语不好能不能学
能。编程英语的词汇量很小，报错句式高度重复。先记住 50 个高频词：`expected`、`unexpected`、`invalid`、`missing`、`argument`、`attribute`、`module`、`indentation`、`permission`、`timeout`。读文档先用翻译，再对照英文原文确认关键词；坚持读官方 tutorial 和报错原文，三个月后阅读速度会明显提升。

相关：[基础/01-环境与运行.md](../01-基础/01-环境与运行.md)

### 11.8 每天学多久、怎么安排
每天 60 到 90 分钟，贵在连续。建议结构：20 分钟读概念，40 分钟写代码，10 分钟记录错题和总结。每周一个主题，周末做一个小项目或把本周代码重构一次。不要只看视频，也不要一整天配环境；遇到卡点超过 30 分钟就记录现象、先跳过，第二天再查。

相关：[README.md](index.md)

## 十二、快速自查清单

| 报错关键词 | 最可能原因 | 跳转 |
|---|---|---|
| `'python' 不是内部或外部命令` | PATH 里没有 Python | 1.1 |
| 输出 `('你好',)` | 实际跑了 2.7 | 1.1 |
| `'py' 不是内部或外部命令` | 没装 py launcher | 1.2 |
| `因为在此系统上禁止运行脚本` | PowerShell 执行策略 | 1.5 |
| `'pip' 不是内部或外部命令` | Scripts 不在 PATH | 2.1 |
| `ReadTimeoutError` / `SSLError` | 网络、代理、证书 | 2.2 |
| `ModuleNotFoundError` | 没装、装错环境、同名文件遮蔽 | 2.4、3.1 |
| `cannot import name ... partially initialized` | 循环导入 | 3.2 |
| `attempted relative import with no known parent package` | 直接运行包内文件 | 3.4 |
| `IndentationError` / `TabError` | 缩进错误、Tab 与空格混用 | 4.1 |
| `SyntaxError: invalid syntax` | 括号、冒号、中文标点 | 4.2 |
| `NameError` | 拼写错误、未导入、作用域 | 4.3 |
| `UnboundLocalError` | 函数内赋值后先读取 | 4.3 |
| `TypeError: can only concatenate str` | 字符串与数字相加 | 4.4 |
| `'NoneType' object has no attribute` | 上游返回了 None | 4.7 |
| `KeyError` | 字典键不存在 | 4.6 |
| `IndexError` | 索引越界或空列表 | 4.6 |
| `ValueError: invalid literal for int()` | 字符串不是合法整数 | 4.5 |
| `SyntaxError: leading zeros in decimal integer` | `010` 前导零，八进制要写 `0o` | 4.9.1 |
| `bin()` 输出带 `0b` | 返回的是字符串 | 4.9.3 |
| 负数显示 `-0b101` | 任意精度整数、补码要用掩码 | 4.9.4 |
| `UnicodeDecodeError: 'gbk' codec` | `open` 没写 encoding | 5.1 |
| `UnicodeEncodeError` | 终端或输出编码不支持 | 5.2 |
| `FileNotFoundError` | 相对路径基准目录不对 | 5.5 |
| `PermissionError` / `WinError 32` | 无权限、文件被占用 | 5.6 |
| 中文变成 `\u5b66\u4e60` | json 默认 `ensure_ascii=True` | 5.8 |
| 默认参数越调越长 | 可变默认参数共享 | 6.1 |
| 改一个列表另一个也变 | 浅拷贝或共享引用 | 6.5 |
| 删除元素漏掉一半 | 迭代时修改列表 | 6.6 |
| `RuntimeError: ... bootstrapping phase` | 多进程缺少 `__main__` 保护 | 7.1 |
| `<coroutine ...>` / `never awaited` | 忘记 `await` | 7.4 |
| `Event loop is closed` / `already running` | 重复调用 `asyncio.run` | 7.5 |
| `Could not import module "app.main"` | 目录、环境或变量名不对 | 8.1 |
| `[WinError 10048]` | 端口被占用 | 8.2 |
| 404 / 405 / 422 / 307 | 路径、方法、校验、尾斜杠 | 8.3 |
| `blocked by CORS policy` | 缺少 CORS 中间件或来源不匹配 | 8.4 |
| PATCH 后字段变成 null | 没排除未设置的字段 | 8.6 |
| `ResponseValidationError` | 响应模型缺 `from_attributes` | 8.7 |
| `collected 0 items` | 测试命名或目录不对 | 9.1 |
| `database is locked` | SQLite 事务未提交、连接未关 | 10.1 |
| `QueuePool limit ... reached` | session 未关闭、池太小 | 10.3 |
| 时间差 8 小时 | naive 与 aware 时区混用 | 10.5 |

排查三步法：先读最后一行确定异常类型；再看最后一个属于自己项目的文件和行号；最后用本章对应小节的最小复现验证。一次只改一个变量，改完立刻重跑，不要同时动三处再猜哪处生效。


## 学习导航

- 返回[Python 学习路线](../index.md)。
