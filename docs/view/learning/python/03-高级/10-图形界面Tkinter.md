---
title: "图形界面 Tkinter"
description: "Python 高级：图形界面 Tkinter，含原资料示例、练习与排错线索。"
stage: "03-高级"
source: "D:/study/小满zs/Python Agent/docs/高级/10-图形界面Tkinter.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

> **来源说明**：本页整理自用户提供的本地资料「高级/10-图形界面Tkinter.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。

# 10 图形界面 Tkinter

> 一句话：解决「脚本只能在终端跑、不会敲命令的人用不了」的问题，用标准库 Tkinter 把功能封装成双击就能打开的小窗口程序。

## 1. GUI 程序的基本结构

命令行程序从上到下执行完就退出；GUI 程序先把界面摆好，然后一直等用户操作。它由四部分组成：

| 部分 | 作用 | 例子 |
|---|---|---|
| 窗口 | 承载一切的顶层容器 | `tk.Tk()` |
| 组件树 | 父子关系决定显示层级 | 窗口 → Frame → Button |
| 布局 | 决定组件的位置和大小 | `pack` / `grid` / `place` |
| 事件循环 | 不断取事件并调用回调 | `root.mainloop()` |

组件树里每个组件只有一个父容器，父容器销毁时子组件一起消失：

```text
root (Tk)
├── menubar (Menu)
├── top_frame (Frame)
│   ├── entry (Entry)
│   └── add_button (Button)
└── listbox (Listbox)
```

事件循环是死循环：系统把点击、按键、重绘放进队列，Tk 逐个取出并执行回调。所以 `mainloop()` 不会返回，直到窗口被销毁，你写的函数只是被它调用。

## 2. Tkinter 还值得学吗

| 维度 | Tkinter | PyQt6 / PySide6 | Web 界面 |
|---|---|---|---|
| 安装 | 标准库，零依赖 | 需 pip 安装，包体大 | 需浏览器 + 服务端 |
| 学习成本 | 低，一天上手 | 中高，信号槽、模型视图 | 中，需 HTML/CSS/JS |
| 界面美观 | 一般，ttk 可改善 | 接近原生，可深度定制 | 取决于前端 |
| 打包体积 | 小，约 10 MB 起 | 大，常超 50 MB | 无需客户端 |
| 多人在线 | 不支持 | 不支持 | 天然支持 |
| 适合 | 小工具、内部脚本、教学 | 商业桌面软件 | 多人协作、跨设备 |

选择规则：给自己或同事做小工具选 Tkinter；正式销售的桌面软件选 Qt；要让不同设备访问就选 Web。不要用 Tkinter 硬做复杂商业界面，也不必给本地小脚本套 Electron。

## 3. 最小窗口

```python
import tkinter as tk

root = tk.Tk()                      # 主窗口，一个程序只能有一个
root.title("第一个窗口")
root.geometry("480x320+200+150")    # 宽x高+距屏幕左+距屏幕上

tk.Label(root, text="你好，Tkinter").pack(pady=40)
root.mainloop()                     # 进入事件循环，阻塞在这里
```

三个要点：`geometry` 格式是 `宽x高+x+y`，中间是小写 `x`；组件创建后必须调用布局方法才显示；`mainloop()` 之后的代码要等窗口关闭才执行。窗口本身还能设置 `resizable(False, False)` 锁定大小、`minsize(320, 200)` 限制最小尺寸、`iconbitmap("app.ico")` 换图标。

## 4. 三种布局管理器

| 管理器 | 定位方式 | 适合 | 缺点 |
|---|---|---|---|
| `pack` | 按添加顺序贴边排列 | 上下分区、工具栏、竖排 | 精细对齐困难 |
| `grid` | 行列网格 | 表单、计算器、对齐的界面 | 需要规划行列 |
| `place` | 绝对坐标或比例 | 画布叠放、精确覆盖 | 缩放时不自适应 |

`pack` 常用 `side`（top/bottom/left/right）、`fill`（x/y/both）、`expand`（是否占满剩余空间）：

```python
import tkinter as tk

root = tk.Tk()
root.geometry("360x200")
tk.Label(root, text="顶部", bg="#dde").pack(side="top", fill="x")
tk.Label(root, text="左侧", bg="#ded").pack(side="left", fill="y")
tk.Label(root, text="中间").pack(expand=True)
root.mainloop()
```

`grid` 用 `row`、`column` 定位，`sticky` 控制拉伸方向（n/s/e/w），`columnconfigure` 设置列权重：

