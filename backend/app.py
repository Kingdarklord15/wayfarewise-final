import logging
import os
import threading

from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from config.settings import Config
from routes.auth_routes import auth_bp
from routes.rag_routes import rag_bp
from routes.travel_routes import travel_bp
from routes.user_routes import user_bp

VERSION = "2.0.0"


def create_app(warm=True):
    logging.basicConfig(level=logging.DEBUG if Config.DEBUG else logging.INFO,
                        format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    log = logging.getLogger("wayfarewise")

    app = Flask(__name__)
    app.config.from_object(Config)
    app.json.sort_keys = False
    CORS(app, resources={r"/api/*": {"origins": Config.CORS_ORIGINS}})

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(travel_bp, url_prefix="/api/travel")
    app.register_blueprint(user_bp, url_prefix="/api/user")
    app.register_blueprint(rag_bp, url_prefix="/api/rag")

    @app.get("/")
    @app.get("/api/health")
    def health():
        import config.db as dbmod
        from services import llm_service
        from services.embedding_service import _embedder

        return jsonify({
            "name": "WayfareWise API",
            "version": VERSION,
            "status": "ok",
            "database": "memory" if dbmod.using_memory else ("mongodb" if dbmod._db is not None else "not-initialised"),
            "llm": "openai" if llm_service.available() else "fallback",
            "embeddings": _embedder.name if _embedder else "loading",
        })

    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify({"message": error.description or error.name}), error.code

    @app.errorhandler(Exception)
    def server_error(error):
        log.exception("Unhandled error")
        body = {"message": "Something went wrong on our side."}
        if Config.DEBUG:
            body["detail"] = str(error)
        return jsonify(body), 500

    for warning in Config.warnings():
        log.warning(warning)

    if warm:
        # Build DB connection, embeddings and the RAG index in the background so the first
        # request is fast and startup never blocks on a model download.
        def _warm():
            try:
                from config.db import get_db
                from services.rag import build_index
                from services.recommendation_service import _destination_vectors

                get_db()
                build_index()
                _destination_vectors()
                log.info("Warm-up complete")
            except Exception:  # noqa: BLE001
                log.exception("Warm-up failed")

        threading.Thread(target=_warm, daemon=True).start()

    return app


app = create_app(warm=os.getenv("WARM_START", "true").lower() == "true")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT, debug=Config.DEBUG, threaded=True)
