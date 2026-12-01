"""Flask backend, account authentication, and JSON persistence for SyllabusIQ."""
from __future__ import annotations

import json
import os
import re
import tempfile
import secrets
import threading
import hmac
import uuid
from functools import wraps
from werkzeug.security import check_password_hash, generate_password_hash
from datetime import date
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, redirect, render_template, request, session, url_for

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
USER_DATA_DIR = DATA_DIR / "user-data"
USER_REGISTRY_FILE = DATA_DIR / "users.json"
VALID_USER_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
REGISTRY_LOCK = threading.Lock()
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

EMPTY_USER_DATA = {
    "user_id": None,
    "courses": [],
    "assessments": [],
    "plannedTasks": [],
}


class DataValidationError(ValueError):
    """Raised when incoming or stored user data has an invalid structure."""


class DataStorageError(RuntimeError):
    """Raised when a user's data cannot safely be read or written."""




def _user_file(user_id: str) -> Path:
    if not isinstance(user_id, str) or not VALID_USER_ID.fullmatch(user_id):
        raise DataValidationError("Invalid user ID.")
    return USER_DATA_DIR / f"{user_id}.json"


def _is_nonempty_string(value: Any, field: str, max_length: int = 200) -> None:
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > max_length:
        raise DataValidationError(f"{field} must be a non-empty string (maximum {max_length} characters).")


def _is_iso_date(value: Any, field: str) -> None:
    if not isinstance(value, str):
        raise DataValidationError(f"{field} must be a date in YYYY-MM-DD format.")
    try:
        parsed = date.fromisoformat(value)
    except ValueError as exc:
        raise DataValidationError(f"{field} must be a valid date in YYYY-MM-DD format.") from exc
    if parsed.isoformat() != value:
        raise DataValidationError(f"{field} must use YYYY-MM-DD format.")


