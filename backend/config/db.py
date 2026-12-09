"""Database access. Uses MongoDB when reachable, otherwise an in-memory store for demos."""
import logging
from datetime import datetime, timezone
from uuid import uuid4

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.errors import PyMongoError

from config.settings import Config

log = logging.getLogger(__name__)


def _matches(row, query):
    return all(row.get(k) == v for k, v in query.items())


class _Result:
    def __init__(self, inserted_id=None, deleted_count=0):
        self.inserted_id = inserted_id
        self.deleted_count = deleted_count


class MemoryCollection:
    def __init__(self):
        self.rows = []

    def insert_one(self, document):
        document = dict(document)
        document.setdefault("_id", uuid4().hex)
        document.setdefault("created_at", datetime.now(timezone.utc))
        self.rows.append(document)
        return _Result(inserted_id=document["_id"])

    def find_one(self, query):
        return next((dict(r) for r in self.rows if _matches(r, query)), None)

    def find(self, query=None, sort=None, limit=0):
        rows = [dict(r) for r in self.rows if _matches(r, query or {})]
        if sort:
            key, direction = sort[0]
            rows.sort(key=lambda r: r.get(key) or datetime.min.replace(tzinfo=timezone.utc), reverse=direction < 0)
        return rows[:limit] if limit else rows

    def count_documents(self, query):
        return sum(1 for r in self.rows if _matches(r, query))

    def delete_one(self, query):
        for i, r in enumerate(self.rows):
            if _matches(r, query):
                del self.rows[i]
                return _Result(deleted_count=1)
        return _Result(deleted_count=0)

    def create_index(self, *args, **kwargs):
        return None


class MemoryDatabase:
    name = "memory"

    def __init__(self):
        self.users = MemoryCollection()
        self.trips = MemoryCollection()
        self.searches = MemoryCollection()
        self.favorites = MemoryCollection()


class MongoAdapter:
    """Thin wrapper so Mongo and memory collections share the same find() signature."""

    def __init__(self, collection):
        self._c = collection

    def __getattr__(self, item):
        return getattr(self._c, item)

    def find(self, query=None, sort=None, limit=0):
        cursor = self._c.find(query or {})
        if sort:
            cursor = cursor.sort(sort)
        if limit:
            cursor = cursor.limit(limit)
        return list(cursor)


class MongoDatabase:
    def __init__(self, db):
        self.name = db.name
        for name in ("users", "trips", "searches", "favorites"):
            setattr(self, name, MongoAdapter(db[name]))
        db.users.create_index([("email", ASCENDING)], unique=True)
        db.trips.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
        db.searches.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
        db.favorites.create_index([("user_id", ASCENDING), ("destination", ASCENDING)], unique=True)


_db = None
using_memory = False


def get_db():
    global _db, using_memory
    if _db is not None:
        return _db
    try:
        client = MongoClient(Config.MONGO_URI, serverSelectionTimeoutMS=1500)
        client.admin.command("ping")
        try:
            database = client.get_default_database()
        except Exception:
            database = client["wayfarewise"]
        _db = MongoDatabase(database)
        log.info("Connected to MongoDB database '%s'", database.name)
    except PyMongoError as exc:
        if Config.REQUIRE_DB:
            raise RuntimeError(f"MongoDB is required but unreachable: {exc}") from exc
        log.warning("MongoDB unreachable (%s). Using in-memory store; data resets on restart.", exc.__class__.__name__)
        using_memory = True
        _db = MemoryDatabase()
    return _db


def reset_memory_db():
    """Test helper."""
    global _db, using_memory
    _db = MemoryDatabase()
    using_memory = True
    return _db
