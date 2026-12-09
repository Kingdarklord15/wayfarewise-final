import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

os.environ.update({
    "WARM_START": "false",
    "OPENAI_API_KEY": "",
    "EMBEDDING_BACKEND": "hashing",
    "LIVE_WEATHER": "false",
    "MONGO_URI": "mongodb://127.0.0.1:1/test",
    "JWT_SECRET": "test-secret-that-is-long-enough-for-hs256",
    "RATE_LIMIT_PER_MIN": "1000",
    "ADMIN_TOKEN": "admin-test",
})


@pytest.fixture(scope="session")
def tmp_cache(tmp_path_factory):
    path = tmp_path_factory.mktemp("cache")
    os.environ["CACHE_DIR"] = str(path)
    return path


@pytest.fixture()
def client(tmp_cache):
    from config.settings import Config

    Config.CACHE_DIR = tmp_cache
    from app import create_app
    from config.db import reset_memory_db
    from middleware.rate_limit import reset

    reset_memory_db()
    reset()
    return create_app(warm=False).test_client()


@pytest.fixture()
def auth_header(client):
    res = client.post("/api/auth/signup", json={"name": "Asha", "email": "asha@example.com", "password": "password123"})
    return {"Authorization": f"Bearer {res.get_json()['token']}"}
