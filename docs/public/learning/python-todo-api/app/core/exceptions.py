"""业务异常：与 HTTP 解耦，由 main.py 的统一处理器翻译成响应。"""


class AppError(Exception):
    """所有业务异常的基类。"""

    status_code = 500
    detail = "服务器内部错误"

    def __init__(self, detail: str | None = None) -> None:
        if detail is not None:
            self.detail = detail
        super().__init__(self.detail)


class NotFoundError(AppError):
    """资源不存在。"""

    status_code = 404

    def __init__(self, detail: str = "资源不存在") -> None:
        super().__init__(detail)
