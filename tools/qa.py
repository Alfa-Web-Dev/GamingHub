#!/usr/bin/env python3
"""
GamingHub automated QA. Opens every game in a phone-sized headless Chrome and checks:
  - the page loads (no HTTP errors, no JavaScript errors)
  - the game says it is ready (GH.ready) and is not a blank screen
  - catalog entry is complete (title, category, license, author) and the license is allowed
Screenshots are saved to tools/qa-out/ so you can eyeball them.

USAGE   python3 tools/qa.py            (needs Python + Playwright + Chrome)
EXIT    code 0 = all good, 1 = problems found (a failing game should not be shipped)
"""
import json, sys, threading, http.server, socketserver, functools
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tools" / "qa-out"
OUT.mkdir(exist_ok=True)
ALLOWED = {"mit", "apache-2.0", "bsd-2-clause", "bsd-3-clause", "isc", "unlicense", "cc0-1.0", "0bsd", "zlib", "cc-by-3.0", "cc-by-4.0"}


def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a, **k): pass
        def end_headers(self):
            # GitHub Pages sends this header too; sandboxed games need it to load their own files.
            self.send_header("Access-Control-Allow-Origin", "*")
            super().end_headers()
    srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def main():
    from playwright.sync_api import sync_playwright
    db = json.loads((ROOT / "data" / "games.json").read_text("utf-8"))
    cats = {c["id"] for c in db["categories"]}
    srv, port = serve()
    base = f"http://127.0.0.1:{port}"
    problems, ok_count = [], 0

    with sync_playwright() as p:
        # swiftshader = software WebGL, so 3D games can be tested on machines without a graphics card
        flags = ["--no-sandbox", "--disable-background-networking", "--disable-sync", "--no-first-run",
                 "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
        try:
            browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=flags)
        except Exception:
            browser = p.chromium.launch(args=flags)
        ctx = browser.new_context(viewport={"width": 390, "height": 760}, device_scale_factor=2, has_touch=True, is_mobile=True)

        for g in db["games"]:
            gid, errs = g["id"], []
            lic = str(g.get("license", "")).lower()
            for k in ("title", "category", "desc", "author", "license"):
                if not g.get(k): errs.append(f"catalog: missing {k}")
            if g.get("category") not in cats: errs.append("catalog: unknown category")
            if not (lic.startswith("original work") or lic in ALLOWED): errs.append(f"catalog: license not allowed: {g.get('license')}")
            page = ctx.new_page()
            logs = []
            page.on("pageerror", lambda e, L=logs: L.append("JS error: " + str(e)))
            page.on("console", lambda m, L=logs: m.type == "error" and L.append("console: " + m.text))
            page.on("requestfailed", lambda r, L=logs: L.append("failed request: " + r.url))
            page.on("response", lambda r, L=logs: r.status >= 400 and L.append(f"HTTP {r.status}: {r.url}"))
            # Load the game inside a tiny host page so GH.ready()'s postMessage has somewhere to go, with the same sandbox as the real app.
            host = ("<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1'><body style='margin:0'><script>window.__ghReady=false;window.__scores=[];"
                    "addEventListener('message',e=>{if(!e.data)return;if(e.data.type==='gh-ready')__ghReady=true;if(e.data.type==='gh-score')__scores.push(e.data.value)});</script>"
                    f"<iframe id=f src='{base}/games/{gid}/index.html' sandbox='allow-scripts allow-pointer-lock allow-popups' allow='autoplay; fullscreen; gamepad; accelerometer; gyroscope' "
                    "style='border:0;width:390px;height:760px'></iframe></body>")
            def serve_host(route, request, body=host):
                route.fulfill(status=200, content_type="text/html", body=body)
            page.route("**/__host__", serve_host)
            page.goto(f"{base}/__host__")
            try:
                page.wait_for_function("window.__ghReady===true", timeout=6000)
            except Exception:
                errs.append("game never called GH.ready()")
            page.wait_for_timeout(900)
            fr = page.frame_locator("#f")
            try:
                if fr.locator("body").inner_text(timeout=2000).strip() == "" and fr.locator("canvas").count() == 0:
                    errs.append("blank page (no text, no canvas)")
            except Exception as e:
                errs.append(f"could not read game body: {e}")
            page.screenshot(path=str(OUT / f"{gid}.png"))
            errs += [l for l in logs if "favicon" not in l]
            page.close()
            if errs:
                problems.append((gid, errs)); print(f"  FAIL  {gid}")
                for e in errs: print(f"          - {e}")
            else:
                ok_count += 1; print(f"  PASS  {gid}")

        # app shell checks
        page = ctx.new_page(); logs = []
        page.on("pageerror", lambda e: logs.append("JS error: " + str(e)))
        page.on("console", lambda m: m.type == "error" and logs.append("console: " + m.text))
        page.goto(base + "/index.html"); page.wait_for_selector(".card", timeout=6000)
        page.wait_for_selector("#splash.hide", state="attached", timeout=4000); page.wait_for_timeout(500)
        n = page.locator("#view .grid").last.locator(".card").count()
        page.screenshot(path=str(OUT / "_home-mobile.png"))
        want = len([g for g in db["games"] if not g.get("kids")])
        if n != want: problems.append(("app", [f"home shows {n} cards, catalog has {want} (non-kids)"]))
        logs = [l for l in logs if "favicon" not in l]
        if logs: problems.append(("app", logs))
        browser.close()
    srv.shutdown()
    if not db.get("site", {}).get("contact_email"):
        print("\n  WARNING: site.contact_email is empty in data/games.json (needed for legal pages and ad approval).")
    print(f"\n{ok_count}/{len(db['games'])} games passed." + ("" if not problems else f"  {len(problems)} problem group(s)."))
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
