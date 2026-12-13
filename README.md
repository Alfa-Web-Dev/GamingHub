# GamingHub

A free, ad-supported browser games site that feels like an app. Works on phones, tablets and computers, can be installed to the home screen, remembers favorites / recent games / best scores, and runs every game in a safe sandbox.

**You do not need to code to run this.** Everything below is copy-and-paste.

---

## 1. Put it on the internet (free, about 5 minutes)

1. Open this repo on GitHub → **Settings** → **Pages**.
2. Under **Build and deployment**, set **Source: Deploy from a branch**, **Branch: `main`**, **Folder: `/ (root)`** → **Save**.
3. After a minute your site is live at `https://alfa-web-dev.github.io/GamingHub/`.

When you pick your real domain later, see section 5.

## 2. Before you launch: fill in these two things

Open `data/games.json` (top of the file, the `"site"` block):

```json
"site": {
  "name": "GamingHub",
  "base_url": "https://alfa-web-dev.github.io/GamingHub",
  "contact_email": ""
}
```

- **contact_email**: put a real email. It appears on the Privacy, Terms and Copyright pages. Ad networks require a way to contact you.
- **base_url**: your final web address, no slash at the end (change it when you get a real domain).

Then run `python3 tools/build.py` (or ask Claude to) so the search-engine pages and sitemap are regenerated.

## 3. Turn on ads

Ads are **off** until you do this. Edit `js/ads.config.js`.

1. Apply at <https://adsense.google.com>. Google reviews the site first. Things that matter for approval (check Google's current rules, they change): your **own domain** (free `github.io` addresses are often not accepted), a working Privacy Policy and contact email (included here), and **enough original content**. A site with only a handful of games is likely to be rejected as "low value", so grow the catalog first.
2. After approval, paste your publisher ID (`ca-pub-…`) and your ad-unit slot numbers into `js/ads.config.js`.
3. AdSense will also ask for an `ads.txt` file in the site root. It gives you the exact line; create a file named `ads.txt` with that line.
4. Depending on where your visitors live (EU, UK, and some other regions), a consent banner is legally required for personalised ads. Use Google's free consent tool inside AdSense (Privacy & messaging).

Honest expectation: income depends entirely on traffic. A new site earns little at first. Treat it as a slow-growing project.

## 4. Adding more games (the legal way)

**Never copy games from "unblocked games" repositories.** Those collections are mostly rips of commercial games (Subway Surfers, Among Us and so on) or iframes of other people's sites, with no permission to republish. On an ad-earning site that gets you DMCA takedowns, a banned ad account and a suspended host.

Safe sources for 1,000+ games:

- **Publisher programs** such as GameDistribution and GameMonetize: free sign-up, big catalogs, built for sites like this. You agree to their terms and they share ad revenue. (Ask Claude to build the adapter once your account is approved and you can see their feed format.)
- **Open-source games** with MIT, Apache-2.0, BSD, CC0 or CC-BY licenses (GitHub, itch.io creators who state a license, js13kGames entries that list one).
- **Games you or a freelancer make**, with a written agreement that you own them.

To add a game from a folder:

```
python3 tools/ingest.py path/to/folder-of-games            # preview: shows accepted / rejected and why
python3 tools/ingest.py path/to/folder-of-games --apply    # really add them
python3 tools/build.py                                     # regenerate search-engine pages
python3 tools/qa.py                                        # test every game on a phone-sized browser
```

What was checked so far, and why each source was accepted or rejected, is recorded in [docs/SOURCES.md](docs/SOURCES.md).

Each game folder needs `index.html` plus a small `gamehub.json` (see the top of `tools/ingest.py`). The tool **rejects** anything with a missing/unsuitable license, games that load code from other websites, Flash/ROM/executable files, and duplicates. Rejected games are listed with the reason, so nothing sneaks in.

## 5. Moving to your real domain

1. Buy a domain (any registrar) and in repo **Settings → Pages → Custom domain** enter it. Follow GitHub's DNS instructions.
2. Change `base_url` in `data/games.json`, then run `python3 tools/build.py` and commit.

## 6. What's in the box

| Path | What it is |
|---|---|
| `index.html`, `css/`, `js/app.js` | The app: home, categories, search, favorites, recent, full-screen player |
| `games/<id>/` | One folder per game, each runs in a locked-down sandbox |
| `data/games.json` | The catalog (and site settings) |
| `play/<id>/` | Auto-generated pages for Google (made by `tools/build.py`) |
| `sw.js`, `manifest.webmanifest`, `icons/` | "Install to home screen" and offline support |
| `pages/` | Privacy, Terms, Copyright (DMCA) text. These are templates: have a lawyer review them before relying on them |
| `tools/ingest.py` | License-checking importer |
| `tools/qa.py` | Automatic tests for every game |

**Making a change reach users:** if you change `index.html`, `css/`, or `js/`, open `sw.js` and change `gh-v1` to `gh-v2` (then v3, …) so installed copies update.

## 7. Making a game that works here

A game is a folder with an `index.html`. To report that it loaded and to save a high score, include the helper:

```html
<script src="../_shared/gh.js"></script>
<script>
  GH.ready();        // call once the game is playable
  GH.score(1234);    // call whenever the score changes; the app keeps the best one
</script>
```

Games run sandboxed (no access to the site's data) and must not load files from other websites.