def validate_user_data(user_id: str, data: Any) -> dict:
    """Validate a complete user-data document and return a normalized copy."""
    if not isinstance(data, dict):
        raise DataValidationError("The request body must be a JSON object.")

    expected = {"courses", "assessments", "plannedTasks"}
    if set(data) - (expected | {"user_id"}):
        raise DataValidationError("The data contains unsupported top-level fields.")

    normalized = {"user_id": user_id}
    for collection in expected:
        value = data.get(collection, [])
        if not isinstance(value, list):
            raise DataValidationError(f"{collection} must be a list.")
        normalized[collection] = value

    course_codes = set()
    for course in normalized["courses"]:
        if not isinstance(course, dict):
            raise DataValidationError("Each course must be a JSON object.")
        _is_nonempty_string(course.get("code"), "Course code", 30)
        _is_nonempty_string(course.get("name"), "Course name", 100)
        color = course.get("color")
        if not isinstance(color, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
            raise DataValidationError("Course color must be a six-digit hex color.")
        code = course["code"].strip()
        if code in course_codes:
            raise DataValidationError("Course codes must be unique.")
        course_codes.add(code)

    assessment_ids = set()
    for assessment in normalized["assessments"]:
        if not isinstance(assessment, dict):
            raise DataValidationError("Each assessment must be a JSON object.")
        _is_nonempty_string(assessment.get("id"), "Assessment ID", 100)
        _is_nonempty_string(assessment.get("title"), "Assessment title", 200)
        _is_nonempty_string(assessment.get("course"), "Assessment course", 30)
        _is_iso_date(assessment.get("dueDate"), "Assessment dueDate")
        if assessment.get("priority") not in {"low", "medium", "high"}:
            raise DataValidationError("Assessment priority must be low, medium, or high.")
        workload = assessment.get("estimatedWorkloadMinutes")
        if workload is not None and (
            not isinstance(workload, int) or isinstance(workload, bool)
            or not 15 <= workload <= 6000
        ):
            raise DataValidationError(
                "Assessment workload must be an integer from 15 to 6000 minutes."
            )
        if not isinstance(assessment.get("completed", False), bool):
            raise DataValidationError("Assessment completed must be true or false.")
        if assessment["course"] not in course_codes:
            raise DataValidationError("Every assessment must reference an existing course.")
        if assessment["id"] in assessment_ids:
            raise DataValidationError("Assessment IDs must be unique.")
        assessment_ids.add(assessment["id"])

    planned_ids = set()
    for task in normalized["plannedTasks"]:
        if not isinstance(task, dict):
            raise DataValidationError("Each planned task must be a JSON object.")
        task_id = task.get("id")
        if not isinstance(task_id, (str, int)) or isinstance(task_id, bool):
            raise DataValidationError("Planned task ID must be a string or integer.")
        if str(task_id) in planned_ids:
            raise DataValidationError("Planned task IDs must be unique.")
        planned_ids.add(str(task_id))
        _is_nonempty_string(task.get("title"), "Planned task title", 200)
        if task.get("assessmentId") not in assessment_ids:
            raise DataValidationError("Every planned task must reference an existing assessment.")
        _is_iso_date(task.get("plannedDate"), "Planned task plannedDate")
        duration = task.get("estimatedDuration")
        if not isinstance(duration, int) or isinstance(duration, bool) or not 5 <= duration <= 1440:
            raise DataValidationError("Planned task duration must be an integer from 5 to 1440 minutes.")
        if not isinstance(task.get("completed", False), bool):
            raise DataValidationError("Planned task completed must be true or false.")

    return normalized


def load_user_data(user_id: str) -> dict:
    """Load a user's data; missing files produce a fresh empty data document."""
    path = _user_file(user_id)
    if not path.exists():
        empty = {**EMPTY_USER_DATA, "user_id": user_id}
        return empty
    try:
        with path.open("r", encoding="utf-8") as data_file:
            stored = json.load(data_file)
        return validate_user_data(user_id, stored)
    except (OSError, json.JSONDecodeError, DataValidationError) as exc:
        # Do not silently replace corrupted data with an empty file.
        raise DataStorageError(
            "Saved data could not be read safely. The file was left unchanged."
        ) from exc


def save_user_data(user_id: str, data: Any) -> dict:
    """Validate and atomically replace the user's JSON file."""
    normalized = validate_user_data(user_id, data)
    path = _user_file(user_id)
    USER_DATA_DIR.mkdir(parents=True, exist_ok=True)
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(
            "w", encoding="utf-8", dir=USER_DATA_DIR, delete=False
        ) as temporary_file:
            json.dump(normalized, temporary_file, indent=2, ensure_ascii=False)
            temporary_file.write("\n")
            temporary_path = Path(temporary_file.name)
        os.replace(temporary_path, path)
    except OSError as exc:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink(missing_ok=True)
        raise DataStorageError("The user's data could not be saved.") from exc
    return normalized



def _load_local_secret() -> str:
    """Create a persistent local-only secret when no environment secret is set."""
    instance_dir = BASE_DIR / "instance"
    secret_path = instance_dir / "secret_key"
    instance_dir.mkdir(parents=True, exist_ok=True)
    if secret_path.exists():
        return secret_path.read_text(encoding="utf-8").strip()
    secret = secrets.token_urlsafe(48)
    secret_path.write_text(secret, encoding="utf-8")
    try:
        secret_path.chmod(0o600)
    except OSError:
        pass
    return secret


app = Flask(__name__)
app.config.update(
    SECRET_KEY=os.environ.get("SYLLABUSIQ_SECRET_KEY") or _load_local_secret(),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("SYLLABUSIQ_COOKIE_SECURE", "0") == "1",
    PERMANENT_SESSION_LIFETIME=60 * 60 * 8,
)


def current_user_id() -> str:
    """Return the authenticated session identity; never accept a client ID."""
    user_id = session.get("user_id")
    if not isinstance(user_id, str) or not VALID_USER_ID.fullmatch(user_id):
        raise PermissionError("Authentication required.")
    return user_id


def _read_registry() -> dict:
    if not USER_REGISTRY_FILE.exists():
        return {}
    try:
        with USER_REGISTRY_FILE.open("r", encoding="utf-8") as registry_file:
            registry = json.load(registry_file)
        if not isinstance(registry, dict):
            raise ValueError("Invalid account registry structure.")
        return registry
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        raise DataStorageError("Account information could not be read safely.") from exc


def _write_registry(registry: dict) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=DATA_DIR, delete=False) as temporary_file:
            json.dump(registry, temporary_file, indent=2, ensure_ascii=False)
            temporary_file.write("\n")
            temporary_path = Path(temporary_file.name)
        os.replace(temporary_path, USER_REGISTRY_FILE)
    except OSError as exc:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink(missing_ok=True)
        raise DataStorageError("Account information could not be saved.") from exc


def _csrf_token() -> str:
    token = session.get("csrf_token")
    if not isinstance(token, str):
        token = secrets.token_urlsafe(32)
        session["csrf_token"] = token
    return token


