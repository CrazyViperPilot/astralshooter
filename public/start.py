"""Lokaler Start des entpackten Astralshooter-Builds mit Python 3.8+."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

root = Path(__file__).resolve().parent
if __name__ == "__main__":
    if not (root / "index.html").exists():
        raise SystemExit("Bitte start.py aus dem Spielordner mit index.html starten.")
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 3000), handler)
    except OSError as error:
        raise SystemExit(f"Port 3000 nicht verfügbar. Bitte andere Instanz schließen. {error}")
    with server:
        url = "http://127.0.0.1:3000/"
        print(f"Astralshooter läuft unter {url} · Mit Strg+C beenden.", flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