```python
import tkinter as tk
from tkinter import ttk

root = tk.Tk()
root.geometry("320x160")
ttk.Label(root, text="用户名").grid(row=0, column=0, padx=8, pady=8, sticky="e")
ttk.Entry(root).grid(row=0, column=1, padx=8, pady=8, sticky="we")
ttk.Label(root, text="密码").grid(row=1, column=0, padx=8, pady=8, sticky="e")
ttk.Entry(root, show="*").grid(row=1, column=1, padx=8, pady=8, sticky="we")
ttk.Button(root, text="登录").grid(row=2, column=0, columnspan=2, pady=8)
root.columnconfigure(1, weight=1)   # 第二列跟随窗口变宽
root.mainloop()
```

`place` 适合精确定位，`x`/`y` 是绝对坐标，`relx`/`rely` 是 0 到 1 的比例，例如 `tk.Button(root, text="右下角").place(relx=1.0, rely=1.0, anchor="se")`。

**混用限制**：同一个父容器不能同时用 `pack` 和 `grid`，否则报 `TclError: cannot use geometry manager grid inside ... which already has slaves managed by pack`。解决办法是用 `Frame` 分区，外层一种、内层另一种：

```python
root = tk.Tk()
root.geometry("400x220")
top = tk.Frame(root, bg="#eef")
top.pack(fill="x")                  # 外层 pack 分上下
tk.Label(top, text="顶部区域").pack(side="left", padx=8, pady=8)
bottom = tk.Frame(root)
bottom.pack(fill="both", expand=True)
for i in range(2):
    for j in range(2):
        tk.Button(bottom, text=f"按钮{i}-{j}").grid(row=i, column=j, padx=6, pady=6)
root.mainloop()
```

## 5. 常用组件

| 组件 | 用途 | 关键参数 |
|---|---|---|
| `Label` | 显示文字或图片 | `text`、`textvariable`、`image` |
| `Button` | 点击触发命令 | `text`、`command`、`state` |
| `Entry` | 单行输入 | `textvariable`、`show`、`width` |
| `Text` | 多行文本编辑 | `height`、`width`、`wrap` |
| `Listbox` | 列表选择 | `selectmode`、`height` |
| `Combobox` | 下拉选择（ttk） | `values`、`state="readonly"` |
| `Checkbutton` | 多选勾选 | `variable`、`onvalue`/`offvalue` |
| `Radiobutton` | 单选 | `variable`、`value` |
| `Scale` | 拖动选数值 | `from_`、`to`、`orient` |
| `Frame` | 容器分组 | `padding`、`relief` |
| `LabelFrame` | 带标题的容器 | `text`、`padding` |
| `Canvas` | 画图、自定义绘制 | `width`、`height`、`bg` |
| `Menu` | 菜单栏、右键菜单 | `tearoff=0` |

下面把主要组件放在一起，可直接运行观察：

```python
import tkinter as tk
from tkinter import ttk

root = tk.Tk()
root.title("常用组件演示")
root.geometry("460x420")

ttk.Label(root, text="标签 Label").pack(pady=4)
ttk.Entry(root).pack(fill="x", padx=10, pady=4)
ttk.Combobox(root, values=["Python", "Go", "Rust"], state="readonly").pack(padx=10, pady=4)

check = tk.BooleanVar(value=True)
ttk.Checkbutton(root, text="同意协议", variable=check).pack(anchor="w", padx=10)
choice = tk.StringVar(value="A")
row = ttk.Frame(root)
row.pack(anchor="w", padx=10)
for value in ("A", "B", "C"):
    ttk.Radiobutton(row, text=value, value=value, variable=choice).pack(side="left")

ttk.Scale(root, from_=0, to=100, orient="horizontal").pack(fill="x", padx=10, pady=6)
group = ttk.LabelFrame(root, text="多行文本")
group.pack(fill="both", expand=True, padx=10, pady=6)
text = tk.Text(group, height=5, wrap="word")
text.pack(fill="both", expand=True, padx=4, pady=4)
listbox = tk.Listbox(root, height=3)
listbox.pack(fill="x", padx=10)
listbox.insert(tk.END, "第一项", "第二项", "第三项")

canvas = tk.Canvas(root, height=80, bg="white")
canvas.pack(fill="x", padx=10, pady=6)
canvas.create_rectangle(10, 10, 90, 60, outline="blue")
canvas.create_oval(110, 10, 190, 60, fill="#9cf")
canvas.create_text(220, 35, text="Canvas 绘图", anchor="w")
root.mainloop()
```

`Text` 的索引用 `"行.列"` 表示，`"1.0"` 是第一行第零列，`"end"` 是末尾。`Listbox.curselection()` 返回选中项下标元组，没选中时为空。

## 6. 事件绑定

