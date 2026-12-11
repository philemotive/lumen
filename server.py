#!/usr/bin/env python3
"""typeahead - a local typing trainer.

Run:   python3 server.py            (then it opens http://localhost:7878)
Flags: --port 9000   --no-browser

No dependencies besides Python 3.8+. All results are stored in
data/typing-data.json next to this file.
"""
import argparse
import json
import os
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# the page loads about 65 files at once: a longer queue of waiting connections, so none is ever refused
# (the default of 5 can drop a script when the machine is busy for a moment)
ThreadingHTTPServer.request_queue_size = 128
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
DATA_DIR = ROOT / "data"
DATA_FILE = DATA_DIR / "typing-data.json"
CUSTOM_DIR = ROOT / "custom"
LOCK = threading.Lock()
MAX_BODY = 2 * 1024 * 1024

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".png": "image/png",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
}


def empty_data():
    return {"version": 1, "results": [], "bigrams": {}, "keys": {}, "words": {}, "vim": {}, "srs": {}, "cards": [],
            "subs": {}, "hero": {}}


def load_data():
    if not DATA_FILE.exists():
        return empty_data()
    try:
        with open(DATA_FILE, encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict):
            raise ValueError("unexpected format")
    except (ValueError, OSError) as err:
        # never overwrite a file we could not read: keep it aside
        backup = DATA_FILE.with_name("typing-data.corrupt-%d.json" % int(time.time()))
        try:
            os.replace(DATA_FILE, backup)
            print("! could not read %s (%s); moved it to %s" % (DATA_FILE.name, err, backup.name))
        except OSError:
            pass
        return empty_data()
    base = empty_data()
    base.update(data)
    for key, kind in (("results", list), ("bigrams", dict), ("keys", dict),
                      ("words", dict), ("vim", dict), ("srs", dict), ("cards", list),
                      ("subs", dict), ("hero", dict)):
        if not isinstance(base[key], kind):
            base[key] = kind()
    return base


def save_data(data):
    DATA_DIR.mkdir(exist_ok=True)
    tmp = DATA_FILE.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"))
    os.replace(tmp, DATA_FILE)


def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def merge_counts(store, incoming, width, maxkey=4):
    """Add lists of counters (e.g. [count, total_ms, errors]) per key."""
    if not isinstance(incoming, dict):
        return
    for key, vals in incoming.items():
        if not isinstance(key, str) or not key or len(key) > maxkey:
            continue
        if not isinstance(vals, list) or len(vals) != width or not all(is_num(v) for v in vals):
            continue
        cur = store.get(key)
        if not isinstance(cur, list) or len(cur) != width:
            cur = [0] * width
        store[key] = [round(a + b, 1) for a, b in zip(cur, vals)]


def merge_srs(store, incoming):
    """Spaced repetition state per card: [box, due day, good streak, miss streak]; latest wins."""
    if not isinstance(incoming, dict):
        return
    for key, val in incoming.items():
        if isinstance(key, str) and 0 < len(key) <= 80 and isinstance(val, list) \
                and 2 <= len(val) <= 4 and all(is_num(v) for v in val):
            store[key] = val


def read_custom():
    """Text files dropped into custom/ become practice material for code mode."""
    out = []
    if not CUSTOM_DIR.is_dir():
        return out
    for path in sorted(CUSTOM_DIR.rglob("*")):
        if len(out) >= 60:
            break
        if not path.is_file() or path.name.startswith(".") or path.name.lower() == "readme.txt":
            continue
        try:
            if path.stat().st_size > 300_000:
                continue
            text = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        out.append({"name": path.name, "text": text})
    return out


