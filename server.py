"""Smart Parking multiplayer server: python server.py (no installation needed)."""
import json, socket, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

players, reserved, parked, lock = {}, {}, set(), threading.Lock()

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()

    def send_head(self):
        # never give the HiveMQ password or hidden files to other computers
        p = self.translate_path(self.path).lower()
        if self.client_address[0] != "127.0.0.1" and ("mqtt-config.local" in p or ".git" in p):
            self.send_error(404); return None
        return super().send_head()

    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        me, now = d["id"], time.time()
        with lock:
            players[me] = {**d["car"], "t": now}
            for k in [k for k, v in players.items() if now - v["t"] > 5]:
                del players[k]
                for s in [s for s, o in reserved.items() if o == k]: del reserved[s]
            for op, i in d["ops"]:
                i = str(i)
                busy = i in parked or any(str(v["spot"]) == i for v in players.values())
                if op == "park" and not busy and i not in reserved: parked.add(i)
                elif op == "leave": parked.discard(i)
                elif op == "reserve" and not busy and i not in reserved:
                    for s in [s for s, o in reserved.items() if o == me]: del reserved[s]
                    reserved[i] = me
                elif op == "unreserve" and reserved.get(i) == me: del reserved[i]
            spot = str(d["car"]["spot"])
            if reserved.get(spot) == me: del reserved[spot]  # you arrived
            out = json.dumps({"players": players, "reserved": reserved, "parked": [int(i) for i in parked]}).encode()
        self.send_response(200); self.send_header("Content-Length", str(len(out))); self.end_headers(); self.wfile.write(out)

try:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.connect(("10.255.255.255", 1)); ip = s.getsockname()[0]
except OSError:
    ip = "YOUR-IP-ADDRESS"
print(f"You:     http://localhost:8010\nFriends: http://{ip}:8010   (same Wi-Fi)")
ThreadingHTTPServer(("0.0.0.0", 8010), Handler).serve_forever()
