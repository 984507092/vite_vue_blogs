# Python Todo API 学习示例

来源：用户提供的 Python Agent/2-todo-api。项目代码、8 个测试函数与依赖声明按来源保留；2026-12-04 在独立 uv Python 3.14 环境运行了配套测试，结果为 8 passed，有一条 Starlette/httpx 弃用提醒。读者安装的依赖版本可能不同，仍应自行运行验证。原写作日期未知，导入核对日期：2026-12-04。

配套学习文档：返回站点 /view/learning/python/04-项目实战/。

## 准备与运行

项目 pyproject.toml 要求 Python >=3.10。先在自己的终端检查解释器版本；原资料里特定电脑的 Python 2.7/3.14.3 不代表你的环境。

Windows PowerShell，在解压后的 python-todo-api 目录中执行：

```powershell
py -3 --version
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

macOS/Linux 可把创建命令改为 python3 -m venv .venv，后续使用 .venv/bin/python。打开 http://127.0.0.1:8000/docs 试用 CRUD，/health 查看健康状态。

## 自行验证

```powershell
.venv\Scripts\python.exe -m pytest -v
```

以终端实际输出判断结果。示例使用进程内存存储，重启清空，也不适合多个 worker 共享数据。SQLite、JWT、搜索等是文档扩展练习，未实现。Dockerfile 及 .env.example 为学习配置，真实密钥应由自己的部署环境提供。
