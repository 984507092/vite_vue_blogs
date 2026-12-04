"""应用配置：全部从环境变量读取，并给出本地默认值。

真实密钥不要写进代码，部署时通过环境变量注入。
"""

import os


class Settings:
    APP_NAME: str = os.getenv("APP_NAME", "Todo API")
    VERSION: str = "0.1.0"
    DEBUG: bool = os.getenv("DEBUG", "false").lower() == "true"
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")


settings = Settings()