class Handler(BaseHTTPRequestHandler):
    server_version = "typeahead/1.0"

    def log_message(self, fmt, *args):  # keep the terminal quiet
        pass

    def send_json(self, obj, status=200):
        body = json.dumps(obj, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", MIME[".json"])
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        if "application/json" not in (self.headers.get("Content-Type") or ""):
            return None
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return None
        if length <= 0 or length > MAX_BODY:
            return None
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except ValueError:
            return None

    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        if path == "/api/data":
            with LOCK:
                data = load_data()
            return self.send_json(data)
        if path == "/api/custom":
            return self.send_json(read_custom())
        if path.startswith("/api/"):
            return self.send_json({"error": "not found"}, 404)
        rel = "index.html" if path in ("", "/") else path.lstrip("/")
        target = (STATIC / rel).resolve()
        if STATIC not in target.parents or not target.is_file():
            self.send_error(404, "Not found")
            return
        body = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", MIME.get(target.suffix.lower(), "application/octet-stream"))
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        path = urlparse(self.path).path
        body = self.read_json()
        if path == "/api/srs":          # mark a card as known / reset it from the learn page
            if not isinstance(body, dict):
                return self.send_json({"error": "bad request"}, 400)
            with LOCK:
                data = load_data()
                merge_srs(data["srs"], body.get("srs"))
                save_data(data)
            return self.send_json({"ok": True})
        if path == "/api/hero":         # the hero: hp, gear, bag, gold. saved as a whole
            hero = body.get("hero") if isinstance(body, dict) else None
            if not isinstance(hero, dict) or len(json.dumps(hero)) > 400_000:
                return self.send_json({"error": "bad hero"}, 400)
            with LOCK:
                data = load_data()
                data["hero"] = hero
                save_data(data)
            return self.send_json({"ok": True})
        if path == "/api/cards":        # add your own command card
            ok = isinstance(body, dict) and body.get("deck") in ("nvim", "linux") \
                and all(isinstance(body.get(k), str) for k in ("k", "d")) \
                and 0 < len(body["k"]) <= 70 and 0 < len(body["d"]) <= 200
            if not ok:
                return self.send_json({"error": "bad card"}, 400)
            with LOCK:
                data = load_data()
                ids = [c.get("id") for c in data["cards"] if isinstance(c, dict) and is_num(c.get("id"))]
                card = {"id": int(max(ids, default=0)) + 1, "deck": body["deck"], "k": body["k"],
                        "d": body["d"], "w": str(body.get("w") or "")[:300]}
                data["cards"].append(card)
                save_data(data)
            return self.send_json({"ok": True, "id": card["id"]})
        if path != "/api/results":
            return self.send_json({"error": "not found"}, 404)
        result = body.get("result") if isinstance(body, dict) else None
        if not isinstance(result, dict) or not isinstance(result.get("mode"), str) \
                or not all(is_num(result.get(k)) for k in ("ts", "wpm", "acc", "duration")):
            return self.send_json({"error": "bad result"}, 400)
        with LOCK:
            data = load_data()
            ids = [r.get("id") for r in data["results"] if isinstance(r, dict) and is_num(r.get("id"))]
            result["id"] = int(max(ids, default=0)) + 1
            data["results"].append(result)
            merge_counts(data["bigrams"], body.get("bigrams"), 3)
            merge_counts(data["keys"], body.get("keys"), 2)
            merge_counts(data["words"], body.get("words"), 3, 24)
            merge_counts(data["vim"], body.get("vim"), 3, 80)
            merge_counts(data["subs"], body.get("subs"), 1, 2)   # wanted letter + typed letter
            merge_srs(data["srs"], body.get("srs"))
            save_data(data)
        self.send_json({"ok": True, "id": result["id"]})

    def do_DELETE(self):
        path = urlparse(self.path).path
        if path.startswith("/api/cards/") and path[len("/api/cards/"):].isdigit():
            cid = int(path[len("/api/cards/"):])
            with LOCK:
                data = load_data()
                data["cards"] = [c for c in data["cards"] if not (isinstance(c, dict) and c.get("id") == cid)]
                save_data(data)
            return self.send_json({"ok": True})
        prefix = "/api/results/"
        if not path.startswith(prefix) or not path[len(prefix):].isdigit():
            return self.send_json({"error": "not found"}, 404)
        rid = int(path[len(prefix):])
        with LOCK:
            data = load_data()
            before = len(data["results"])
            data["results"] = [r for r in data["results"]
                               if not (isinstance(r, dict) and r.get("id") == rid)]
            removed = before - len(data["results"])
            if removed:
                save_data(data)
        self.send_json({"ok": True, "removed": removed})


def main():
    parser = argparse.ArgumentParser(description="typeahead - local typing trainer")
    parser.add_argument("--port", type=int, default=7878, help="port to listen on (default 7878)")
    parser.add_argument("--no-browser", action="store_true", help="do not open the browser")
    args = parser.parse_args()

    httpd = None
    port = args.port
    for candidate in range(args.port, args.port + 20):
        try:
            httpd = ThreadingHTTPServer(("127.0.0.1", candidate), Handler)
            port = candidate
            break
        except OSError:
            continue
    if httpd is None:
        sys.exit("Could not find a free port near %d. Try: python3 server.py --port 9000" % args.port)
    httpd.daemon_threads = True

    url = "http://localhost:%d" % port
    print()
    print("  typeahead is running at  %s" % url)
    print("  results are saved in     %s" % DATA_FILE)
    print("  press Ctrl+C to stop")
    print()
    if not args.no_browser:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  bye!")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