| 对比 | `command` | `bind` |
|---|---|---|
| 写法 | `Button(command=func)` | `widget.bind("<Button-1>", func)` |
| 回调参数 | 无 | 接收一个 `event` 对象 |
| 触发来源 | 组件默认动作 | 任意事件，可绑键盘、鼠标、焦点 |
| 适合 | 按钮点击、菜单项 | 回车提交、快捷键、双击、右键 |

事件对象常用属性：`event.widget` 是触发组件，`event.x`/`event.y` 是相对组件左上角的坐标，`x_root`/`y_root` 是相对屏幕的坐标，`event.keysym` 是键名（如 `Return`、`Escape`），`event.char` 是实际字符，`event.num` 是鼠标键编号（左 1、中 2、右 3）。

```python
import tkinter as tk

root = tk.Tk()
root.geometry("420x260")
status = tk.StringVar(value="等待操作")
tk.Label(root, textvariable=status).pack(pady=8)

entry = tk.Entry(root)
entry.pack(fill="x", padx=20, pady=8)
entry.bind("<Return>", lambda event: status.set(f"回车提交：{entry.get()}"))
entry.bind("<Escape>", lambda event: entry.delete(0, tk.END))
entry.focus_set()

box = tk.Label(root, text="点我或双击我", bg="#ddd", height=4)
box.pack(fill="x", padx=20, pady=8)
box.bind("<Button-1>", lambda event: status.set(f"左键 ({event.x}, {event.y})"))
box.bind("<Double-Button-1>", lambda event: status.set("双击"))
box.bind("<Button-3>", lambda event: status.set("右键"))

root.bind("<Control-s>", lambda event: status.set("按下 Ctrl+S"))
root.mainloop()
```

`command=func` 传函数对象，不能写成 `func()`，否则创建窗口时就执行一次，点击反而没反应。需要传参时写 `lambda: func(参数)`。

## 7. 变量类

变量类让界面和数据双向同步：改变量，界面立刻更新；用户输入，变量立刻变化。

| 变量类 | 类型 | 典型组件 |
|---|---|---|
| `StringVar` | `str` | `Entry`、`Label`、`Combobox` |
| `IntVar` | `int` | `Scale`、`Spinbox`、`Radiobutton` |
| `BooleanVar` | `bool` | `Checkbutton` |
| `DoubleVar` | `float` | `Scale`、数值输入 |

用法统一：`var.get()` 取值，`var.set(值)` 赋值，组件用 `textvariable=` 或 `variable=` 绑定。

```python
import tkinter as tk

root = tk.Tk()
root.geometry("420x300")
name = tk.StringVar(value="张三")
count = tk.IntVar(value=0)
enabled = tk.BooleanVar(value=True)

def on_name_change(*args: str) -> None:
    # trace 回调固定接收 name、index、mode 三个参数
    print("名字变为:", name.get())

name.trace_add("write", on_name_change)

tk.Label(root, text="姓名").pack(anchor="w", padx=12, pady=(12, 0))
tk.Entry(root, textvariable=name).pack(fill="x", padx=12)
tk.Label(root, textvariable=name).pack(pady=6)          # 输入时同步变化

tk.Label(root, text="数量").pack(anchor="w", padx=12)
tk.Scale(root, from_=0, to=10, orient="horizontal", variable=count).pack(fill="x", padx=12)
tk.Checkbutton(root, text="启用", variable=enabled).pack(anchor="w", padx=12, pady=6)
root.mainloop()
```

`trace_add("write", 回调)` 在 `set` 和用户输入时都会触发。回调必须能接收参数，统一写 `*args`；取消监听用 `trace_remove("write", 回调名)`，所以回调要保存成具名函数。

## 8. 对话框

| 模块 | 常用函数 | 返回值 |
|---|---|---|
| `messagebox` | `showinfo` / `showwarning` / `showerror` | 无 |
| `messagebox` | `askyesno` / `askokcancel` | `bool` |
| `filedialog` | `askopenfilename` / `asksaveasfilename` | 路径，取消为空串 |
| `filedialog` | `askdirectory` | 目录路径 |
| `simpledialog` | `askstring` / `askinteger` / `askfloat` | 输入值，取消为 `None` |

