"""pytest 公共夹具：每个用例一个干净的内存仓库。

注意：override 必须返回「同一个」仓库实例，
否则每次请求都会新建仓库，创建的数据在下一次请求里就查不到了。
"""

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_repository
from app.main import app
from app.repositories.memory import InMemoryTodoRepository


@pytest.fixture
def client():
    repo = InMemoryTodoRepository()
    app.dependency_overrides[get_repository] = lambda: repo
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
