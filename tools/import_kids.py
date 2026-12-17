#!/usr/bin/env python3
"""
Imports the owner's own "Kiddo Games" site export (a folder of self-contained game pages) into GamingHub as the Kids Zone.
USAGE  python3 tools/import_kids.py /path/to/kiddogames.fun
For every game it: strips the old site chrome (SEO tags, analytics, nav bar, 'play next' / guide links), rewrites
absolute paths, plugs in the GamingHub helpers (GH.ready + storage shim) and writes the catalog entry.
"""
import json, re, shutil, sys, html
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
SKIP = {"catalogue", "guides", "vendor"}
S = re.S

def strip(h, name, slug):
    h = re.sub(r"<!-- SEO:start.*?SEO:end -->", "", h, flags=S)
    h = re.sub(r'<script type="application/ld\+json">.*?</script>', "", h, flags=S)
    h = re.sub(r'<script data-game="[^"]*">\s*/\* First-party aggregate measurement.*?</script>', "", h, flags=S)
    h = re.sub(r'<script[^>]*src="/(?:analytics|share-game|nav)\.js[^"]*"[^>]*></script>', "", h)
    h = re.sub(r'<script[^>]*src="/catalogue/menu-return\.js[^"]*"[^>]*></script>', "", h)
    h = re.sub(r'<link[^>]*href="/(?:favicon\.svg|site\.webmanifest|catalogue/play-next\.css|catalogue/game-menu-links\.css|catalogue/number-games\.css)[^"]*"[^>]*>', "", h)
    h = re.sub(r'<nav class="play-next".*?</nav>', "", h, flags=S)
    h = re.sub(r"<!-- Browse guides:start -->.*?<!-- Browse guides:end -->", "", h, flags=S)
    h = re.sub(r'<details class="kg-related-games.*?</details>', "", h, flags=S)
    h = re.sub(r'<nav class="reading-guide.*?</nav>', "", h, flags=S)
    h = re.sub(r'<details[^>]*class="[^"]*(?:more-games|kg-)[^"]*"[^>]*>.*?</details>', "", h, flags=S)
    h = re.sub(r'<nav[^>]*data-related-games.*?</nav>', "", h, flags=S)
    h = re.sub(r'(src|srcset)="/%s/' % re.escape(slug), r'\1="', h)
    h = re.sub(r'<a [^>]*href="/[^"]*"[^>]*>.*?</a>', "", h, flags=S)
    h = re.sub(r"<title>.*?</title>", f"<title>{html.escape(name)}</title>", h, count=1, flags=S)
    h = re.sub(r'"/three-game-loader\.js(\?v=2)?"', '"../_shared/three-game-loader.js"', h)
    h = h.replace("/catalogue/fonts/", "../_shared/fonts/")
    h = re.sub(r'\sautofocus(?:="[^"]*")?', "", h)
    for m in list(re.finditer(r"<script>((?:(?!</script>).)*?)</script>", h, flags=S)):
        if "pageshow" in m.group(1) and re.search(r"more-games|kg-browse|kg-related", m.group(1)): h = h.replace(m.group(0), "")
    h = h.replace("/vendor/three-0.160.0/", "../../vendor/three-0.160/")
    h = h.replace("/canvas-answers.css?v=3", "../_shared/canvas-answers.css").replace("/canvas-answers.js?v=2", "../_shared/canvas-answers.js")
    h = h.replace("<head>", '<head>\n<script src="../_shared/gh.js"></script><script src="../_shared/kidshim.js"></script>', 1)
    h = h.replace("</body>", "<script>try{GH.ready()}catch(e){}</script>\n</body>", 1)
    return h