```python
import tkinter as tk
from tkinter import filedialog, messagebox, simpledialog

root = tk.Tk()
root.geometry("400x240")
result = tk.StringVar(value="等待操作")
tk.Label(root, textvariable=result, wraplength=360).pack(pady=12)

def confirm() -> None:
    ok = messagebox.askyesno("确认", "确定要删除吗？")
    result.set("已删除" if ok else "已取消")

def choose(save: bool = False) -> None:
    picker = filedialog.asksaveasfilename if save else filedialog.askopenfilename
    path = picker(title="选择文本文件", filetypes=[("文本文件", "*.txt")])
    if path:
        result.set(path)

def ask_name() -> None:
    text = simpledialog.askstring("输入", "请输入你的名字：")
    if text:
        result.set(f"你好，{text}")

for label, func in (("信息", lambda: messagebox.showinfo("提示", "这是一条普通信息")),
                    ("确认删除", confirm), ("打开", lambda: choose(False)),
                    ("保存", lambda: choose(True)), ("输入名字", ask_name)):
    tk.Button(root, text=label, width=12, command=func).pack(pady=3)
root.mainloop()
```

对话框是模态的：弹出后主窗口被锁住，处理完才能继续。不要在回调里做耗时操作，否则界面假死。

## 9. 菜单栏与右键菜单

菜单栏通过 `root.config(menu=...)` 安装，右键菜单用 `tk_popup` 在鼠标位置弹出。

```python
import tkinter as tk
from tkinter import messagebox

root = tk.Tk()
root.geometry("460x300")
text = tk.Text(root, wrap="word")
text.pack(fill="both", expand=True)

def new_file() -> None:
    text.delete("1.0", tk.END)

menubar = tk.Menu(root)
file_menu = tk.Menu(menubar, tearoff=0)        # 去掉可撕下的虚线
file_menu.add_command(label="新建", accelerator="Ctrl+N", command=new_file)
file_menu.add_command(label="保存", accelerator="Ctrl+S",
                      command=lambda: messagebox.showinfo("保存", "这里演示保存逻辑"))
file_menu.add_separator()
file_menu.add_command(label="退出", command=root.destroy)
menubar.add_cascade(label="文件", menu=file_menu)
menubar.add_command(label="关于", command=lambda: messagebox.showinfo("关于", "菜单演示 1.0"))
root.config(menu=menubar)

root.bind("<Control-n>", lambda event: new_file())   # accelerator 只是文字，快捷键要自己绑

context = tk.Menu(root, tearoff=0)
context.add_command(label="清空", command=new_file)

def show_context(event: tk.Event) -> None:
    try:
        context.tk_popup(event.x_root, event.y_root)   # 用屏幕坐标
    finally:
        context.grab_release()

text.bind("<Button-3>", show_context)
root.mainloop()
```

`accelerator` 只负责显示提示文字，不会自动绑定快捷键。右键菜单必须用 `x_root`、`y_root`，用 `x`、`y` 会偏到组件内部坐标系。

## 10. 综合实例：待办清单 GUI

需求：输入框添加任务，列表展示，双击标记完成，按钮删除，数据存到同目录 `todos.json`，关闭窗口自动保存。

```python
import json
import sys
import tkinter as tk
from pathlib import Path
from tkinter import messagebox, ttk

DATA_FILE = Path(sys.executable if getattr(sys, "frozen", False) else __file__).parent / "todos.json"

class TodoApp:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        root.title("待办清单")
        root.geometry("480x420")
        self.todos: list[dict] = []
        self._build_ui()
        self._load()
        self._refresh()
        root.protocol("WM_DELETE_WINDOW", self.on_close)

    def _build_ui(self) -> None:
        top = ttk.Frame(self.root, padding=8)
        top.pack(fill="x")
        self.entry = ttk.Entry(top)
        self.entry.pack(side="left", fill="x", expand=True)
        self.entry.bind("<Return>", lambda event: self.add_todo())
        ttk.Button(top, text="添加", command=self.add_todo).pack(side="left", padx=4)
        ttk.Button(top, text="完成", command=self.toggle_done).pack(side="left")
        ttk.Button(top, text="删除", command=self.delete_todo).pack(side="left", padx=4)
        body = ttk.Frame(self.root, padding=(8, 0, 8, 8))
        body.pack(fill="both", expand=True)
        self.listbox = tk.Listbox(body, selectmode="extended")
        self.listbox.pack(fill="both", expand=True)
        self.listbox.bind("<Double-Button-1>", lambda event: self.toggle_done())

    def add_todo(self) -> None:
        text = self.entry.get().strip()
        if not text:
            messagebox.showwarning("提示", "内容不能为空")
            return
        self.todos.append({"text": text, "done": False})
        self.entry.delete(0, tk.END)
        self._save()
        self._refresh()

    def _selected(self) -> int | None:
        selected = self.listbox.curselection()
        return selected[0] if selected else None

    def toggle_done(self) -> None:
        index = self._selected()
        if index is None:
            messagebox.showinfo("提示", "请先选中一项")
            return
        self.todos[index]["done"] = not self.todos[index]["done"]
        self._save()
        self._refresh()

    def delete_todo(self) -> None:
        index = self._selected()
        if index is None:
            messagebox.showinfo("提示", "请先选中一项")
            return
        if messagebox.askyesno("确认", f"删除「{self.todos[index]['text']}」？"):
            del self.todos[index]
            self._save()
            self._refresh()

    def _refresh(self) -> None:
        self.listbox.delete(0, tk.END)
        for item in self.todos:
            mark = "[已完成]" if item["done"] else "[待办]"
            self.listbox.insert(tk.END, f"{mark} {item['text']}")

    def _load(self) -> None:
        if not DATA_FILE.exists():
            return
        try:
            raw = json.loads(DATA_FILE.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            messagebox.showwarning("提示", "todos.json 读取失败，将以空列表启动")
            return
        if isinstance(raw, list):
            self.todos = [
                {"text": str(item["text"]), "done": bool(item.get("done", False))}
                for item in raw if isinstance(item, dict) and "text" in item
            ]

    def _save(self) -> None:
        DATA_FILE.write_text(json.dumps(self.todos, ensure_ascii=False, indent=2), encoding="utf-8")

    def on_close(self) -> None:
        self._save()
        self.root.destroy()


if __name__ == "__main__":
    window = tk.Tk()
    TodoApp(window)
    window.mainloop()
```

