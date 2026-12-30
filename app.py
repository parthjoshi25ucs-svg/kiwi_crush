"""Sugar Crumbs: Flask server. The server owns the board, spawns, moves, score and unlocks."""
import os
import re
import secrets
import threading
import time
from collections import deque

from flask import Flask, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix

import vault_secrets
from engine import SIZE, Game
from levels import LEVELS

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
ON_RENDER = bool(os.environ.get("RENDER"))
COOKIE_NAME = "sc_sid"
SID_RE = re.compile(r"^[A-Za-z0-9_-]{43}$")
SESSION_TTL = int(os.environ.get("SESSION_TTL", "7200"))
MAX_PROFILES = int(os.environ.get("MAX_PROFILES", "5000"))
VAULT_LIMIT, VAULT_WINDOW = 5, 60.0

app = Flask(__name__, static_folder=STATIC_DIR, static_url_path="/static")
app.config.update(MAX_CONTENT_LENGTH=2048, JSON_SORT_KEYS=False)
_hops = int(os.environ.get("TRUST_PROXY_HOPS", "1" if ON_RENDER else "0"))
if _hops > 0:
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=_hops, x_proto=_hops)
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "1" if ON_RENDER else "0") == "1"


def make_seed():
    """Board seed for a new level. Tests replace this to get reproducible games."""
    return secrets.randbits(64)


class Profile:
    def __init__(self):
        self.lock = threading.Lock()
        self.unlocked = {1}
        self.breadcrumbs = {}
        self.game = None
        self.last_seen = time.time()

    def public(self):
        return {
            "unlocked": sorted(self.unlocked),
            "breadcrumbs": [self.breadcrumbs[p] for p in sorted(self.breadcrumbs)],
        }


class Store:
    """In-memory profiles keyed by a random session ID, with idle expiry and a size cap."""

    def __init__(self):
        self.lock = threading.Lock()
        self.profiles = {}
        self.last_sweep = 0.0

    def get_or_create(self, sid):
        now = time.time()
        with self.lock:
            if now - self.last_sweep > 60:
                self._sweep(now)
            profile = self.profiles.get(sid) if sid else None
            if profile is None:
                sid = secrets.token_urlsafe(32)
                if len(self.profiles) >= MAX_PROFILES:
                    oldest = min(self.profiles, key=lambda k: self.profiles[k].last_seen)
                    del self.profiles[oldest]
                profile = self.profiles[sid] = Profile()
            profile.last_seen = now
            return sid, profile

    def _sweep(self, now):
        self.last_sweep = now
        for key in [k for k, p in self.profiles.items() if now - p.last_seen > SESSION_TTL]:
            del self.profiles[key]


class RateLimiter:
    def __init__(self, limit, window):
        self.limit, self.window = limit, window
        self.lock = threading.Lock()
        self.hits = {}

    def allow(self, key):
        now = time.time()
        with self.lock:
            if len(self.hits) > 10000:
                self.hits = {k: q for k, q in self.hits.items() if q and now - q[-1] < self.window}
            q = self.hits.setdefault(key, deque())
            while q and now - q[0] >= self.window:
                q.popleft()
            if len(q) >= self.limit:
                return False, int(self.window - (now - q[0])) + 1
            q.append(now)
            return True, 0


store = Store()
vault_limiter = RateLimiter(VAULT_LIMIT, VAULT_WINDOW)


# ---------- request helpers ----------
def current_profile():
    from flask import g
    if "profile" not in g:
        raw = request.cookies.get(COOKIE_NAME, "")
        sid, profile = store.get_or_create(raw if SID_RE.match(raw) else None)
        g.sid, g.profile, g.new_sid = sid, profile, sid != raw
    return g.profile


def bad(message, status=400):
    return jsonify({"ok": False, "error": message}), status


def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else None


def strict_int(value, low, high):
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        return None
    return value


def parse_cell(value):
    if not isinstance(value, list) or len(value) != 2:
        return None
    r, c = strict_int(value[0], 0, SIZE - 1), strict_int(value[1], 0, SIZE - 1)
    return None if r is None or c is None else (r, c)


@app.after_request
def finish(response):
    from flask import g
    if getattr(g, "new_sid", False):
        response.set_cookie(COOKIE_NAME, g.sid, max_age=SESSION_TTL, httponly=True,
                            samesite="Lax", secure=COOKIE_SECURE, path="/")
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com; "
        "style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; "
        "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    )
    if request.path.startswith("/api/") or request.path == "/vault":
        response.headers["Cache-Control"] = "no-store"
    return response


@app.errorhandler(HTTPException)
def http_error(err):
    if request.path.startswith("/api/") or request.path == "/vault":
        return bad(err.name.lower(), err.code)
    return err


@app.errorhandler(Exception)
def server_error(err):
    app.logger.exception("unhandled error")
    return bad("internal error", 500)


# ---------- routes ----------
@app.get("/")
def index():
    return send_from_directory(STATIC_DIR, "index.html")


@app.get("/wordlist.txt")
def wordlist():
    return send_from_directory(STATIC_DIR, "wordlist.txt", as_attachment=True,
                               download_name="sweet_words.txt", mimetype="text/plain")


@app.get("/api/state")
def api_state():
    profile = current_profile()
    with profile.lock:
        game = profile.game.public_state() if profile.game else None
        return jsonify({"ok": True, "profile": profile.public(), "game": game})


@app.post("/api/start")
def api_start():
    data = json_body()
    if data is None or set(data) != {"level"}:
        return bad("expected JSON {\"level\": n}")
    level = strict_int(data["level"], 1, len(LEVELS))
    if level is None:
        return bad("unknown level")
    profile = current_profile()
    with profile.lock:
        if level not in profile.unlocked:
            return bad("level is locked", 403)
        profile.game = Game(level, LEVELS[level], make_seed())
        return jsonify({"ok": True, "profile": profile.public(), "game": profile.game.public_state()})


@app.post("/api/swap")
def api_swap():
    data = json_body()
    if data is None or set(data) != {"a", "b"}:
        return bad("expected JSON {\"a\": [row, col], \"b\": [row, col]}")
    a, b = parse_cell(data["a"]), parse_cell(data["b"])
    if a is None or b is None:
        return bad("cells must be [row, col] with values 0-7")
    profile = current_profile()
    with profile.lock:
        game = profile.game
        if game is None:
            return bad("no level in progress", 409)
        result = game.swap(a[0], a[1], b[0], b[1])
        breadcrumb = None
        if result["valid"] and game.status == "won":
            profile.unlocked.add(min(game.level + 1, len(LEVELS)))
            breadcrumb = vault_secrets.breadcrumb_for_level(game.level)
            profile.breadcrumbs[breadcrumb["position"]] = breadcrumb
        result.update(ok=True, breadcrumb=breadcrumb, game=game.public_state(),
                      profile=profile.public())
        return jsonify(result)


@app.post("/vault")
def vault():
    allowed, retry = vault_limiter.allow(request.remote_addr or "unknown")
    if not allowed:
        response, status = bad("too many attempts, wait a minute", 429)
        response.headers["Retry-After"] = str(retry)
        return response, status
    data = json_body()
    password = data.get("password") if data else None
    if not isinstance(password, str) or not 1 <= len(password) <= 200:
        return bad("expected JSON {\"password\": \"...\"}")
    if not vault_secrets.check_password(password.strip()):
        return jsonify({"ok": False, "error": "the vault stays shut"}), 403
    return jsonify({"ok": True, "flag_b64": vault_secrets.encoded_flag()})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "8000")), debug=False)
