---
title: "Docker与Compose"
description: "Python 高级：Docker与Compose，含原资料示例、练习与排错线索。"
stage: "03-高级"
source: "D:/study/小满zs/Python Agent/docs/高级/07-部署与Docker.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# Docker与Compose

<MechanismDiagram id="ops-image-container-lifecycle" title="镜像与容器：不可变产物和可变运行实例分开" />

**读图：** 左列把受控构建上下文和锁定依赖生成镜像，再以具体身份、配置和挂载创建运行实例。右列区分实例主进程、健康就绪与停止后的资源；重启一般保留该容器可写层，重建则创建新实例，不能把临时层当持久数据承诺。箭头是产物到运行的关系，标签文字不证明当前代码版本，需镜像身份和业务探测。

> **来源说明**：本页整理自用户提供的本地资料「高级/07-部署与Docker.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。


本来源按连续一级知识块整理为 3 页：[ASGI生产进程与代理](07-01-ASGI生产进程与代理.md) · [Docker与Compose](07-02-Docker与Compose.md) · [健康检查日志与交付验收](07-03-健康检查日志与交付验收.md)。所有正文均保留；本页对应原稿第 167–313 行。

## 本页跟学准备

**目标与概念**：理解“Docker与Compose”解决的问题，运行本页原稿中的示例，并能解释输入、输出和适用范围。

**前置**：先完成[ASGI生产进程与代理](07-01-ASGI生产进程与代理.md)，本页延续同一个来源文件的代码与术语。示例保留了原稿的执行顺序；出现前面定义的变量、类或应用对象时，先补上对应定义，不要把依赖上下文的代码片段直接当独立程序。

### 来源前置上下文

> 一句话：解决「本地能跑、上线就挂」的问题，把服务以可复制、可监控、可回滚的方式跑在服务器和容器里。

## 原稿知识点与操作

## 7. Docker 基础概念

| 概念 | 含义 | 类比 |
|---|---|---|
| 镜像 image | 只读模板，含代码、依赖、系统库 | 类 |
| 容器 container | 镜像的运行实例 | 对象 |
| 仓库 registry | 存放镜像的服务 | 应用商店 |
| Dockerfile | 构建镜像的脚本 | 构建说明书 |
| 数据卷 volume | 独立于容器生命周期的存储 | 外接硬盘 |
| 端口映射 | 宿主机端口 → 容器端口 | 门牌转发 |

容器文件系统是临时的，删除容器就丢失。数据库、上传文件必须挂 volume 或写外部服务。

## 8. Dockerfile 完整示例

```dockerfile
# 1. 固定小版本，避免 latest 漂移
FROM python:3.12-slim

# 2. 容器内 Python 行为
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TZ=Asia/Shanghai

# 3. slim 镜像没有时区数据
RUN apt-get update \
    && apt-get install -y --no-install-recommends tzdata \
    && rm -rf /var/lib/apt/lists/*

# 4. 工作目录
WORKDIR /app

# 5. 先复制依赖清单，利用缓存
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# 6. 创建非 root 用户，再复制代码
RUN useradd --create-home --uid 10001 appuser
COPY --chown=appuser:appuser app ./app

USER appuser
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2).status == 200 else 1)"]

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

| 行 | 作用 | 为什么这样写 |
|---|---|---|
| `FROM python:3.12-slim` | 基础镜像 | 体积小；不用 `latest`，构建可复现 |
| `PYTHONUNBUFFERED=1` | 日志不缓冲 | 否则 `docker logs` 看不到实时输出 |
| `TZ` + `tzdata` | 设置时区 | slim 默认 UTC 且缺少时区库 |
| 先 `COPY requirements.txt` | 拆分层 | 只改代码时依赖层命中缓存 |
| `pip install --no-cache-dir` | 装依赖 | 不保留 pip 缓存 |
| `useradd` + `USER` | 非 root 运行 | 降低容器逃逸影响面 |
| `COPY --chown` | 复制代码 | 避免 root 属主导致无法写 |
| `HEALTHCHECK` | 健康检查 | slim 没有 curl，用标准库 urllib |
| `CMD [...]` | 启动命令 | JSON 数组形式，信号能正确传递 |

基础镜像 `python:3.12-slim` 适合大多数服务；`python:3.12-alpine` 更小，但 musl 导致部分 wheel 不可用。示例项目的 `requirements.txt` 把 `pytest`、`httpx` 也放进去了，实际项目建议拆成 `requirements.txt` 与 `requirements-dev.txt`。

## 9. .dockerignore

```text
.venv/
__pycache__/
*.py[cod]
.pytest_cache/
.ruff_cache/
.mypy_cache/
.git/
.env
*.log
tests/
dist/
build/
```

没有它，`docker build` 会把整个目录（包括 `.venv` 里几千个文件）发给 Docker 守护进程，构建慢，还可能把密钥打进镜像。

## 10. 常用 Docker 命令

```powershell
docker build -t todo-api:0.1.0 .
docker run -d --name todo-api -p 8000:8000 --env-file .env todo-api:0.1.0
docker ps
docker logs -f --tail 100 todo-api
docker exec -it todo-api sh
docker stop todo-api
```

`-p 8000:8000` 是「宿主机端口:容器端口」。容器内必须监听 `0.0.0.0`，监听 `127.0.0.1` 时宿主机转发不进去。启动失败时用 `docker run --rm -it --entrypoint sh todo-api:0.1.0` 进容器手动排查。

## 11. docker compose 编排

```yaml
services:
  api:
    build: .
    image: todo-api:0.1.0
    ports:
      - "8000:8000"
    env_file:
      - .env
    environment:
      DATABASE_URL: postgresql+psycopg://todo:todo@db:5432/todo
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2).status == 200 else 1)"]
      interval: 30s
      timeout: 3s
      retries: 3

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: todo
      POSTGRES_PASSWORD: todo
      POSTGRES_DB: todo
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U todo -d todo"]
      interval: 5s
      timeout: 3s
      retries: 10
    restart: unless-stopped

volumes:
  pgdata:
```

```powershell
docker compose up -d --build
docker compose logs -f api
docker compose down
docker compose down -v      # 连数据卷一起删，慎用
```

`depends_on` 配 `condition: service_healthy` 才会等数据库真正可用；只写 `depends_on: [db]` 仅保证启动顺序。示例项目当前用内存仓库，接 PostgreSQL 还需安装 `psycopg` 并补数据库层，`DATABASE_URL` 只是演示配置方式。Compose v2 已不需要顶层 `version`。


## 本页练习与验收

选择本页一个完整示例，在项目虚拟环境中运行，再改变至少一个输入并预测输出。记录“Docker与Compose”中的一个边界情况、实际结果和原因；可以脱离原例写出等价的小程序后，再读下一知识点。本组最后一页保留来源的常见坑与自测清单，也可随时回看。


## 学习导航

- 上一知识点：[ASGI生产进程与代理](07-01-ASGI生产进程与代理.md)
- 下一知识点：[健康检查日志与交付验收](07-03-健康检查日志与交付验收.md)
- 返回[阶段目录](./index.md)或[Python 学习路线](../index.md)。
