import os
from pathlib import Path

from httpx import HTTPError
from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from prisma.errors import PrismaError, RecordNotFoundError, UniqueViolationError
from werkzeug.exceptions import HTTPException

from controllers.transaccion_controller import InvalidTransaction
from db import close_db
from routes.transaccion_routes import transaccion_bp


def create_app(test_config=None):
    load_dotenv(Path(__file__).with_name(".env"))
    app = Flask(__name__)
    app.config.update(MAX_CONTENT_LENGTH=16 * 1024)
    if test_config:
        app.config.update(test_config)
    origins = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    CORS(app, resources={r"/api/*": {"origins": [o.strip() for o in origins]}})
    app.register_blueprint(transaccion_bp, url_prefix="/api/transacciones")
    app.teardown_appcontext(close_db)

    @app.get("/health")
    def health():
        # Liveness only: readiness is verified through GET /api/transacciones/.
        return {"status": "ok"}

    @app.errorhandler(InvalidTransaction)
    def validation_error(error):
        return jsonify(error=str(error)), 400

    @app.errorhandler(UniqueViolationError)
    def duplicate(_error):
        return jsonify(error="El código ya existe"), 409

    @app.errorhandler(RecordNotFoundError)
    def missing(_error):
        return jsonify(error="Transacción no encontrada"), 404

    @app.errorhandler(HTTPError)
    @app.errorhandler(PrismaError)
    def database_error(_error):
        app.logger.error("Database operation failed")
        return jsonify(error="Base de datos no disponible"), 503

    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify(error=error.name), error.code

    @app.errorhandler(Exception)
    def unexpected(_error):
        # Do not log payloads, connection strings or exception text.
        app.logger.error("Unexpected request failure")
        return jsonify(error="Error interno del servidor"), 500

    @app.after_request
    def security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Cache-Control"] = "no-store"
        return response

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