运行 `py todo_gui.py`，添加任务后关闭窗口，同目录会生成 `todos.json`，再运行数据还在。文件读写用 UTF-8，中文不会乱码；编码与字节的关系可回看 [进制与位运算](../01-基础/10-进制与位运算.md)。

## 11. 用 PyInstaller 打包成 exe

```powershell
py -m pip install pyinstaller
py -m PyInstaller --noconfirm --onefile --windowed --name TodoApp todo_gui.py
```

| 参数 | 作用 |
|---|---|
| `--onefile` | 打成一个 exe，便于分发 |
| `--onedir` | 打成一个目录，启动更快，默认 |
| `--windowed` | 不显示黑色控制台 |
| `--name` | 生成的 exe 名称 |
| `--icon app.ico` | 设置图标，必须是 `.ico` |
| `--add-data "data.json;."` | 捆绑额外文件，Windows 用分号 |

产物在 `dist/TodoApp.exe`，`build/` 和 `*.spec` 可以删除或写进 `.gitignore`。注意事项：`--onefile` 每次启动都要解压到临时目录，首次较慢；未签名的单文件容易被杀毒软件误报；图片、字体要用 `--add-data` 显式带上；打包必须在目标平台上进行。

## 12. 常见坑

1. **`mainloop()` 后面写业务代码**。它阻塞到窗口关闭才返回，后面的代码不是「显示后执行」。要启动后做事，用 `root.after(0, 函数)`。
2. **在子线程里直接改 UI**。Tkinter 不是线程安全的，工作线程改组件可能崩溃。让线程把结果放进 `queue.Queue`，主线程用 `root.after(100, 轮询)` 取出再更新。
3. **`grid` 和 `pack` 混用**。同一个父容器混用立刻报 `TclError`，检查是否忘了给某块套 `Frame`。
4. **窗口关闭不保存**。默认点关闭直接销毁，需要保存就用 `root.protocol("WM_DELETE_WINDOW", on_close)` 接管。
5. **`PhotoImage` 不显示**。图片对象被局部变量回收后只剩空白，要保存为 `self.logo` 这类实例属性。
6. **用 `while True` + `time.sleep` 做定时**。它会卡住事件循环，改用 `root.after(毫秒, 回调)` 递归调度。
7. **`command` 写成 `func()`**。创建窗口时就执行一次，点击反而没反应，正确写法是 `command=func`。

## 13. 自测清单

1. 创建 500x300 窗口，放一个标签和一个按钮，点击按钮把标签改成当前时间。
2. 用 `grid` 写三行两列登录表单，第二列随窗口拉伸，并能用回车提交。
3. 说明 `command` 与 `bind` 的区别，写出「按 Esc 清空输入框」的绑定代码。
4. 用 `StringVar` 把输入框和标签双向绑定，用 `trace_add` 打印每次变化。
5. 给待办清单加「全部清除」按钮，删除前 `askyesno` 确认，并说明数据文件为什么写在 exe 同目录。

> 下一篇：`11-网络编程.md`。界面解决「人怎么用」，网络解决「程序之间怎么通信」。


## 学习导航

- 上一知识点：[路由与 APIRouter](09-路由与APIRouter.md)
- 下一知识点：[网络编程](11-网络编程.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
