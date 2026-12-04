# Python 项目环境

本课程的离线项目使用 Python 3.11 或以上版本的标准库，不需要安装模型 SDK、数据库或向量服务。

Windows 可以使用 py -3 -m venv .venv 创建虚拟环境。激活后使用 python --version 核对解释器，再运行 python kb.py。

在线模式需要 OPENAI_API_KEY，以及 AI_MODEL 或 OPENAI_MODEL。模型名称必须来自账户当前可用列表；不在教程中固定昂贵模型。

HTTP 示例只监听 127.0.0.1，是本机教学接口。公开部署还需要身份验证、请求配额、反向代理和并发资源限制。