def _csrf_is_valid() -> bool:
    expected = session.get("csrf_token", "")
    supplied = request.form.get("csrf_token", "") if request.form else request.headers.get("X-CSRF-Token", "")
    return bool(expected and supplied and hmac.compare_digest(str(expected), str(supplied)))


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        try:
            current_user_id()
        except PermissionError:
            session.clear()
            if request.path.startswith("/api/"):
                return jsonify({"error": "Authentication required."}), 401
            return redirect(url_for("auth_page"))
        return view(*args, **kwargs)
    return wrapped


def csrf_protected(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not _csrf_is_valid():
            if request.path.startswith("/api/"):
                return jsonify({"error": "Invalid or missing security token. Refresh the page and try again."}), 400
            return render_template("auth.html", csrf_token=_csrf_token(), error="Your session expired. Please try again."), 400
        return view(*args, **kwargs)
    return wrapped


@app.get("/")
@login_required
def index():
    return render_template("index.html", csrf_token=_csrf_token())


@app.get("/auth")
def auth_page():
    if session.get("user_id"):
        return redirect(url_for("index"))
    return render_template("auth.html", csrf_token=_csrf_token(), error=None)


@app.post("/register")
@csrf_protected
def register():
    email = request.form.get("email", "").strip().lower()
    password = request.form.get("password", "")
    if len(email) > 254 or not EMAIL_PATTERN.fullmatch(email) or len(password) < 8 or len(password) > 128:
        return render_template("auth.html", csrf_token=_csrf_token(), error="Enter a valid email and a password between 8 and 128 characters."), 400

    with REGISTRY_LOCK:
        try:
            registry = _read_registry()
            if email in registry:
                return render_template("auth.html", csrf_token=_csrf_token(), error="An account with that email already exists. Please log in."), 409
            user_id = uuid.uuid4().hex
            registry[email] = {
                "user_id": user_id,
                "email": email,
                "password_hash": generate_password_hash(password),
            }
            _write_registry(registry)
        except DataStorageError as exc:
            app.logger.exception("Could not register account")
            return render_template("auth.html", csrf_token=_csrf_token(), error=str(exc)), 500

    session.clear()
    session["user_id"] = user_id
    session["csrf_token"] = secrets.token_urlsafe(32)
    session.permanent = True
    return redirect(url_for("index"))


@app.post("/login")
@csrf_protected
def login():
    email = request.form.get("email", "").strip().lower()
    password = request.form.get("password", "")
    if len(email) > 254 or len(password) > 128:
        return render_template("auth.html", csrf_token=_csrf_token(), error="Email or password is incorrect."), 401
    try:
        registry = _read_registry()
        account = registry.get(email)
    except DataStorageError as exc:
        app.logger.exception("Could not read account registry")
        return render_template("auth.html", csrf_token=_csrf_token(), error=str(exc)), 500

    if (
        not isinstance(account, dict)
        or not isinstance(account.get("user_id"), str)
        or not VALID_USER_ID.fullmatch(account["user_id"])
        or not isinstance(account.get("password_hash"), str)
        or not check_password_hash(account["password_hash"], password)
    ):
        return render_template("auth.html", csrf_token=_csrf_token(), error="Email or password is incorrect."), 401

    session.clear()
    session["user_id"] = account["user_id"]
    session["csrf_token"] = secrets.token_urlsafe(32)
    session.permanent = True
    return redirect(url_for("index"))


@app.post("/logout")
@csrf_protected
@login_required
def logout():
    session.clear()
    return redirect(url_for("auth_page"))


@app.get("/api/data")
@login_required
def get_data():
    try:
        return jsonify(load_user_data(current_user_id()))
    except DataStorageError as exc:
        app.logger.exception("Could not load user data")
        return jsonify({"error": str(exc)}), 500


@app.put("/api/data")
@login_required
@csrf_protected
def replace_data():
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json."}), 415
    try:
        body = request.get_json(silent=False)
        saved = save_user_data(current_user_id(), body)
        return jsonify({"success": True, "data": saved})
    except DataValidationError as exc:
        return jsonify({"error": str(exc)}), 400
    except DataStorageError as exc:
        app.logger.exception("Could not save user data")
        return jsonify({"error": str(exc)}), 500
    except Exception as exc:
        from werkzeug.exceptions import BadRequest
        if isinstance(exc, BadRequest):
            return jsonify({"error": "Request body contains invalid JSON."}), 400
        raise


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG", "1") == "1")
