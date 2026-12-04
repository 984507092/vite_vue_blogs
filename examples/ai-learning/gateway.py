import json
import os
import time
import urllib.error
import urllib.request


def model_name():
    name = os.environ.get("AI_MODEL") or os.environ.get("OPENAI_MODEL")
    if not name:
        raise ValueError("请设置 AI_MODEL 或 OPENAI_MODEL，选择账户可用且支持所需能力的模型")
    return name


def call_responses(payload, timeout=20, attempts=2):
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise ValueError("在线模式需要 OPENAI_API_KEY；离线模式不需要密钥")
    if not 1 <= attempts <= 3 or timeout <= 0:
        raise ValueError("attempts 必须为 1..3，timeout 必须大于 0")
    body = dict(payload)
    body.setdefault("model", model_name())
    body.setdefault("max_output_tokens", 700)
    request = urllib.request.Request(
        "https://api.openai.com/v1/responses",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        method="POST",
    )
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            retryable = error.code in {408, 429, 500, 502, 503, 504}
            if not retryable or attempt + 1 == attempts:
                raise RuntimeError(f"模型请求失败，HTTP {error.code}；检查模型权限、额度和服务状态") from None
        except (urllib.error.URLError, TimeoutError):
            if attempt + 1 == attempts:
                raise RuntimeError("模型网络请求超时或连接失败") from None
        time.sleep(min(2 ** attempt, 4))
    raise RuntimeError("模型请求未完成")


def output_text(response):
    parts = []
    for item in response.get("output", []):
        if item.get("type") != "message":
            continue
        for content in item.get("content", []):
            if content.get("type") == "output_text":
                parts.append(content.get("text", ""))
    if not parts:
        raise RuntimeError("响应没有可用文本，可能被拒绝或因输出预算中断")
    return "".join(parts)
