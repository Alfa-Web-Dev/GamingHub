#!/usr/bin/env python3
"""
GamingHub build step. Run it after adding or changing games:   python3 tools/build.py

Why it exists: the app itself uses #/ links, which Google treats as ONE page. For search
traffic (and AdSense approval) every game needs its own real web address with real text.
This script creates:
  play/<game-id>/index.html   one crawlable page per game (title, description, credits, Play button)
  sitemap.xml                 list of all pages for Google
  robots.txt                  tells search engines they may crawl, and where the sitemap is

Set your website address in data/games.json  ->  "site": { "base_url": "https://yourdomain.com" }
(no slash at the end). Re-run this script whenever the address changes.
"""
import json, html, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
db = json.loads((ROOT / "data" / "games.json").read_text("utf-8"))
site = db.get("site", {})
BASE = site.get("base_url", "").rstrip("/")
NAME = site.get("name", "GamingHub")
cats = {c["id"]: c for c in db["categories"]}
e = lambda s: html.escape(str(s or ""), quote=True)

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Play {title} Online Free — {site}</title>
<meta name="description" content="{desc_short}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:title" content="Play {title} free — {site}">
<meta property="og:description" content="{desc_short}">
<meta property="og:url" content="{url}">
<meta name="theme-color" content="#0f1222">
<link rel="icon" href="../../icons/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../../css/app.css">
<script type="application/ld+json">{ld}</script>
</head>
<body style="padding:16px">
<main style="max-width:760px;margin:0 auto;padding:0;min-height:0">
  <p><a href="../../">← {site}</a> › <a href="../../#/category/{cat_id}">{cat_name}</a></p>
  <div class="hero"><div class="big">{emoji}</div><div>
    <h1>{title}</h1><p>{desc}</p>
    <a class="btn" href="../../#/play/{gid}">Play Play {title} now</a></div></div>
  <div class="doc">
    <h2>About this game</h2>
    <p>{desc} It runs right in your browser: no download, no sign-up, and it works on phones, tablets and computers.</p>
    <p><b>Category:</b> {cat_name}<br><b>Created by:</b> {author}<br><b>License:</b> {license}</p>
    <p><a class="btn" href="../../#/play/{gid}">Play Play now</a> &nbsp; <a href="../../#/category/{cat_id}">More {cat_name} games</a></p>
  </div>
  <footer class="site"><span>© {year} {site}</span><a href="../../#/page/privacy">Privacy</a><a href="../../#/page/terms">Terms</a><a href="../../#/page/dmca">Copyright / DMCA</a></footer>
</main>
</body>
</html>
"""


def main():
    import datetime
    out = ROOT / "play"
    if out.exists():
        shutil.rmtree(out)
    urls = [BASE + "/"]
    for g in db["games"]:
        c = cats.get(g["category"], {"id": g["category"], "name": g["category"]})
        url = f"{BASE}/play/{g['id']}/"
        short = (g["desc"] if len(g["desc"]) <= 155 else g["desc"][:152].rstrip() + "…")
        ld = json.dumps({"@context": "https://schema.org", "@type": "VideoGame", "name": g["title"], "description": g["desc"],
                         "url": url, "genre": c["name"], "applicationCategory": "Game", "operatingSystem": "Any (web browser)",
                         "playMode": "SinglePlayer", "author": {"@type": "Organization", "name": g.get("author") or NAME}},
                        ensure_ascii=False).replace("</", "<\\/")
        d = out / g["id"]
        d.mkdir(parents=True)
        (d / "index.html").write_text(PAGE.format(
            title=e(g["title"]), site=e(NAME), desc=e(g["desc"]), desc_short=e(short), url=e(url), ld=ld, gid=e(g["id"]),
            cat_id=e(c["id"]), cat_name=e(c["name"]), emoji=e((g.get("thumb") or {}).get("emoji", "🎮")),
            author=e(g.get("author")), license=e(g.get("license")), year=datetime.date.today().year), "utf-8")
        urls.append(url)
    today = datetime.date.today().isoformat()
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sm += [f"  <url><loc>{e(u)}</loc><lastmod>{today}</lastmod></url>" for u in urls]
    sm.append("</urlset>")
    (ROOT / "sitemap.xml").write_text("\n".join(sm) + "\n", "utf-8")
    (ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n", "utf-8")
    print(f"Built {len(db['games'])} game pages + sitemap.xml + robots.txt for {BASE}")
    if not site.get("contact_email"):
        print("NOTE: set site.contact_email in data/games.json (shown on Privacy/Terms/DMCA pages).")


if __name__ == "__main__":
    main()
