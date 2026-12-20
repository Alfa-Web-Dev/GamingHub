# Game sources: what was checked, what was accepted, and why

Audit date: 2026-12-14. Evidence = the repository's own LICENSE file, its README, and its asset-credit files, read directly. "Code license" and "asset license" are checked separately, because a game's code can be MIT while its art, music or sounds are not.

**Rule used:** a game is accepted only if (1) its code license allows commercial use and redistribution, (2) every shipped asset (models, textures, sounds, music) has a stated license that also allows it, (3) it is not a clone of a commercial game or built on someone else's trademarks, (4) it carries no tracking code and loads nothing from other websites.

## Accepted and live (2)

| Game | Code license | Asset license evidence | Notes |
|---|---|---|---|
| **HexGL** (Thibaut Despoulain / BKcore) | MIT | README: "code and resources" MIT. `audio/LICENSE` lists each sound: CC BY 3.0 (boost, wind, destroyed), public domain (crash, music). Credits shown on the in-app Game credits page. | Removed Google Analytics, remote favicon, and a redirect to get.webgl.org. Touch + keyboard. |
| **Astray** (Rye Terrell) | Unlicense (public domain) | Whole repository released under the Unlicense. | Keyboard only (no touch controls). Uses an old three.js (r49) that still runs fine. |

## Verified clean on licenses but need a build step (not yet integrated)

These cannot be built in the current workspace because package installs are blocked. Each is a Vite/TypeScript project. Once package installs are allowed (Settings > Capabilities on claude.ai, then a new chat), they can be built and run through `tools/ingest.py`.

| Game | Code | Assets | Why it is promising |
|---|---|---|---|
| **The Lost Storm** (marginsystems) | MIT | `ASSETS.md` lists every model/texture with author and license: CC0, or CC BY 4.0 (credit required), fonts SIL OFL. Sound/voice served separately, so the offline build has no sound. | Isometric 3D action RPG. Repo ships an offline "portal build" made for game sites. |
| **Valley Ride** (StarKnightt) | MIT | `CREDITS.md`: own work, Poly Haven (CC0), freesound recordings (CC0), MakeHuman (CC0). | WebGPU/three.js horseback valley. About 45 MB. |
| **Ex Baron** (DAI Studio) | BSD-2-Clause | Not documented in the repo. **Must be checked before use.** | 3D driving game. |

## Rejected (with reasons)

| Source | Reason |
|---|---|
| unblocked-2026, unblokedgames, ub-g, famobigames, slopeonlinefree, drift-hunters-2, coolubg2, git-hub-games, Riszl/ubg1000 | Mirrors/scrapes of other sites, iframes of third-party sites, and rips of commercial games. No rights to republish. See the earlier audit. |
| **Mint Playground** (60 experiences) | Code is MIT, but models and audio are hotlinked from `cdn.mint.gg`, are not in the repo, and no license for those assets is stated there. Needs Mint's written asset terms first. Also includes clones of commercial titles. |
| **xwing** | No LICENSE file; X-Wing is Star Wars IP. |
| **web-marbles** | GPL-3.0 (copyleft). |
| **cayley-flight-simulator** | Weather data comes from an API that is free for non-commercial use only; depends on outside map servers. |
| **javascript-racer** | MIT code, but its music is licensed only for use inside that project. |
| **server-survival** | MIT code, but music/sounds have no stated source or license; loads Tailwind from a CDN. |
| **VoxLords, ParrotHunt** | Sounds from soundbible.com and textures from opengameart.org with no per-file license record; ParrotHunt is a Duck Hunt homage. |
| **ThreeCraft, CrossRoad, turbo-kart-rally, quakejs, mkjs** and similar | Clones or homages of commercial games (Minecraft, Crossy Road, Mario Kart, Quake) or require the original game's assets. |
| Trilarion/opensourcegames database | 2,035 entries; 228 are web games; 99 have permissive code licenses; only 32 survive the clone/asset filter and only 4 of those are 3D. Most are older 2D games. |

## Not yet checked

skyfall, PaletteRider, castle-valley, viber3d, three-voxel-destruction, threejs-games.github.io (no license stated in the list that mentioned them; must be read from each repo).

## How to add more

1. Put the game in a folder with `gamehub.json` (see top of `tools/ingest.py`).
2. `python3 tools/ingest.py <folder>` (preview) then `--apply`.
3. Add its attribution text to `gamehub.json`; it appears on the Game credits page.
4. `python3 tools/build.py` then `python3 tools/qa.py`.

## Original games by GamingHub (owned by the site owner)

Neon Runner, Sky Rings, Tower Stack, Highway Rush, Voxel Valley and Last Outpost (plus the earlier 2D games) are written from scratch for this project; code and art are original and belong to the site owner. They use only:

- **three.js r184** — MIT License, © three.js authors, vendored in `vendor/three/` (license text kept in `vendor/three/LICENSE`).
- Sounds are generated live with the Web Audio API (no audio files). Thumbnails are screenshots of the games themselves.

