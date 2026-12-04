"""日志初始化：统一格式，输出到控制台。"""

import logging
import sys


def setup_logging(level: str = "INFO") -> None:
    """配置根日志器。

    force=True 保证重复调用时也能覆盖之前的配置。
    """
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        handlers=[logging.StreamHandler(sys.stdout)],
        force=True,
    )
