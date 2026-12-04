# Agent Lab

配套 51 篇 Agent 深度课程。Python 3.11+，标准库实验不需要模型密钥，不访问网络，不启动浏览器。目录 lessons/ 每课一个完整脚本；agent_lab.py 是资料研究助手执行核心。

## 运行

在本目录执行：

```sh
py -3 agent_lab.py "工具权限"
py -3 -m unittest -v test_agent_lab test_lesson_scripts
```

macOS/Linux 可把 py -3 换成 python3。单课命令为 py -3 lessons/lesson_01.py。

## 真实 LangGraph 对照

创建自己的虚拟环境，安装 requirements-langgraph.txt，再运行 test_langgraph_demo.py。也可隔离运行：

```sh
uv run --no-project --python 3.14 --with langgraph==1.2.25 python -m unittest -v test_langgraph_demo
```

版本由 2026-12-04 官方 PyPI 核对并实际测试。InMemorySaver 只适合同进程实验，不是跨进程持久后端。示例 publish 只更新内存布尔值，不外发。

## 实现与限制

- 已实现：指定本地资料搜索读取、参数白名单、步数和工具预算、已读引用检查、SQLite 修订检查、预览内容与主体绑定。
- 模拟：模型决策是 ScriptedModel，GUI、MCP、沙箱等课例只解释机制。
- 未实现或未验证：真实模型语义质量、生产账户鉴权、外部操作恰好一次、操作系统安全沙箱、真实 GUI、多机调度。

不要把模型密钥写进代码或资料。添加真实模型时从环境配置明确模型 ID，缺配置报错，不使用 latest 默认；响应仍走 Harness 校验。

## 本次验证

2026-12-04，Python 3.14：核心 8 测试通过；脚本收集器逐一启动 51 个课例通过；真实 LangGraph 1.2.25 六个测试通过。脚本收集器为一个 unittest 方法内的 51 个 subTest，不能与业务覆盖简单相加。

没有启动浏览器、全站或真实模型请求。course-manifest.json 记录逐课字数、文件与实验对应，字数排除 frontmatter 与代码块。