def clean_desc(s):
    s = html.unescape(s)
    for a in (" Plays in any browser, no ads.", " No ads, no download.", " No ads.", ", no ads"):
        s = s.replace(a, "")
    s = re.sub(r"\s*,?\s*(and )?no ads,? (and )?(no download)?\.?", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s if s.endswith(".") else s + "."

def main():
    (ROOT / "games" / "_shared").mkdir(exist_ok=True)
    shutil.copy(SRC / "three-game-loader.js@v=2", ROOT / "games/_shared/three-game-loader.js")
    L = ROOT / "games/_shared/three-game-loader.js"; t = L.read_text().replace("'/vendor/three-0.160.0/three.module.min.js'", "new URL('../../vendor/three-0.160/three.module.min.js', SCRIPT_URL).href")
    t = t.replace("(() => {\n", "(() => {\n  const SCRIPT_URL = document.currentScript.src;\n", 1); L.write_text(t)
    shutil.copytree(SRC / "catalogue/fonts", ROOT / "games/_shared/fonts", dirs_exist_ok=True)
    shutil.copy(SRC / "canvas-answers.css@v=3", ROOT / "games/_shared/canvas-answers.css"); shutil.copy(SRC / "canvas-answers.js@v=2", ROOT / "games/_shared/canvas-answers.js")
    v = ROOT / "vendor/three-0.160"; v.mkdir(exist_ok=True); shutil.copy(SRC / "vendor/three-0.160.0/three.module.min.js", v / "three.module.min.js")
    (v / "LICENSE").write_text("The MIT License\n\nCopyright © 2010-2023 three.js authors\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n")
    db = json.loads((ROOT / "data/games.json").read_text("utf-8"))
    db["games"] = [g for g in db["games"] if not g["id"].startswith("kids-")]
    if not any(c["id"] == "kids" for c in db["categories"]): db["categories"].insert(0, {"id": "kids", "name": "Kids Zone", "icon": "🧸"})
    new = []
    for d in sorted(p for p in SRC.iterdir() if p.is_dir() and p.name not in SKIP and (p / "index.html").exists()):
        raw = (d / "index.html").read_text("utf-8")
        ld = {}
        for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', raw, S):
            for o in (lambda j: j if isinstance(j, list) else [j])(json.loads(m.group(1))):
                if o.get("@type") == "VideoGame": ld = o
        name = ld.get("name") or d.name.replace("-", " ").title()
        out = strip(raw, name, d.name)
        gid = "kids-" + d.name; dst = ROOT / "games" / gid; dst.mkdir(parents=True, exist_ok=True)
        (dst / "index.html").write_text(out, "utf-8")
        for f in d.iterdir():   # only copy extra files the game page actually uses
            if f.name != "index.html" and f.is_file() and f.name in out:
                if f.suffix == ".css": (dst / f.name).write_text(f.read_text("utf-8").replace("../catalogue/fonts/", "../_shared/fonts/").replace("/catalogue/fonts/", "../_shared/fonts/"), "utf-8")
                else: shutil.copy(f, dst / f.name)
        age = ld.get("typicalAgeRange", "")
        genre = ld.get("genre", "Casual")
        kw = re.findall(r'<meta name="keywords" content="([^"]*)"', raw)
        tags = ["kids", genre.lower()] + ([f"ages {age}"] if age else [])
        for k in (kw[0].split(", ")[1:] if kw else []):
            if k.lower() not in ("free online game for kids", "browser game", "no ads", "no download", "kids games", "play in browser") and k.lower() not in tags: tags.append(k.lower())
        desc = clean_desc(ld.get("description", name))
        new.append({"id": gid, "title": name, "category": "kids", "desc": desc + (f" For ages {age}." if age else ""), "tags": tags[:7],
                    "thumb": {"emoji": "🧸", "c1": "#7c3aed", "c2": "#f472b6", "img": f"thumbs/{gid}.jpg"},
                    "author": "GamingHub", "license": "Original work © GamingHub (all rights reserved)", "source": "",
                    "attribution": "Original kids game by GamingHub (formerly Kiddo Games).", "orientation": "any", "kids": True})
        left = re.findall(r'(?:src|href)="/[^"]*"', out)
        if left: print("  leftover abs refs", gid, left[:4])
    db["games"] += new
    (ROOT / "data/games.json").write_text(json.dumps(db, ensure_ascii=False, indent=2), "utf-8")
    print(f"imported {len(new)} kids games")
main()
