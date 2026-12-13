#!/usr/bin/env python3
"""
GamingHub license-gated ingest tool.

Adds games to data/games.json ONLY when their license allows commercial,
ad-supported redistribution. Everything else is rejected and listed in a report.

USAGE
  python3 tools/ingest.py path/to/incoming            # dry run (default): shows what would happen
  python3 tools/ingest.py path/to/incoming --apply    # actually copy games + update games.json

INCOMING FOLDER LAYOUT (one sub-folder per game)
  incoming/
    cool-game/
      index.html          <- the game's entry point
      gamehub.json        <- metadata (see below)
      ...other files...

gamehub.json
  {
    "title": "Cool Game",
    "category": "arcade",              // arcade | puzzle | action | board | casual (or add your own)
    "desc": "One or two sentences.",
    "author": "Jane Developer",
    "license": "MIT",                  // SPDX id, see ALLOWED below
    "source": "https://github.com/jane/cool-game",   // where you got it
    "license_file": "LICENSE",         // optional: file inside the folder holding the license text
    "attribution": "Cool Game by Jane Developer, MIT License"  // optional extra credit text
  }

RULES
  * The license must be in ALLOWED (commercial use + redistribution OK).
  * Licenses with "NonCommercial" / "NoDerivatives", GPL-family (unless you opt in),
    "all rights reserved", or a missing license are REJECTED.
  * Games that load code from other sites (iframes of other domains, remote scripts
    other than allowed CDNs) are REJECTED: they would break or leak.
  * Entries must be unique by id.
"""
import argparse, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAMES_DIR = ROOT / "games"
DB_FILE = ROOT / "data" / "games.json"

# Licenses allowed for a commercial, ad-supported site (SPDX-style ids, compared case-insensitively).
ALLOWED = {
    "mit", "apache-2.0", "bsd-2-clause", "bsd-3-clause", "isc", "unlicense", "cc0-1.0", "0bsd", "zlib",
    "cc-by-3.0", "cc-by-4.0",           # attribution required: handled via the Game credits page
    "own",                              # work you or GamingHub created / hold a written license for
}
# Only enabled with --allow-copyleft and only after you've read the GPL obligations.
COPYLEFT = {"gpl-2.0", "gpl-3.0", "lgpl-2.1", "lgpl-3.0", "agpl-3.0", "mpl-2.0", "cc-by-sa-3.0", "cc-by-sa-4.0"}
REJECT_HINTS = ("noncommercial", "non-commercial", "-nc", "-nd", "all rights reserved", "proprietary", "unknown", "none", "")

ALLOWED_CDN = ("cdnjs.cloudflare.com", "cdn.jsdelivr.net", "unpkg.com", "fonts.googleapis.com", "fonts.gstatic.com")
REMOTE_RE = re.compile(r'(?:src|href)\s*=\s*["\'](https?:)?//([^/"\']+)', re.I)
IFRAME_RE = re.compile(r'<iframe[^>]+src\s*=\s*["\'](?:https?:)?//', re.I)


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def check(folder: Path, meta: dict, allow_copyleft: bool):
    """Return (ok, [reasons])."""
    why = []
    lic = str(meta.get("license", "")).strip().lower()
    ok_lics = ALLOWED | (COPYLEFT if allow_copyleft else set())
    if lic not in ok_lics:
        why.append(f"license '{meta.get('license', '')}' is not allowed for commercial use")
    for k in ("title", "category", "desc", "author", "license"):
        if not str(meta.get(k, "")).strip():
            why.append(f"missing '{k}' in gamehub.json")
    if lic != "own" and not str(meta.get("source", "")).strip():
        why.append("missing 'source' URL (needed to prove where it came from)")
    if not (folder / "index.html").is_file():
        why.append("no index.html entry point")
    else:
        lf = meta.get("license_file")
        if lic != "own" and not (lf and (folder / lf).is_file()):
            why.append("no license_file included — keep the license text next to the game")
        for f in list(folder.rglob("*.html")) + list(folder.rglob("*.js")):
            try:
                txt = f.read_text("utf-8", "ignore")
            except Exception:
                continue
            if IFRAME_RE.search(txt):
                why.append(f"{f.relative_to(folder)} embeds another website in an iframe")
                break
            bad = [m.group(2) for m in REMOTE_RE.finditer(txt) if not m.group(2).endswith(ALLOWED_CDN)]
            if bad:
                why.append(f"{f.relative_to(folder)} loads files from other sites: {sorted(set(bad))[:3]}")
                break
    for f in folder.rglob("*"):
        if f.suffix.lower() in (".swf", ".exe", ".apk", ".rom", ".nes", ".gba", ".smc", ".sfc", ".z64", ".iso"):
            why.append(f"contains a disallowed file type: {f.name}")
            break
    return (not why), why


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("incoming", help="folder containing one sub-folder per game")
    ap.add_argument("--apply", action="store_true", help="copy games and update data/games.json (default is a dry run)")
    ap.add_argument("--allow-copyleft", action="store_true", help="also accept GPL/LGPL/MPL/CC-BY-SA (read their obligations first)")
    a = ap.parse_args()

    inc = Path(a.incoming)
    if not inc.is_dir():
        sys.exit(f"Not a folder: {inc}")
    db = json.loads(DB_FILE.read_text("utf-8"))
    have = {g["id"] for g in db["games"]}
    cats = {c["id"] for c in db["categories"]}
    added, rejected = [], []

    for folder in sorted(p for p in inc.iterdir() if p.is_dir()):
        mf = folder / "gamehub.json"
        if not mf.is_file():
            rejected.append((folder.name, ["no gamehub.json metadata file"])); continue
        try:
            meta = json.loads(mf.read_text("utf-8"))
        except Exception as e:
            rejected.append((folder.name, [f"gamehub.json is not valid JSON: {e}"])); continue
        gid = slug(meta.get("id") or meta.get("title") or folder.name)
        ok, why = check(folder, meta, a.allow_copyleft)
        if gid in have:
            ok = False; why.append(f"id '{gid}' already exists")
        if meta.get("category") not in cats:
            ok = False; why.append(f"category '{meta.get('category')}' does not exist in games.json")
        if not ok:
            rejected.append((folder.name, why)); continue
        added.append((gid, folder, meta)); have.add(gid)

    for gid, folder, meta in added:
        print(f"  ACCEPT  {gid}  ({meta['license']})")
        if a.apply:
            dest = GAMES_DIR / gid
            shutil.copytree(folder, dest, ignore=shutil.ignore_patterns("gamehub.json", ".git", ".DS_Store"))
            db["games"].append({
                "id": gid, "title": meta["title"], "category": meta["category"], "desc": meta["desc"],
                "thumb": meta.get("thumb") or {"emoji": "🎮", "c1": "#3b2f8f", "c2": "#0e7490"},
                "tags": meta.get("tags", []), "author": meta["author"], "license": meta["license"],
                "source": meta.get("source", ""), "attribution": meta.get("attribution", ""),
                **({"orientation": meta["orientation"]} if meta.get("orientation") else {}),
            })
    for name, why in rejected:
        print(f"  REJECT  {name}")
        for w in why:
            print(f"            - {w}")
    if a.apply and added:
        DB_FILE.write_text(json.dumps(db, indent=2, ensure_ascii=False) + "\n", "utf-8")
    print(f"\n{len(added)} accepted, {len(rejected)} rejected." + ("" if a.apply else "  (dry run — add --apply to save)"))
    if a.apply and added:
        print("Next: run  python3 tools/build.py  then  python3 tools/qa.py  (tests every game), then commit.")


if __name__ == "__main__":
    main()
