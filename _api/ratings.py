#!/usr/bin/env python3
# Backend de avaliações (média/contagem reais) — Python stdlib, armazenamento em JSON.
# Guarda tudo em um arquivo /data/ratings.json que você pode abrir e ler:
#   { "blog/<slug>": { "<voter_id>": <stars>, ... }, ... }
# Gravação atômica (arquivo temporário + os.replace) com trava, à prova de corrupção.
# Endpoints (mesma origem, via Traefik PathPrefix /api):
#   GET  /api/ratings?slug=<slug>&voter=<id>  -> {"avg":4.8,"count":213,"mine":5|null}
#   POST /api/ratings  {"slug","voter","stars"} -> {"avg","count","mine"}
import http.server, socketserver, json, os, tempfile, urllib.parse, threading

STORE = os.environ.get("RATINGS_FILE", "/data/ratings.json")
PORT = int(os.environ.get("PORT", "8080"))
LOCK = threading.Lock()


def load():
    try:
        with open(STORE, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, dict) else {}
    except (FileNotFoundError, ValueError):
        return {}


def save(data):
    os.makedirs(os.path.dirname(STORE) or ".", exist_ok=True)
    d = os.path.dirname(STORE) or "."
    fd, tmp = tempfile.mkstemp(dir=d, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, STORE)  # troca atômica
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def aggregate(votes, voter=None):
    n = len(votes)
    avg = round(sum(votes.values()) / n, 1) if n else 0
    mine = votes.get(voter) if voter else None
    return {"count": n, "avg": avg, "mine": mine}


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "md-ratings/1.0"

    def _json(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path.rstrip("/") == "/api/ratings":
            q = urllib.parse.parse_qs(u.query)
            slug = (q.get("slug", [""])[0] or "")[:200]
            voter = (q.get("voter", [""])[0] or "")[:64]
            if not slug:
                return self._json(400, {"error": "slug obrigatório"})
            with LOCK:
                votes = load().get(slug, {})
            return self._json(200, aggregate(votes, voter or None))
        if u.path.rstrip("/") == "/api/health":
            return self._json(200, {"ok": True})
        self._json(404, {"error": "not found"})

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        if u.path.rstrip("/") != "/api/ratings":
            return self._json(404, {"error": "not found"})
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0 or length > 2000:
            return self._json(400, {"error": "corpo inválido"})
        try:
            data = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            return self._json(400, {"error": "json inválido"})
        slug = str(data.get("slug", ""))[:200]
        voter = str(data.get("voter", ""))[:64]
        try:
            stars = int(data.get("stars", 0))
        except Exception:
            stars = 0
        if not slug or not voter or stars < 1 or stars > 5:
            return self._json(400, {"error": "dados inválidos"})
        with LOCK:
            store = load()
            votes = store.setdefault(slug, {})
            votes[voter] = stars  # 1 voto por navegador; revotar substitui
            save(store)
            result = aggregate(votes, voter)
        self._json(200, result)

    def log_message(self, *a):
        pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    Server(("", PORT), Handler).serve_forever()