## Drop Zone (original game, added with third-party CC0 assets)
- Game code, map layout, buildings/interiors, AI and sound engine: original work © GamingHub (all rights reserved).
- 3D models (characters, weapons, vehicles, props): **Quaternius "Zombie Apocalypse Kit" (March 2024), CC0 1.0** – obtained from the `sigco3111/assets-3d-lowpoly` collection (zip contained Quaternius License.txt, CC0). Files used are under `games/drop-zone/assets/`.
- three.js r184 incl. GLTFLoader, SkeletonUtils, BufferGeometryUtils (MIT) in `vendor/three/`.
- All audio is synthesized at runtime (WebAudio); no audio files.

## Metro Sprint
- Characters/props: Quaternius Zombie Apocalypse Kit (CC0) — `games/metro-sprint/assets/char`, `env`.
- Buildings: Kenney "Starter Kit City Builder" models (CC0 per its README; repo code MIT) — `games/metro-sprint/assets/city`.
- Trains, ramps, barriers, track, skyline, sky, music and sound effects: original procedural code (©GamingHub).

## Relic Run
- 3D models: **Kay Lousberg (KayKit)** — Dungeon Remastered, Medieval Hexagon Pack, Character Pack Adventures and Character Pack Skeletons, all **CC0 1.0** (GitHub: `KayKit-Game-Assets/...`). Files used (animations trimmed with `tools/glb_compact.py`) are under `games/relic-run/assets/`.
- Path generator, corner/turn logic, obstacles, chasers, lighting, sky, UI and audio: original work © GamingHub (all rights reserved). Audio is synthesized at runtime.
- three.js r184 incl. GLTFLoader, SkeletonUtils, BufferGeometryUtils (MIT) in `vendor/three/`.

## Kids Zone (75 games, ids `kids-*`)
- Imported from the owner's own earlier website export ("Kiddo Games", kiddogames.fun) — original work of the site owner (© GamingHub, all rights reserved). Import tool: `tools/import_kids.py` (strips the old site's SEO tags, analytics, nav bar and cross-links, rewrites paths, adds `GH.ready()` and a storage shim `games/_shared/kidshim.js` so progress is saved through the app).
- 4 games (Castle Cup, Cloud Pony, Star Hedge Maze, Sky Obby) use **three.js r160** (MIT, © three.js authors) — `vendor/three-0.160/` (license kept next to it).
- Nunito font (SIL Open Font License 1.1) in `games/_shared/fonts/`.
- Kids Zone has no ad slots by design (child-directed content; see README note on COPPA/AdSense child-directed settings).
- Kids Zone front page (`kids/`, built by `tools/build_kids_hub.py`) is the owner's original Kiddo Games home page: illustrated/animated game cards, search and category filters (original work).

## Cover art (data/art.json)
Illustrated, animated SVG covers. The 19 GamingHub games are drawn by `tools/make_art.py` (original work). The 75 Kids Zone banners are the original Kiddo Games scene illustrations (owner's own work), extracted from the old site; ids are namespaced per game.

## In-game fonts (games/_shared/fonts)
Latin subsets of SIL Open Font License 1.1 fonts: Erica One, Gloock, Bricolage Grotesque, Silkscreen, Pixelify Sans, Nothing You Could Do, Smooch Sans, Big Shoulders, Tektur, Lora, Outfit, Jura.

## Recorded sound effects and music (games/_shared/audio, built by tools/make_audio.py)
All files are real recordings / composed tracks released as **CC0 1.0 / public domain**, taken from the curated collection `Robj1925/free-sfx-library` (each upstream license checked there) and re-encoded to small MP3s:
- **Kenney** (kenney.nl) Interface Sounds, Impact Sounds, RPG Audio — CC0.
- **Wyzowl sfx-kit** (whooshes, pops, bounces, impacts, money, celebration) — CC0.
- **Soundza soundkit** (cartoon pops, squeaks, fanfares, fail horns; 25 music beds used as background music) — CC0 (LICENSE-AUDIO in upstream).
- **Warfork CC0 sound set** (weapons, footsteps, pickups, player voices, plus the "fvi-" music tracks) — CC0 (Team Forbidden).
- **Lavender CC0 packs**: 80 CC0 creature SFX, 100 CC0 SFX, 25 CC0 bang SFX, 50 CC0 sci-fi SFX, "Micro Pack – Cat Meows", "bb – Slide Whistle", Retro Arcade vehicle loops — CC0.
- **jinglescript** foley (coin drop) — CC0.
No credit is required; the authors are thanked here anyway.

## Crypt Horde (original game, third-party CC0 assets)
- 3D models (heroes Knight/Mage/Barbarian/Rogue, Skeleton Warrior/Minion/Rogue, Dungeon Remastered pieces) by **Kay Lousberg (KayKit)**, **CC0 1.0** — reused from `games/relic-run/assets/`. Game code, merging of skinned meshes, weapons, UI and cover art are original.
