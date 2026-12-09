import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _bool(name, default="false"):
    return os.getenv(name, default).strip().lower() in {"1", "true", "yes", "on"}


class Config:
    ENV = os.getenv("APP_ENV", "development")
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me")
    JWT_SECRET = os.getenv("JWT_SECRET", SECRET_KEY)
    JWT_EXPIRES_DELTA = timedelta(days=int(os.getenv("JWT_EXPIRES_DAYS", "7")))

    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/wayfarewise")
    # When true the API refuses to start without MongoDB instead of silently using memory.
    REQUIRE_DB = _bool("REQUIRE_DB")

    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
    OPENAI_EMBEDDING_MODEL = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small")

    # auto | openai | sentence-transformers | hashing
    EMBEDDING_BACKEND = os.getenv("EMBEDDING_BACKEND", "auto").lower()
    RAG_TOP_K = int(os.getenv("RAG_TOP_K", "5"))
    KNOWLEDGE_DIR = Path(os.getenv("KNOWLEDGE_DIR", str(BASE_DIR / "knowledge")))
    DATA_DIR = BASE_DIR / "data"
    CACHE_DIR = Path(os.getenv("CACHE_DIR", str(BASE_DIR / ".cache")))

    LIVE_WEATHER = _bool("LIVE_WEATHER", "true")

    CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
    DEBUG = _bool("FLASK_DEBUG", "false")
    PORT = int(os.getenv("PORT", "5000"))
    RATE_LIMIT_PER_MIN = int(os.getenv("RATE_LIMIT_PER_MIN", "60"))
    ADMIN_TOKEN = os.getenv("ADMIN_TOKEN", "")

    @classmethod
    def warnings(cls):
        issues = []
        if cls.SECRET_KEY == "dev-only-change-me" or cls.JWT_SECRET == "dev-only-change-me":
            issues.append("SECRET_KEY/JWT_SECRET are using development defaults.")
        if not cls.OPENAI_API_KEY:
            issues.append("OPENAI_API_KEY not set: chat/RAG use extractive fallback answers.")
        return issues
