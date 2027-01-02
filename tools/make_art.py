#!/usr/bin/env python3
"""Draws the illustrated, animated cover art for GamingHub's own games (square, 400x400) and
merges it with the Kids Zone banners into data/art.json.  Usage: python3 tools/make_art.py"""
import json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent

def A(n, d, ease="ease-in-out", extra="", delay=0):
    return f'style="animation:{n} {d}s {ease} {delay}s infinite;transform-box:fill-box;transform-origin:center{extra}"'

def svg(body, defs=""):
    return f'<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>{defs}</defs>{body}</svg>'

def lg(i, stops, x2=0, y2=1):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">{s}</linearGradient>'

def stars(seed, n=18, y1=0, y2=200, c="#fff"):
    import random; r = random.Random(seed); o = ""
    for i in range(n):
        o += f'<circle cx="{r.randint(8,392)}" cy="{r.randint(y1,y2)}" r="{r.choice([1.2,1.6,2.2])}" fill="{c}" {A("gh-twinkle",r.choice([2,2.6,3.2]),delay=round(r.random()*2,1))}/>'
    return o

def cloud(x, y, s=1, c="#fff", op=.95, d=9, delay=0):
    return f'<g {A("gh-drift",d,delay=delay)} opacity="{op}"><g transform="translate({x} {y}) scale({s})" fill="{c}"><ellipse cx="0" cy="0" rx="34" ry="14"/><ellipse cx="-18" cy="-8" rx="18" ry="14"/><ellipse cx="12" cy="-12" rx="22" ry="16"/></g></g>'

ART = {}

# ───────────── Relic Run ─────────────
def relic():
    d = lg("a", [(0, "#ffe29a"), (.55, "#ff9f5a"), (1, "#e8564b")])
    b = f'<rect width="400" height="400" fill="url(#a)"/>'
    b += f'<circle cx="200" cy="150" r="78" fill="#fff3c4" opacity=".55" {A("gh-pulse",4)}/><circle cx="200" cy="150" r="52" fill="#fff8dc"/>'
    b += '<path d="M0 230 L70 170 L130 215 L200 150 L270 210 L335 165 L400 225 V400 H0Z" fill="#4a2f55" opacity=".55"/>'
    b += '<path d="M0 250 Q80 205 160 240 T400 235 V400 H0Z" fill="#2f5d3a"/>'
    # temple
    b += '<g><rect x="140" y="170" width="120" height="14" fill="#8a6a4a"/><rect x="128" y="184" width="144" height="16" fill="#9b7a56"/><rect x="116" y="200" width="168" height="18" fill="#ad8a62"/><rect x="104" y="218" width="192" height="20" fill="#bf9a6e"/>'
    b += '<rect x="170" y="140" width="60" height="30" fill="#7a5a3e"/><rect x="186" y="150" width="28" height="20" fill="#2b1b2e"/></g>'
    # path
    b += '<path d="M170 238 L230 238 L330 400 H70Z" fill="#d9b98c"/><path d="M185 238 L215 238 L240 400 H160Z" fill="#c9a574" opacity=".6"/>'
    for y, w in ((265, 70), (300, 108), (345, 160)): b += f'<path d="M{200-w} {y} H{200+w}" stroke="#a98458" stroke-width="3" opacity=".7"/>'
    # trees
    for x, y, s in ((50, 290, 1.2), (345, 300, 1.3), (95, 255, .8), (310, 262, .8)):
        b += f'<g transform="translate({x} {y}) scale({s})"><rect x="-5" y="0" width="10" height="34" fill="#5b3a21"/><path d="M0 -50 L30 4 H-30Z" fill="#2f8a4a"/><path d="M0 -76 L24 -24 H-24Z" fill="#3aa85a"/></g>'
    # relic
    b += f'<g {A("gh-bob",2.6)}><circle cx="200" cy="278" r="44" fill="#ffd34d" opacity=".35" {A("gh-pulse",2)}/>'
    b += '<path d="M200 244 L220 262 L214 296 H186 L180 262Z" fill="#ffc21a" stroke="#b9840a" stroke-width="3"/><circle cx="200" cy="268" r="8" fill="#e8564b"/><path d="M190 252 L200 246 L210 252" fill="none" stroke="#fff3b0" stroke-width="3"/></g>'
    # runner
    b += f'<g {A("gh-bob",.6)}><circle cx="200" cy="340" r="14" fill="#f2b987"/><path d="M186 334 Q200 318 214 334Z" fill="#7a4a24"/><rect x="188" y="352" width="24" height="30" rx="9" fill="#2d6cdf"/><path d="M192 380 L184 398 M208 380 L218 394" stroke="#233a6b" stroke-width="8" stroke-linecap="round"/><path d="M190 360 L174 346 M210 360 L228 350" stroke="#f2b987" stroke-width="6" stroke-linecap="round"/></g>'
    for x, y in ((150, 300), (252, 320), (232, 290)): b += f'<circle cx="{x}" cy="{y}" r="7" fill="#ffd34d" stroke="#d9a000" stroke-width="2" {A("gh-bob",1.4,delay=x/300)}/>'
    return svg(b, d)

# ───────────── Metro Sprint ─────────────
def metro():
    d = lg("a", [(0, "#3b2a8c"), (.6, "#c2488f"), (1, "#ff9a62")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    b += '<circle cx="300" cy="110" r="46" fill="#ffe3b0" opacity=".9"/>'
    for x, w, h in ((0, 46, 150), (44, 36, 110), (80, 56, 180), (140, 40, 130), (250, 50, 160), (300, 44, 120), (344, 60, 190)):
        b += f'<rect x="{x}" y="{250-h}" width="{w}" height="{h+60}" fill="#2a1f5e" opacity=".85"/>'
        for yy in range(250-h+10, 240, 22):
            for xx in range(x+7, x+w-8, 14): b += f'<rect x="{xx}" y="{yy}" width="6" height="8" fill="#ffd98a" opacity=".6"/>'
    b += '<path d="M200 220 L360 400 H40Z" fill="#40375f"/><path d="M200 220 L290 400 H110Z" fill="#4a4170"/>'
    b += '<path d="M200 220 L90 400 M200 220 L310 400" stroke="#cfd3ee" stroke-width="3"/><path d="M200 220 L200 400" stroke="#cfd3ee" stroke-width="3" stroke-dasharray="14 14" ' + A("gh-dash", .5, "linear").replace('style="', 'style="') + '/>'
    for k in (-1, 0, 1): b += f'<path d="M200 220 L{200+k*80} 400" stroke="#ffd98a" stroke-width="3" stroke-dasharray="10 18" opacity=".9" {A("gh-dash",.45,"linear")}/>'
    # train
    b += f'<g {A("gh-pulse",1.6)}><rect x="172" y="170" width="56" height="52" rx="10" fill="#e0e6ff"/><rect x="180" y="178" width="40" height="18" rx="4" fill="#27325e"/><circle cx="184" cy="210" r="5" fill="#fff6b8"/><circle cx="216" cy="210" r="5" fill="#fff6b8"/><path d="M168 212 L130 250 M232 212 L270 250" stroke="#fff6b8" stroke-width="10" opacity=".25" stroke-linecap="round"/></g>'
    # runner
    b += f'<g {A("gh-bob",.55)}><rect x="176" y="318" width="48" height="52" rx="16" fill="#ff5a3c"/><circle cx="200" cy="296" r="24" fill="#f2c394"/><path d="M174 292 Q200 262 226 292Z" fill="#2d6cdf"/><path d="M220 292 H246" stroke="#2d6cdf" stroke-width="8" stroke-linecap="round"/><circle cx="191" cy="298" r="3" fill="#2a1f1a"/><circle cx="209" cy="298" r="3" fill="#2a1f1a"/><path d="M193 307 Q200 312 207 307" stroke="#2a1f1a" stroke-width="2.4" fill="none"/><path d="M188 372 L178 396 M212 372 L226 392" stroke="#243a7a" stroke-width="12" stroke-linecap="round"/></g>'
    return svg(b, d)

# ───────────── Drop Zone ─────────────
def dropzone():
    d = lg("a", [(0, "#4cb4ff"), (.62, "#b5e6ff"), (1, "#e9f8ff")]) + lg("s", [(0, "#2aa6c8"), (1, "#0b6e9c")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    b += cloud(70, 70, 1.4) + cloud(320, 120, 1.1, d=11, delay=1) + cloud(150, 190, .9, d=8, delay=2)
    b += f'<g {A("gh-drift",14)}><g transform="translate(300 46)"><path d="M0 8 H54 L66 0 L54 -8 H8Z" fill="#6b7a8f"/><path d="M20 8 L8 26 H34 L40 8Z" fill="#4e5b70"/><rect x="4" y="-4" width="6" height="6" fill="#bfe3ff"/></g></g>'
    b += '<rect y="300" width="400" height="100" fill="url(#s)"/><path d="M0 330 Q40 322 80 330 T160 330 T240 330 T320 330 T400 330" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none"/>'
    b += '<path d="M60 320 Q110 262 190 266 Q270 258 330 312 Q310 340 200 342 Q90 344 60 320Z" fill="#f3d98c"/><path d="M92 316 Q130 280 195 284 Q256 280 296 312 Q250 330 190 330 Q130 330 92 316Z" fill="#4fae4f"/>'
    for x, y in ((150, 300), (230, 296), (262, 308)): b += f'<g transform="translate({x} {y})"><rect x="-3" y="0" width="6" height="14" fill="#6b4423"/><circle cx="0" cy="-4" r="13" fill="#2e8f3c"/></g>'
    b += '<rect x="196" y="298" width="22" height="16" fill="#9b6b3c"/><path d="M192 298 L207 286 L222 298Z" fill="#c0392b"/>'
    # parachute
    b += f'<g {A("gh-sway",3,extra=";transform-origin:200px 120px")}><g {A("gh-bob",2.4)}><path d="M110 190 Q110 70 200 70 Q290 70 290 190 Q245 165 200 190 Q155 165 110 190Z" fill="#e8483c"/><path d="M200 70 Q168 120 160 176 M200 70 Q232 120 240 176" stroke="#fff" stroke-width="12" fill="none" opacity=".9"/><path d="M110 190 L196 262 M290 190 L204 262 M160 176 L198 262 M240 176 L202 262" stroke="#4d3a2a" stroke-width="2"/>'
    b += '<circle cx="200" cy="256" r="12" fill="#f2c394"/><path d="M188 252 Q200 238 212 252Z" fill="#3a5a2a"/><rect x="188" y="266" width="24" height="30" rx="8" fill="#3d7a3a"/><rect x="180" y="274" width="12" height="22" rx="5" fill="#2a2a2a"/><path d="M192 292 L190 316 M208 292 L212 316" stroke="#2f4a28" stroke-width="9" stroke-linecap="round"/></g></g>'
    return svg(b, d)

# ───────────── Voxel Valley ─────────────
def cube(x, y, s, top, left, right):
    h = s / 2
    return f'<g transform="translate({x} {y})"><path d="M0 {-h} L{s} 0 L0 {h} L{-s} 0Z" fill="{top}"/><path d="M{-s} 0 L0 {h} V{h+s} L{-s} {s}Z" fill="{left}"/><path d="M{s} 0 L0 {h} V{h+s} L{s} {s}Z" fill="{right}"/></g>'
def voxel():
    d = lg("a", [(0, "#58b8ff"), (1, "#c9ecff")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    b += f'<rect x="296" y="36" width="52" height="52" fill="#ffe36a" {A("gh-spin",30,"linear")}/><rect x="306" y="46" width="32" height="32" fill="#fff3a0"/>'
    for x, y, c in ((60, 70, 1), (210, 40, 1.2), (150, 130, .8)):
        b += f'<g {A("gh-drift",10+c*3,delay=c)}><g fill="#fff"><rect x="{x}" y="{y}" width="{70*c}" height="{18*c}"/><rect x="{x+14*c}" y="{y-14*c}" width="{40*c}" height="{16*c}"/></g></g>'
    G, GL, GR = "#6cc24a", "#8a5a33", "#6e4526"
    base = 74; 
    for r in range(4):
        for c in range(4):
            x = 200 + (c - r) * 44; y = 230 + (c + r) * 22
            b += cube(x, y, 44, "#79d156" if (r + c) % 2 == 0 else "#6cc24a", GL, GR)
    # tall stack + tree
    for k in range(3): b += cube(200, 214 - k * 44 + 66, 44, "#79d156", GL, GR) if k == 2 else ""
    b += cube(200 + 44 * 0, 164, 44, "#79d156", GL, GR)
    b += '<g transform="translate(244 170)"><rect x="-8" y="-46" width="16" height="60" fill="#7a4a24"/><rect x="-8" y="-46" width="8" height="60" fill="#8f5a2c"/>'
    b += '<path d="M-34 -48 L0 -66 L34 -48 V-14 L0 4 L-34 -14Z" fill="#2e9a3c"/><path d="M-34 -48 L0 -66 L34 -48 L0 -30Z" fill="#46bd54"/><path d="M-34 -48 L0 -30 V4 L-34 -14Z" fill="#26822f"/></g>'
    b += f'<g {A("gh-bob",2)}><path d="M120 150 L134 142 L148 150 L134 158Z" fill="#7de4ff"/><path d="M120 150 L134 158 V176 L120 168Z" fill="#35b6d9"/><path d="M148 150 L134 158 V176 L148 168Z" fill="#1f8fb0"/></g>'
    return svg(b, d)

# ───────────── Last Outpost ─────────────
def outpost():
    d = lg("a", [(0, "#0a0f2c"), (.7, "#241a4a"), (1, "#4a2a5a")]) + '<radialGradient id="f"><stop offset="0" stop-color="#ffb347" stop-opacity=".85"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>'
    b = '<rect width="400" height="400" fill="url(#a)"/>' + stars(3, 26, 0, 190)
    b += '<circle cx="86" cy="86" r="40" fill="#f6f0c8"/><circle cx="72" cy="78" r="8" fill="#e4dba3"/><circle cx="98" cy="102" r="6" fill="#e4dba3"/><circle cx="86" cy="86" r="62" fill="#f6f0c8" opacity=".12"/>'
    b += '<path d="M0 250 Q90 200 180 240 T400 225 V400 H0Z" fill="#14122c"/><path d="M0 290 Q120 256 240 284 T400 276 V400 H0Z" fill="#0d0b20"/>'
    for x, y, s in ((300, 232, 1.2), (350, 246, .9), (250, 244, .8)): b += f'<g transform="translate({x} {y}) scale({s})"><rect x="-4" y="0" width="8" height="26" fill="#1b1230"/><path d="M0 -40 L24 6 H-24Z" fill="#102a2a"/></g>'
    # zombies
    for x, d_, y in ((300, 0, 300), (360, .5, 320), (110, .9, 310)):
        b += f'<g {A("gh-sway",1.4,delay=d_)}><g transform="translate({x} {y})"><rect x="-13" y="-6" width="26" height="40" rx="8" fill="#47506e"/><circle cx="0" cy="-20" r="15" fill="#7fb36a"/><circle cx="-5" cy="-22" r="2.6" fill="#e8402c"/><circle cx="6" cy="-22" r="2.6" fill="#e8402c"/><path d="M-13 4 L-34 -4 M13 4 L34 -2" stroke="#7fb36a" stroke-width="8" stroke-linecap="round"/></g></g>'
    # fire
    b += '<circle cx="200" cy="322" r="96" fill="url(#f)"/>'
    b += '<path d="M168 350 L232 338 M168 338 L232 350" stroke="#6b4423" stroke-width="10" stroke-linecap="round"/>'
    b += f'<g {A("gh-flick",.7,extra=";transform-origin:200px 346px")}><path d="M200 262 Q238 300 224 336 Q200 352 176 336 Q162 300 200 262Z" fill="#ff7a1a"/><path d="M200 292 Q222 316 212 338 Q200 346 188 338 Q178 316 200 292Z" fill="#ffd34d"/></g>'
    # barricade
    b += '<g fill="#5b3a21"><rect x="0" y="352" width="400" height="12"/><rect x="20" y="332" width="10" height="40"/><rect x="90" y="332" width="10" height="40"/><rect x="300" y="332" width="10" height="40"/><rect x="370" y="332" width="10" height="40"/></g>'
    return svg(b, d)

# ───────────── Neon Snake ─────────────
def snake():
    d = lg("a", [(0, "#1a0b4a"), (1, "#0a1a3e")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    for i in range(0, 401, 40): b += f'<path d="M{i} 0 V400 M0 {i} H400" stroke="#3a2a9a" stroke-width="1.5" opacity=".6"/>'
    pts = [(60, 300), (160, 300), (160, 200), (280, 200), (280, 100), (340, 100)]
    path = "M" + " L".join(f"{x} {y}" for x, y in pts)
    b += f'<path d="{path}" fill="none" stroke="#00e5ff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" opacity=".25" {A("gh-pulse",1.6)}/>'
    b += f'<path d="{path}" fill="none" stroke="#00e5ff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><path d="{path}" fill="none" stroke="#a6f6ff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 24" {A("gh-dash",.8,"linear")}/>'
    b += '<circle cx="340" cy="100" r="16" fill="#0a1a3e"/><circle cx="346" cy="94" r="5" fill="#fff"/><circle cx="346" cy="108" r="5" fill="#fff"/><circle cx="348" cy="94" r="2" fill="#111"/><circle cx="348" cy="108" r="2" fill="#111"/>'
    b += f'<g {A("gh-pulse",1)}><circle cx="60" cy="100" r="30" fill="#ff2e93" opacity=".3"/><circle cx="60" cy="100" r="16" fill="#ff2e93"/><path d="M60 84 Q66 72 78 72" stroke="#3ddc84" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="55" cy="95" r="4" fill="#fff" opacity=".7"/></g>'
    return svg(b, d)

# ───────────── Brick Smash ─────────────
def bricks():
    d = lg("a", [(0, "#16184e"), (1, "#2a1060")])
    b = '<rect width="400" height="400" fill="url(#a)"/>' + stars(5, 14, 200, 380)
    cols = ["#ff4d6d", "#ff9f1c", "#ffd23f", "#3ddc84", "#22b8ff", "#8b5cf6"]
    for r in range(6):
        for c in range(6):
            if (r, c) in ((1, 2), (2, 2), (3, 4), (0, 5)): continue
            b += f'<rect x="{18+c*60}" y="{26+r*32}" width="54" height="26" rx="6" fill="{cols[r]}"/><rect x="{18+c*60}" y="{26+r*32}" width="54" height="9" rx="4" fill="#fff" opacity=".25"/>'
    b += f'<g {A("gh-slide",3.2)}><rect x="150" y="354" width="100" height="18" rx="9" fill="#e8ecff"/><rect x="150" y="354" width="100" height="7" rx="4" fill="#fff"/></g>'
    b += f'<g {A("gh-drift",1.6,"linear")}><g {A("gh-arc",.8,"ease-out",extra=";animation-direction:alternate")}><circle cx="200" cy="320" r="26" fill="#fff" opacity=".2"/><circle cx="200" cy="320" r="12" fill="#fff"/></g></g>'
    return svg(b, d)

# ───────────── Space Dodger ─────────────
def space():
    d = lg("a", [(0, "#0b1033"), (.6, "#2a1b6e"), (1, "#5a2a8a")])
    b = '<rect width="400" height="400" fill="url(#a)"/>' + stars(8, 34, 0, 400)
    b += '<circle cx="330" cy="90" r="46" fill="#ff8f5a"/><circle cx="318" cy="80" r="12" fill="#e8703c"/><circle cx="345" cy="104" r="8" fill="#e8703c"/><ellipse cx="330" cy="92" rx="74" ry="14" fill="none" stroke="#ffd9a8" stroke-width="5" opacity=".7" transform="rotate(-18 330 92)"/>'
    for x, y, s, dl in ((70, 40, 1, 0), (150, -20, .7, .8), (270, 10, 1.2, 1.5), (330, 0, .6, .4)):
        b += f'<g style="animation:gh-fall {3.4/s}s linear {dl}s infinite"><g {A("gh-spin",5,"linear")}><g transform="translate({x} {y}) scale({s})"><path d="M-22 -8 L-8 -24 L14 -20 L26 -2 L18 20 L-6 26 L-24 12Z" fill="#9aa3c7"/><path d="M-8 -24 L14 -20 L2 -4Z" fill="#c4cbe8"/><circle cx="6" cy="8" r="6" fill="#7d86ab"/></g></g></g>'
    b += f'<g {A("gh-bob",1.4)}><path d="M200 252 L236 330 L200 316 L164 330Z" fill="#e8ecff"/><path d="M200 252 L200 316 L164 330Z" fill="#b9c2e8"/><circle cx="200" cy="288" r="9" fill="#22b8ff"/><path d="M178 322 Q200 372 222 322 Q200 336 178 322Z" fill="#ffb347" {A("gh-flick",.3,extra=";transform-origin:200px 322px")}/><path d="M164 330 L146 344 L170 322Z M236 330 L254 344 L230 322Z" fill="#ff4d6d"/></g>'
    return svg(b, d)

# ───────────── Tile Merge ─────────────
def tiles():
    d = lg("a", [(0, "#12b59a"), (1, "#2a6fdb")])
    b = '<rect width="400" height="400" fill="url(#a)"/><circle cx="360" cy="40" r="90" fill="#fff" opacity=".08"/><circle cx="30" cy="380" r="110" fill="#fff" opacity=".08"/>'
    b += '<rect x="40" y="60" width="320" height="280" rx="26" fill="#0b3b5c" opacity=".55"/>'
    spec = {(0,0):("2","#bfe3ff","#0b3b5c"),(1,0):("4","#7cc4ff","#0b3b5c"),(2,0):("8","#ffb347","#fff"),(0,1):("16","#ff7a4d","#fff"),(1,1):("32","#ff4d6d","#fff"),(2,1):("2","#bfe3ff","#0b3b5c"),(1,2):("64","#ffd23f","#6a4300"),(2,2):("4","#7cc4ff","#0b3b5c")}
    for r in range(3):
        for c in range(3):
            x = 52 + c * 100; y = 72 + r * 88
            b += f'<rect x="{x}" y="{y}" width="92" height="80" rx="16" fill="#0b3b5c" opacity=".45"/>'
            if (c, r) in spec:
                t, f, tc = spec[(c, r)]
                anim = A("gh-pulse", 1.8, delay=c * .3 + r * .2) if t in ("64",) else A("gh-bob", 3 + c, delay=r * .4)
                b += f'<g {anim}><rect x="{x}" y="{y}" width="92" height="80" rx="16" fill="{f}"/><rect x="{x}" y="{y}" width="92" height="30" rx="14" fill="#fff" opacity=".2"/><text x="{x+46}" y="{y+53}" text-anchor="middle" font-family="Nunito,Arial Rounded MT Bold,Arial,sans-serif" font-weight="900" font-size="{38 if len(t)<3 else 32}" fill="{tc}">{t}</text></g>'
    return svg(b, d)

# ───────────── Memory Match ─────────────
def memory():
    d = lg("a", [(0, "#7a3cff"), (1, "#d6409f")])
    b = '<rect width="400" height="400" fill="url(#a)"/>' + stars(11, 16, 0, 400, "#fff")
    def back(x, y, anim=""):
        return f'<g {anim}><rect x="{x}" y="{y}" width="96" height="124" rx="16" fill="#4a2cc4"/><rect x="{x+8}" y="{y+8}" width="80" height="108" rx="11" fill="none" stroke="#a592ff" stroke-width="3"/><text x="{x+48}" y="{y+76}" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="48" fill="#c9bcff">?</text></g>'
    def face(x, y, shape, col, anim=""):
        s = {"star": '<path d="M0 -26 L8 -8 L28 -6 L13 8 L18 28 L0 17 L-18 28 L-13 8 L-28 -6 L-8 -8Z"', "heart": '<path d="M0 24 C-34 0 -22 -28 0 -12 C22 -28 34 0 0 24Z"', "circle": '<circle r="24"', "tri": '<path d="M0 -26 L28 22 H-28Z"'}[shape]
        return f'<g {anim}><rect x="{x}" y="{y}" width="96" height="124" rx="16" fill="#fff"/><g transform="translate({x+48} {y+62})">{s} fill="{col}"/></g></g>'
    cx = (20, 152, 284); cy = (46, 214)
    b += back(cx[0], cy[0]) + face(cx[1], cy[0], "star", "#ffb800", A("gh-flip", 4)) + back(cx[2], cy[0])
    b += face(cx[0], cy[1], "heart", "#ff3d71") + back(cx[1], cy[1]) + face(cx[2], cy[1], "star", "#ffb800", A("gh-flip", 4, delay=2))
    return svg(b, d)

# ───────────── Minefield ─────────────
def mines():
    d = lg("a", [(0, "#3a4a6b"), (1, "#1c2540")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    grid = [["1","","","1","F"],["1","","1","2","1"],["2","1","1","M","1"],["F","2","","1","1"],["1","1","","",""]]
    cols = {"1":"#5aa9ff","2":"#3ddc84","M":"#fff","F":"#fff"}
    for r in range(5):
        for c in range(5):
            x = 32 + c * 68; y = 40 + r * 68; v = grid[r][c]
            covered = (r + c) % 3 == 0 and v in ("", "1", "F", "M") or v == "F"
            b += f'<rect x="{x}" y="{y}" width="62" height="62" rx="12" fill="{"#7b8fc2" if covered else "#cdd7ee"}"/>'
            if covered: b += f'<rect x="{x}" y="{y}" width="62" height="24" rx="11" fill="#fff" opacity=".22"/>'
            if v == "F": b += f'<g {A("gh-sway",1.6,extra=";transform-origin:%dpx %dpx"%(x+24,y+50))}><path d="M{x+24} {y+50} V{y+12}" stroke="#2a2a2a" stroke-width="4"/><path d="M{x+24} {y+12} L{x+50} {y+22} L{x+24} {y+32}Z" fill="#ff3d3d"/></g>'
            elif v == "M": b += f'<g {A("gh-pulse",1.2)}><circle cx="{x+31}" cy="{y+31}" r="15" fill="#1b1b1b"/><path d="M{x+31} {y+8} V{y+54} M{x+8} {y+31} H{x+54} M{x+15} {y+15} L{x+47} {y+47} M{x+47} {y+15} L{x+15} {y+47}" stroke="#1b1b1b" stroke-width="4"/><circle cx="{x+26}" cy="{y+26}" r="4" fill="#fff"/></g>'
            elif v and not covered: b += f'<text x="{x+31}" y="{y+43}" text-anchor="middle" font-family="Nunito,Arial,sans-serif" font-weight="900" font-size="34" fill="{cols[v]}">{v}</text>'
    return svg(b, d)

# ───────────── Tic Tac Toe ─────────────
def ttt():
    d = lg("a", [(0, "#13b8a6"), (1, "#7a3cff")])
    b = '<rect width="400" height="400" fill="url(#a)"/><circle cx="40" cy="40" r="120" fill="#fff" opacity=".07"/><circle cx="380" cy="380" r="140" fill="#fff" opacity=".07"/>'
    b += '<path d="M146 50 V350 M254 50 V350 M50 146 H350 M50 254 H350" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".95"/>'
    def X(cx, cy, dl): return f'<path d="M{cx-26} {cy-26} L{cx+26} {cy+26} M{cx+26} {cy-26} L{cx-26} {cy+26}" stroke="#ff4d8d" stroke-width="14" stroke-linecap="round" stroke-dasharray="80" {A("gh-draw",4,delay=dl)}/>'
    def O(cx, cy, dl): return f'<circle cx="{cx}" cy="{cy}" r="28" fill="none" stroke="#ffe066" stroke-width="14" stroke-dasharray="180" {A("gh-draw",4,delay=dl)}/>'
    b += X(98, 98, 0) + O(200, 98, .4) + O(302, 200, .8) + X(200, 200, 1.2) + X(302, 302, 1.6) + O(98, 302, 2)
    b += f'<path d="M80 80 L322 322" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".0"/>'
    return svg(b, d)

# ───────────── Reflex Tap ─────────────
def reflex():
    d = lg("a", [(0, "#ffd23f"), (1, "#ff8a3c")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    for i in range(12): b += f'<path d="M200 200 L{200+300*__import__("math").cos(i*.5236):.0f} {200+300*__import__("math").sin(i*.5236):.0f}" stroke="#fff" stroke-width="22" opacity=".12"/>'
    for dl in (0, .7, 1.4): b += f'<circle cx="200" cy="200" r="90" fill="none" stroke="#fff" stroke-width="8" {A("gh-ripple",2.1,"ease-out",delay=dl)}/>'
    b += f'<g {A("gh-pulse",1)}><circle cx="200" cy="200" r="100" fill="#fff" opacity=".35"/><circle cx="200" cy="200" r="82" fill="#fff"/><path d="M222 126 L164 212 H196 L178 276 L238 186 H206Z" fill="#ff8a00" stroke="#d96b00" stroke-width="4" stroke-linejoin="round"/></g>'
    return svg(b, d)

# ───────────── Astray ─────────────
def astray():
    d = lg("a", [(0, "#1a5a6e"), (1, "#0a2a40")]) + '<radialGradient id="g" cx=".35" cy=".3"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#bfe9ff"/><stop offset="1" stop-color="#3a8fd6"/></radialGradient>'
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    walls = [(30, 40, 340, 26), (30, 40, 26, 320), (30, 334, 340, 26), (344, 40, 26, 320), (110, 106, 26, 150), (110, 106, 140, 26), (190, 190, 26, 110), (190, 274, 100, 26), (270, 150, 26, 110)]
    for x, y, w, h in walls: b += f'<rect x="{x+6}" y="{y+8}" width="{w}" height="{h}" rx="8" fill="#06182a" opacity=".5"/><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#e8b27a"/><rect x="{x}" y="{y}" width="{w}" height="{min(h,10)}" rx="5" fill="#fff" opacity=".28"/>'
    b += '<circle cx="320" cy="310" r="14" fill="#3ddc84" opacity=".8"/><circle cx="320" cy="310" r="6" fill="#fff"/>'
    b += f'<g {A("gh-drift",3.4,"ease-in-out",extra=";animation-name:gh-roll")}><circle cx="80" cy="310" r="24" fill="url(#g)"/><ellipse cx="72" cy="300" rx="7" ry="5" fill="#fff" opacity=".9"/></g>'
    return svg(b, d)

# ───────────── HexGL ─────────────
def hexgl():
    d = lg("a", [(0, "#060a2a"), (.55, "#1a2a8a"), (1, "#3a55d6")])
    b = '<rect width="400" height="400" fill="url(#a)"/>' + stars(21, 20, 0, 170, "#bfe3ff")
    b += '<path d="M0 190 L60 150 L110 185 L170 130 L240 178 L300 140 L400 190 V240 H0Z" fill="#0d1450" opacity=".8"/>'
    b += '<path d="M200 190 L420 400 H-20Z" fill="#0b1240"/><path d="M200 190 L-20 400 M200 190 L420 400" stroke="#27e5ff" stroke-width="5"/><path d="M200 190 L130 400 M200 190 L270 400" stroke="#27e5ff" stroke-width="2" opacity=".5"/>'
    b += f'<path d="M200 190 L200 400" stroke="#ff4dd2" stroke-width="5" stroke-dasharray="16 22" {A("gh-dash",.4,"linear")}/>'
    for y in (230, 270, 320): b += f'<path d="M{200-(y-190)*1.05:.0f} {y} H{200+(y-190)*1.05:.0f}" stroke="#27e5ff" stroke-width="2" opacity=".35"/>'
    b += f'<g {A("gh-bob",.9)}><path d="M200 290 L246 350 L200 338 L154 350Z" fill="#e8ecff"/><path d="M200 290 L200 338 L154 350Z" fill="#9aa8e8"/><path d="M200 306 L212 330 H188Z" fill="#27e5ff"/><path d="M168 346 Q200 394 232 346 Q200 362 168 346Z" fill="#ff4dd2" {A("gh-flick",.25,extra=";transform-origin:200px 346px")}/></g>'
    return svg(b, d)

# ───────────── Neon Runner ─────────────
def nrunner():
    d = lg("a", [(0, "#1b0a4a"), (.55, "#8a1fa8"), (1, "#ff4d9a")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    b += '<circle cx="200" cy="170" r="84" fill="#ffd23f"/>'
    for i, y in enumerate((150, 168, 184, 198, 210)): b += f'<rect x="100" y="{y}" width="200" height="{3+i*1.6}" fill="#9a2a9a" opacity=".85"/>'
    b += '<rect y="214" width="400" height="186" fill="#12062e"/>'
    for i in range(-6, 7): b += f'<path d="M200 214 L{200+i*90} 400" stroke="#ff4dd2" stroke-width="2" opacity=".8"/>'
    for k, y in enumerate((236, 262, 296, 340)): b += f'<path d="M0 {y} H400" stroke="#27e5ff" stroke-width="2" opacity=".6" {A("gh-bob",1.2,delay=k*.1)}/>'
    for x, y, c in ((98, 270, "#ff4dd2"), (300, 304, "#ffd23f")): b += f'<g {A("gh-pulse",1.4)}><rect x="{x-20}" y="{y-20}" width="40" height="40" rx="6" fill="{c}"/><rect x="{x-20}" y="{y-20}" width="40" height="12" rx="5" fill="#fff" opacity=".35"/></g>'
    b += f'<g {A("gh-bob",.7)}><rect x="166" y="298" width="68" height="68" rx="10" fill="#27e5ff"/><rect x="166" y="298" width="68" height="22" rx="8" fill="#fff" opacity=".4"/><rect x="156" y="372" width="88" height="10" rx="5" fill="#27e5ff" opacity=".35"/></g>'
    return svg(b, d)

# ───────────── Sky Rings ─────────────
def rings():
    d = lg("a", [(0, "#2a9bff"), (1, "#b5ecff")])
    b = '<rect width="400" height="400" fill="url(#a)"/>' + cloud(70, 80, 1.5) + cloud(330, 60, 1.2, d=12, delay=1) + cloud(300, 320, 1.6, d=10) + cloud(60, 330, 1.2, d=8, delay=2)
    for i, (r, op) in enumerate(((120, .35), (92, .55), (64, .85))):
        b += f'<ellipse cx="200" cy="190" rx="{r}" ry="{r*.9:.0f}" fill="none" stroke="#ffd23f" stroke-width="{18-i*3}" opacity="{op}" {A("gh-pulse",1.8,delay=i*.25)}/>'
    b += f'<ellipse cx="200" cy="190" rx="64" ry="58" fill="#fff" opacity=".12"/>'
    b += f'<g {A("gh-bob",1.8)}><g {A("gh-sway",3.6)}><path d="M120 316 L200 292 L280 316 L200 330Z" fill="#ff4d4d"/><path d="M200 292 L200 330 L120 316Z" fill="#c92f2f"/><path d="M170 328 L200 360 L230 328Z" fill="#e8ecff"/><path d="M186 290 Q200 262 214 290Z" fill="#7de4ff"/><rect x="194" y="330" width="12" height="22" rx="5" fill="#e8ecff"/></g></g>'
    return svg(b, d)

# ───────────── Tower Stack ─────────────
def tower():
    d = lg("a", [(0, "#ff9a62"), (.6, "#ff5d8f"), (1, "#7a3cff")])
    b = '<rect width="400" height="400" fill="url(#a)"/><circle cx="300" cy="90" r="50" fill="#fff3c4" opacity=".9"/>' + stars(31, 10, 0, 120)
    cols = ["#22b8ff", "#3ddc84", "#ffd23f", "#ff9f1c", "#ff4d6d", "#8b5cf6", "#22b8ff"]
    offs = [0, 14, -10, 8, -16, 6]
    y = 360
    for i in range(6):
        w = 190 - i * 8; x = 200 - w / 2 + offs[i]
        b += f'<rect x="{x}" y="{y}" width="{w}" height="32" rx="6" fill="{cols[i]}"/><rect x="{x}" y="{y}" width="{w}" height="10" rx="5" fill="#fff" opacity=".3"/>'
        y -= 34
    b += f'<g {A("gh-slide",2.4)}><rect x="112" y="{y}" width="150" height="32" rx="6" fill="#ff4d6d"/><rect x="112" y="{y}" width="150" height="10" rx="5" fill="#fff" opacity=".35"/></g>'
    b += '<rect y="388" width="400" height="12" fill="#2a1b5e"/>'
    return svg(b, d)

# ───────────── Highway Rush ─────────────
def highway():
    d = lg("a", [(0, "#ff7a5a"), (.45, "#ffc36a"), (1, "#ffe9b0")])
    b = '<rect width="400" height="400" fill="url(#a)"/><circle cx="200" cy="168" r="60" fill="#fff6d0" opacity=".9"/>'
    b += '<path d="M0 200 L50 168 L100 196 L160 150 L220 192 L290 160 L350 190 L400 170 V220 H0Z" fill="#7a5a8a" opacity=".75"/><rect y="204" width="400" height="196" fill="#4a8a4a"/>'
    b += '<path d="M200 204 L470 400 H-70Z" fill="#3a3f55"/><path d="M200 204 L-70 400 M200 204 L470 400" stroke="#fff" stroke-width="5"/>'
    for k in (-1, 0, 1): b += f'<path d="M200 204 L{200+k*118} 400" stroke="#ffd23f" stroke-width="5" stroke-dasharray="18 26" {A("gh-dash",.4,"linear")}/>'
    b += f'<g {A("gh-bob",1.2)}><rect x="236" y="246" width="34" height="26" rx="4" fill="#3d7aff"/><rect x="240" y="250" width="26" height="9" fill="#bfe3ff"/><circle cx="242" cy="272" r="5" fill="#222"/><circle cx="264" cy="272" r="5" fill="#222"/></g>'
    b += f'<g {A("gh-bob",1.5,delay=.4)}><rect x="140" y="232" width="48" height="38" rx="4" fill="#ffcc00"/><rect x="146" y="238" width="36" height="14" fill="#bfe3ff"/><circle cx="150" cy="272" r="6" fill="#222"/><circle cx="178" cy="272" r="6" fill="#222"/></g>'
    b += f'<g {A("gh-bob",.6)}><path d="M150 326 L168 292 H232 L250 326Z" fill="#e8302c"/><rect x="136" y="322" width="128" height="40" rx="12" fill="#e8302c"/><rect x="152" y="296" width="96" height="22" rx="6" fill="#1d2433"/><rect x="146" y="338" width="30" height="12" rx="4" fill="#ffb3a8"/><rect x="224" y="338" width="30" height="12" rx="4" fill="#ffb3a8"/><rect x="130" y="354" width="26" height="22" rx="6" fill="#16161c"/><rect x="244" y="354" width="26" height="22" rx="6" fill="#16161c"/></g>'
    return svg(b, d)

# ───────────── Chonk Launch ─────────────
def chonk():
    d = lg("a", [(0, "#6fb8ff"), (1, "#e6f6ff")]) + lg("o", [(0, "#ffb347"), (1, "#ff8a1f")])
    b = '<rect width="400" height="400" fill="url(#a)"/>' + cloud(90, 70, 1.3, d=11) + cloud(320, 120, 1, d=8, delay=2)
    b += '<path d="M0 300 Q90 240 200 285 T400 270 V400 H0Z" fill="#b6ecd0"/><rect y="320" width="400" height="80" fill="#52c98f"/><rect y="372" width="400" height="28" fill="#9a6a3c"/>'
    b += '<g stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"><path d="M40 150 H110"/><path d="M30 190 H100"/><path d="M60 230 H120"/></g>'
    b += f'<g {A("gh-bob",1.4)}><ellipse cx="300" cy="352" rx="50" ry="9" fill="#ff5a3c" stroke="#0d2147" stroke-width="5"/></g>'
    b += f'<g {A("gh-flip",2.4)}><g transform="translate(205 190)">'
    b += '<path d="M-52 10 Q-86 -4 -78 -34" fill="none" stroke="#0d2147" stroke-width="22" stroke-linecap="round"/><path d="M-52 10 Q-86 -4 -78 -34" fill="none" stroke="#ff9a2e" stroke-width="13" stroke-linecap="round"/>'
    b += '<path d="M-48 -34 L-40 -88 L-6 -56Z M48 -34 L40 -88 L6 -56Z" fill="#ff9a2e" stroke="#0d2147" stroke-width="6" stroke-linejoin="round"/><path d="M-38 -48 L-36 -74 L-18 -58Z M38 -48 L36 -74 L18 -58Z" fill="#ff8fb1"/>'
    b += '<ellipse cx="0" cy="0" rx="76" ry="68" fill="url(#o)" stroke="#0d2147" stroke-width="6"/><ellipse cx="4" cy="24" rx="46" ry="34" fill="#ffe2b8"/>'
    b += '<path d="M-26 -64 L-22 -42 M2 -68 L2 -44 M30 -64 L26 -42" stroke="#e07b12" stroke-width="9" stroke-linecap="round"/>'
    b += '<g stroke="#0d2147" stroke-width="5"><ellipse cx="-26" cy="-6" rx="17" ry="21" fill="#fff"/><ellipse cx="26" cy="-6" rx="17" ry="21" fill="#fff"/></g><circle cx="-26" cy="-4" r="6" fill="#0d2147"/><circle cx="26" cy="-4" r="6" fill="#0d2147"/>'
    b += '<path d="M-9 18 L9 18 L0 28Z" fill="#ff6fa5"/><ellipse cx="0" cy="48" rx="17" ry="20" fill="#b3233b" stroke="#0d2147" stroke-width="5"/>'
    b += '<path d="M-46 24 L-86 16 M-46 34 L-84 42 M46 24 L86 16 M46 34 L84 42" stroke="#0d2147" stroke-width="4" stroke-linecap="round"/></g></g>'
    b += f'<g {A("gh-twinkle",1.2)}><path d="M330 60 l7 16 17 2 -13 11 4 17 -15 -9 -15 9 4 -17 -13 -11 17 -2z" fill="#ffc23d" stroke="#0d2147" stroke-width="3"/></g>'
    return svg(b, d)

# ───────────── Pizza Panic ─────────────
def pizza():
    d = lg("a", [(0, "#ffd9c2"), (.6, "#ffc2cf"), (1, "#d9c5ff")])
    b = '<rect width="400" height="400" fill="url(#a)"/><circle cx="310" cy="110" r="46" fill="#fff2b8"/>' + cloud(90, 70, 1.2, d=10)
    b += '<path d="M0 250 h40 v-60 h50 v60 h30 v-90 h60 v90 h40 v-50 h50 v50 h50 v-80 h50 v80 h30 V400 H0Z" fill="#c8b3f0" opacity=".8"/>'
    b += '<rect y="300" width="400" height="100" fill="#4a4f72"/><rect y="296" width="400" height="10" fill="#f3e7d8"/>'
    b += f'<path d="M0 352 h60 M100 352 h60 M200 352 h60 M300 352 h60" stroke="#ffd84a" stroke-width="7" {A("gh-dash",.5,"linear")}/>'
    b += f'<g {A("gh-sway",1.1)}>'
    for i in range(7):
        b += f'<g transform="translate({126+ (i*i*0.6)} {236-i*22}) rotate({-2+i*1.4})"><rect x="-44" y="-20" width="88" height="22" rx="6" fill="{"#ff5a3c" if i%2==0 else "#ff7a4d"}" stroke="#0d2147" stroke-width="5"/><circle cx="0" cy="-9" r="5" fill="#fff2d6"/></g>'
    b += '</g>'
    b += f'<g {A("gh-bob",.7)}><circle cx="150" cy="334" r="26" fill="#2b2f4a" stroke="#0d2147" stroke-width="5"/><circle cx="150" cy="334" r="10" fill="#e9eaf3"/><circle cx="276" cy="334" r="26" fill="#2b2f4a" stroke="#0d2147" stroke-width="5"/><circle cx="276" cy="334" r="10" fill="#e9eaf3"/>'
    b += '<path d="M120 300 L132 266 H236 L252 300 L292 290 L300 300 L276 330 H156 Z" fill="#1f8bff" stroke="#0d2147" stroke-width="6" stroke-linejoin="round"/>'
    b += '<rect x="160" y="252" width="62" height="16" rx="8" fill="#fff" stroke="#0d2147" stroke-width="5"/><rect x="278" y="236" width="8" height="56" fill="#ffc23d"/>'
    b += '<rect x="186" y="170" width="46" height="70" rx="18" fill="#ff8fb1" stroke="#0d2147" stroke-width="5"/><circle cx="208" cy="150" r="26" fill="#ffd9b8" stroke="#0d2147" stroke-width="5"/><path d="M182 148 a26 26 0 0 1 52 0Z" fill="#ff5a3c" stroke="#0d2147" stroke-width="5"/>'
    b += '<ellipse cx="200" cy="154" rx="8" ry="10" fill="#fff" stroke="#0d2147" stroke-width="3"/><ellipse cx="220" cy="154" rx="8" ry="10" fill="#fff" stroke="#0d2147" stroke-width="3"/><circle cx="202" cy="156" r="3.5" fill="#0d2147"/><circle cx="222" cy="156" r="3.5" fill="#0d2147"/><ellipse cx="211" cy="174" rx="8" ry="9" fill="#b3233b" stroke="#0d2147" stroke-width="3"/>'
    b += '<path d="M178 130 q-12 14 0 22 q10 -8 0 -22z" fill="#9ed0ff" stroke="#0d2147" stroke-width="2.5"/></g>'
    return svg(b, d)

# ───────────── Toilet Paper Dash ─────────────
def tpd():
    d = lg("a", [(0, "#c9f2de"), (1, "#aee6c8")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    for i in range(6): b += f'<rect x="{i*70-10}" y="0" width="30" height="300" fill="#98dcbb" opacity=".6"/>'
    b += '<rect y="300" width="400" height="100" fill="#f6efe2"/><rect y="300" width="400" height="8" fill="#d8cdb8"/>'
    b += '<rect x="40" y="60" width="110" height="100" rx="10" fill="#bfe3ff" stroke="#0d2147" stroke-width="5"/><path d="M95 62v96M42 110h106" stroke="#fff" stroke-width="5"/><rect x="24" y="50" width="28" height="120" rx="10" fill="#ff8fb1"/><rect x="140" y="50" width="28" height="120" rx="10" fill="#ff8fb1"/>'
    b += f'<path d="M-20 330 C60 322 100 338 170 330 S250 326 300 330" fill="none" stroke="#0d2147" stroke-width="22" stroke-linecap="round"/><path d="M-20 330 C60 322 100 338 170 330 S250 326 300 330" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/>'
    b += f'<g {A("gh-spin",1.2,"linear")}><circle cx="300" cy="320" r="30" fill="#fff" stroke="#0d2147" stroke-width="5"/><circle cx="300" cy="320" r="19" fill="none" stroke="#c9d3ea" stroke-width="3"/><circle cx="300" cy="320" r="9" fill="#b88a58" stroke="#0d2147" stroke-width="3"/><path d="M300 290 v8" stroke="#c9d3ea" stroke-width="3"/></g>'
    b += f'<g {A("gh-bob",.5)}><g transform="translate(200 250)">'
    b += '<rect x="-52" y="-12" width="16" height="40" rx="8" fill="#d69a43" stroke="#0d2147" stroke-width="5"/><rect x="26" y="-12" width="16" height="40" rx="8" fill="#d69a43" stroke="#0d2147" stroke-width="5"/>'
    b += '<path d="M-60 -34 q-22 -36 -6 -60" fill="none" stroke="#0d2147" stroke-width="18" stroke-linecap="round"/><path d="M-60 -34 q-22 -36 -6 -60" fill="none" stroke="#f2b45a" stroke-width="10" stroke-linecap="round"/>'
    b += '<ellipse cx="0" cy="-20" rx="68" ry="42" fill="#f2b45a" stroke="#0d2147" stroke-width="6"/><ellipse cx="10" cy="-6" rx="40" ry="20" fill="#fff2d6"/>'
    b += '<rect x="-30" y="-8" width="16" height="38" rx="8" fill="#f2b45a" stroke="#0d2147" stroke-width="5"/><rect x="44" y="-8" width="16" height="38" rx="8" fill="#f2b45a" stroke="#0d2147" stroke-width="5"/>'
    b += '<circle cx="56" cy="-62" r="40" fill="#f2b45a" stroke="#0d2147" stroke-width="6"/><ellipse cx="36" cy="-70" rx="16" ry="34" transform="rotate(20 36 -70)" fill="#b9722e" stroke="#0d2147" stroke-width="5"/>'
    b += '<ellipse cx="82" cy="-50" rx="22" ry="17" fill="#fff2d6" stroke="#0d2147" stroke-width="5"/><ellipse cx="98" cy="-58" rx="9" ry="7" fill="#0d2147"/><circle cx="64" cy="-72" r="11" fill="#fff" stroke="#0d2147" stroke-width="4"/><circle cx="67" cy="-72" r="5" fill="#0d2147"/><path d="M82 -34 q4 20 12 8 q4 -10 -12 -8z" fill="#ff6fa5" stroke="#0d2147" stroke-width="3"/></g></g>'
    b += f'<g {A("gh-twinkle",1.4)}><path d="M340 70 l6 14 15 2 -11 10 3 15 -13 -8 -13 8 3 -15 -11 -10 15 -2z" fill="#ffc23d" stroke="#0d2147" stroke-width="3"/></g>'
    return svg(b, d)

# ───────────── Rubber Chicken Rescue ─────────────
def rchicken():
    d = lg("a", [(0, "#7cc0ff"), (1, "#e9f7ff")]) + lg("p", [(0, "#ff6fa5"), (1, "#ff3d81")])
    b = '<rect width="400" height="400" fill="url(#a)"/>' + cloud(90, 70, 1.3, d=11) + cloud(310, 130, 1, d=8, delay=1)
    b += '<path d="M0 320 Q100 270 200 310 T400 300 V400 H0Z" fill="#b6ecd0"/><rect y="350" width="400" height="50" fill="#52c98f"/>'
    b += f'<g {A("gh-bob",1.2)}><path d="M60 250 L320 300" stroke="#0d2147" stroke-width="30" stroke-linecap="round"/><path d="M60 250 L320 300" stroke="url(#p)" stroke-width="20" stroke-linecap="round"/><path d="M80 254 L300 296" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/></g>'
    b += '<path d="M300 90 l9 20 22 3 -16 15 4 22 -19 -11 -19 11 4 -22 -16 -15 22 -3z" fill="#ffc23d" stroke="#0d2147" stroke-width="5" stroke-linejoin="round"/>'
    b += f'<g {A("gh-arc",1.6)}><g transform="translate(190 170)"><path d="M-24 40 l-6 30 M24 40 l6 30" stroke="#ff9a2e" stroke-width="10" stroke-linecap="round"/><ellipse cx="0" cy="0" rx="62" ry="54" fill="#ffe066" stroke="#0d2147" stroke-width="7"/><ellipse cx="-30" cy="10" rx="26" ry="20" fill="#ffd23a" stroke="#0d2147" stroke-width="5"/>'
    b += '<circle cx="-10" cy="-52" r="15" fill="#ff5a3c" stroke="#0d2147" stroke-width="5"/><circle cx="14" cy="-56" r="15" fill="#ff5a3c" stroke="#0d2147" stroke-width="5"/><circle cx="34" cy="-46" r="12" fill="#ff5a3c" stroke="#0d2147" stroke-width="5"/>'
    b += '<circle cx="22" cy="-14" r="20" fill="#fff" stroke="#0d2147" stroke-width="5"/><circle cx="-6" cy="-14" r="20" fill="#fff" stroke="#0d2147" stroke-width="5"/><circle cx="28" cy="-12" r="8" fill="#0d2147"/><circle cx="0" cy="-12" r="8" fill="#0d2147"/><path d="M36 0 L86 14 L36 30Z" fill="#ff9a2e" stroke="#0d2147" stroke-width="6" stroke-linejoin="round"/><path d="M38 32 q14 28 -4 24" fill="#ff5a3c" stroke="#0d2147" stroke-width="4"/></g></g>'
    b += f'<g {A("gh-twinkle",1.3)}><path d="M60 100 l6 14 15 2 -11 10 3 15 -13 -8 -13 8 3 -15 -11 -10 15 -2z" fill="#fff" stroke="#0d2147" stroke-width="3"/></g>'
    return svg(b, d)

# ───────────── Cosmic Cow Heist ─────────────
def cowheist():
    d = lg("a", [(0, "#1a0b3b"), (.6, "#4a1d8c"), (1, "#c2478c")]) + lg("bm", [(0, "rgba(214,255,92,.8)"), (1, "rgba(214,255,92,.25)")])
    b = '<rect width="400" height="400" fill="url(#a)"/>' + stars(7, 26, 0, 220)
    b += '<circle cx="320" cy="84" r="52" fill="rgba(255,244,190,.2)"/><circle cx="320" cy="84" r="38" fill="#fff4be" stroke="#1a0b3b" stroke-width="5"/><circle cx="308" cy="76" r="8" fill="#f0dc8c"/><circle cx="332" cy="98" r="6" fill="#f0dc8c"/>'
    b += '<path d="M0 320 Q80 270 170 305 T400 290 V400 H0Z" fill="#3a1572"/><rect y="336" width="400" height="64" fill="#2a8a5a"/><rect y="336" width="400" height="9" fill="#3fc07c"/><path d="M0 336 H400" stroke="#1a0b3b" stroke-width="4"/>'
    b += '<rect x="22" y="268" width="84" height="68" rx="4" fill="#b3233b" stroke="#1a0b3b" stroke-width="5"/><path d="M14 270 L64 232 L114 270Z" fill="#7a1636" stroke="#1a0b3b" stroke-width="5" stroke-linejoin="round"/><rect x="48" y="296" width="32" height="40" fill="#fff2e0" stroke="#1a0b3b" stroke-width="4"/>'
    b += f'<g {A("gh-pulse",1.3)}><path d="M178 178 L222 178 L292 338 L108 338Z" fill="url(#bm)" stroke="#f0ffaa" stroke-width="3" opacity=".9"/></g>'
    b += f'<g {A("gh-bob",1.6)}><g transform="translate(200 244) rotate(-8)">'
    b += '<rect x="-22" y="14" width="10" height="22" rx="4" fill="#e8e4f2" stroke="#1a0b3b" stroke-width="4"/><rect x="10" y="14" width="10" height="22" rx="4" fill="#e8e4f2" stroke="#1a0b3b" stroke-width="4"/>'
    b += '<rect x="-46" y="-30" width="92" height="56" rx="24" fill="#fff" stroke="#1a0b3b" stroke-width="5"/><ellipse cx="-14" cy="-12" rx="13" ry="10" fill="#2b2342"/><ellipse cx="18" cy="-4" rx="11" ry="9" fill="#2b2342"/>'
    b += '<rect x="34" y="-50" width="46" height="42" rx="18" fill="#fff" stroke="#1a0b3b" stroke-width="5"/><rect x="52" y="-26" width="28" height="22" rx="11" fill="#ffb3c6" stroke="#1a0b3b" stroke-width="4"/><circle cx="60" cy="-40" r="9" fill="#fff" stroke="#1a0b3b" stroke-width="4"/><circle cx="62" cy="-39" r="5" fill="#1a0b3b"/><path d="M42 -50 L38 -64 L50 -52 M72 -50 L76 -64 L64 -52" fill="#ffe9c0" stroke="#1a0b3b" stroke-width="3.5" stroke-linejoin="round"/></g></g>'
    b += f'<g {A("gh-sway",3)}><g transform="translate(200 130)"><path d="M-30 0 a30 32 0 0 1 60 0Z" fill="#9be8ff" stroke="#1a0b3b" stroke-width="5"/><ellipse cx="0" cy="-6" rx="13" ry="14" fill="#8fe35a" stroke="#1a0b3b" stroke-width="4"/><ellipse cx="-5" cy="-8" rx="4" ry="6" fill="#fff"/><ellipse cx="6" cy="-8" rx="4" ry="6" fill="#fff"/><circle cx="-4" cy="-7" r="2" fill="#1a0b3b"/><circle cx="7" cy="-7" r="2" fill="#1a0b3b"/>'
    b += '<ellipse cx="0" cy="8" rx="68" ry="22" fill="#cfc9ec" stroke="#1a0b3b" stroke-width="6"/>'
    for i in range(-2, 3): b += f'<circle cx="{i*26}" cy="10" r="5.5" fill="{"#ffd23f" if i%2 else "#ff4d6d"}" stroke="#1a0b3b" stroke-width="3"/>'
    b += '</g></g>'
    b += '<g transform="translate(330 330)"><rect x="-12" y="-34" width="24" height="34" rx="8" fill="#2f6bd6" stroke="#1a0b3b" stroke-width="4"/><circle cx="0" cy="-46" r="11" fill="#ffd1a6" stroke="#1a0b3b" stroke-width="4"/><ellipse cx="0" cy="-55" rx="20" ry="5" fill="#f2cf6b" stroke="#1a0b3b" stroke-width="3"/><path d="M-4 -40 h8" stroke="#1a0b3b" stroke-width="3"/><path d="M16 -70 V-4 M8 -70 v10 h16 v-10" stroke="#1a0b3b" stroke-width="4" fill="none"/></g>'
    b += f'<g {A("gh-twinkle",1.3)}><path d="M60 120 l6 14 15 2 -11 10 3 15 -13 -8 -13 8 3 -15 -11 -10 15 -2z" fill="#d6ff5c" stroke="#1a0b3b" stroke-width="3"/></g>'
    return svg(b, d)

# ───────────── Crypt Horde ─────────────
def crypt():
    d = lg("a", [(0, "#06100a"), (1, "#16301c")]) + '<radialGradient id="g"><stop offset="0" stop-color="#7cff6b" stop-opacity=".55"/><stop offset="1" stop-color="#7cff6b" stop-opacity="0"/></radialGradient><radialGradient id="f"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>'
    b = '<rect width="400" height="400" fill="url(#a)"/><path d="M0 150 H400 V400 H0Z" fill="#1c2a24"/>'
    for i in range(0, 400, 80): b += f'<rect x="{i}" y="40" width="74" height="110" fill="#26362e" stroke="#0a120e" stroke-width="4"/><path d="M{i+8} 150 V90 a29 29 0 0 1 58 0 V150" fill="#0c1511"/>'
    for x in (60, 340): b += f'<rect x="{x-4}" y="70" width="8" height="40" fill="#5a4630"/><g {A("gh-twinkle",.9)}><circle cx="{x}" cy="62" r="34" fill="url(#f)"/></g><path d="M{x} 40 q12 18 0 32 q-12 -14 0 -32z" fill="#ffc84a"/>'
    b += '<ellipse cx="200" cy="300" rx="150" ry="60" fill="url(#g)"/>'
    b += f'<g {A("gh-pulse",1.6)}><ellipse cx="200" cy="305" rx="110" ry="30" fill="none" stroke="#7cff6b" stroke-width="5" opacity=".7"/></g>'
    def skel(x, y, s=1, dl=0):
        return f'<g {A("gh-bob",.7+dl*.1,delay=dl*.2)}><g transform="translate({x} {y}) scale({s})"><rect x="-12" y="-8" width="9" height="34" rx="4" fill="#e9e1c8" stroke="#0a120e" stroke-width="4"/><rect x="4" y="-8" width="9" height="34" rx="4" fill="#e9e1c8" stroke="#0a120e" stroke-width="4"/><rect x="-18" y="-44" width="36" height="42" rx="12" fill="#e9e1c8" stroke="#0a120e" stroke-width="4"/><path d="M-10 -30 h20 M-10 -20 h20" stroke="#8a8168" stroke-width="3"/><circle cx="0" cy="-62" r="20" fill="#f3ecd6" stroke="#0a120e" stroke-width="4"/><circle cx="-7" cy="-64" r="5" fill="#7cff6b"/><circle cx="8" cy="-64" r="5" fill="#7cff6b"/><path d="M-8 -50 h16" stroke="#0a120e" stroke-width="3"/><path d="M-24 -40 l-16 -20" stroke="#0a120e" stroke-width="5" stroke-linecap="round"/></g></g>'
    for x, y, s, dl in ((60, 330, .9, 0), (120, 368, 1.1, 2), (300, 340, .95, 1), (345, 372, 1.15, 3), (35, 380, 1.0, 4), (250, 385, 1.2, 5)): b += skel(x, y, s, dl)
    b += f'<g {A("gh-bob",1.2)}><g transform="translate(200 300)"><rect x="-26" y="-4" width="18" height="40" rx="8" fill="#3a4654" stroke="#0a120e" stroke-width="5"/><rect x="8" y="-4" width="18" height="40" rx="8" fill="#3a4654" stroke="#0a120e" stroke-width="5"/>'
    b += '<path d="M-44 -90 q-10 70 6 96 h76 q16 -26 6 -96z" fill="#b8c4d2" stroke="#0a120e" stroke-width="6"/><path d="M-30 -80 q-30 40 -20 90 h20z" fill="#c83a4a" stroke="#0a120e" stroke-width="5"/>'
    b += '<path d="M-34 -122 a34 34 0 0 1 68 0 v26 h-68z" fill="#cdd6e0" stroke="#0a120e" stroke-width="6"/><rect x="-22" y="-112" width="44" height="14" rx="4" fill="#0a1218"/><path d="M0 -156 v-14" stroke="#c83a4a" stroke-width="10" stroke-linecap="round"/>'
    b += f'<g {A("gh-sway",.6)}><g transform="rotate(30 50 -60)"><rect x="46" y="-150" width="10" height="100" rx="3" fill="#eef3f8" stroke="#0a120e" stroke-width="5"/><rect x="36" y="-56" width="30" height="9" rx="3" fill="#d9a441" stroke="#0a120e" stroke-width="4"/></g></g></g></g>'
    b += f'<g {A("gh-spin",2.2,"linear")}><g transform="translate(200 290)"><path d="M130 0 l-18 -6 18 -6 z M-130 0 l18 -6 -18 -6z M0 60 l-6 -18 12 0z" fill="#eaf3ff" stroke="#0a120e" stroke-width="3"/></g></g>'
    return svg(b, d)

# ───────────── Bonegate Defense ─────────────
def bonegate():
    d = lg("a", [(0, "#0a0f1c"), (1, "#26324a")]) + '<radialGradient id="f"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>'
    b = '<rect width="400" height="400" fill="url(#a)"/><path d="M0 250 H400 V400 H0Z" fill="#303b50"/><path d="M150 250 L250 250 L330 400 L70 400Z" fill="#6b5a46"/>'
    b += '<path d="M0 250 H400" stroke="#0a0f1c" stroke-width="6"/>'
    for x in (30, 370): b += f'<g {A("gh-twinkle",.8)}><circle cx="{x}" cy="205" r="30" fill="url(#f)"/></g><rect x="{x-5}" y="205" width="10" height="45" fill="#4a3a28"/>'
    b += '<rect x="110" y="70" width="180" height="180" fill="#3b475e" stroke="#0a0f1c" stroke-width="6"/><path d="M140 250 V150 a60 60 0 0 1 120 0 V250" fill="#0a0f1c"/><path d="M160 250 V152 M185 250 V120 M215 250 V120 M240 250 V152" stroke="#8a93a6" stroke-width="7"/>'
    b += '<path d="M90 70 h40 v-26 h-14 v14 h-12 v-14 h-14z M270 70 h40 v-26 h-14 v14 h-12 v-14 h-14z" fill="#3b475e" stroke="#0a0f1c" stroke-width="5"/>'
    def sk(x, y, s=1, dl=0): return f'<g {A("gh-bob",.55+dl*.07,delay=dl*.15)}><g transform="translate({x} {y}) scale({s})"><rect x="-14" y="-6" width="28" height="30" rx="9" fill="#e9e1c8" stroke="#0a0f1c" stroke-width="4"/><circle cx="0" cy="-24" r="17" fill="#f3ecd6" stroke="#0a0f1c" stroke-width="4"/><circle cx="-6" cy="-26" r="4" fill="#7cff6b"/><circle cx="7" cy="-26" r="4" fill="#7cff6b"/></g></g>'
    b += f'<g {A("gh-drift",2.4)}>' + sk(200, 330, 1.0, 0) + sk(240, 365, 1.1, 2) + sk(160, 300, .8, 1) + '</g>'
    def tw(x, y, col, hat): return f'<g {A("gh-bob",1.1)}><rect x="{x-24}" y="{y+30}" width="48" height="16" rx="6" fill="#6b7480" stroke="#0a0f1c" stroke-width="4"/><path d="M{x-20} {y+32} q-4 -50 20 -56 q24 6 20 56z" fill="{col}" stroke="#0a0f1c" stroke-width="5"/>{hat.format(x=x,y=y)}</g>'
    b += tw(70, 280, "#7a5cff", '<path d="M{x} {y}-80 l-26 30 h52z" fill="#5a3fc0" stroke="#0a0f1c" stroke-width="4"/>')
    b += tw(330, 300, "#4a8a5a", '<path d="M{x}-22 {y}-50 q22 -20 44 0 v14 h-44z" fill="#2f6a3e" stroke="#0a0f1c" stroke-width="4"/>')
    b += f'<g {A("gh-pulse",1.5)}><circle cx="70" cy="300" r="70" fill="none" stroke="#b48cff" stroke-width="4" stroke-dasharray="10 8" opacity=".7"/></g>'
    b += f'<g {A("gh-fall",1.1,"linear")}><path d="M330 120 v-24" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g><g {A("gh-fall",1.1,"linear",delay=.5)}><path d="M290 130 v-24" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>'
    b += f'<g {A("gh-twinkle",.7)}><circle cx="70" cy="215" r="8" fill="#e6d2ff"/></g>'
    return svg(b, d)

# ───────────── Scrap Derby ─────────────
def derby():
    d = lg("a", [(0, "#3a1e2c"), (1, "#7a3a24")]) + '<radialGradient id="f"><stop offset="0" stop-color="#fff3b0"/><stop offset=".4" stop-color="#ff9a2a"/><stop offset="1" stop-color="#ff4a00" stop-opacity="0"/></radialGradient>'
    b = '<rect width="400" height="400" fill="url(#a)"/><rect y="230" width="400" height="170" fill="#3b3a40"/>'
    for i in range(0, 400, 50): b += f'<circle cx="{i+20}" cy="226" r="26" fill="#1a1a1e" stroke="#0a0a0c" stroke-width="4"/><circle cx="{i+20}" cy="226" r="11" fill="#3b3a40"/>'
    b += '<path d="M0 300 H400" stroke="#ffb21e" stroke-width="8" stroke-dasharray="40 30"/>'
    def car(x, y, col, s=1, rot=0): return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})"><rect x="-70" y="-30" width="140" height="60" rx="14" fill="{col}" stroke="#14080a" stroke-width="6"/><rect x="-18" y="-24" width="52" height="48" rx="8" fill="#1c2430" stroke="#14080a" stroke-width="4"/><rect x="-58" y="-34" width="22" height="10" rx="4" fill="#14080a"/><rect x="-58" y="24" width="22" height="10" rx="4" fill="#14080a"/><rect x="36" y="-34" width="22" height="10" rx="4" fill="#14080a"/><rect x="36" y="24" width="22" height="10" rx="4" fill="#14080a"/></g>'
    b += f'<g {A("gh-slide",1.3)}>' + car(120, 320, "#e8a23a", 1, 8) + '</g>'
    b += f'<g {A("gh-slide",1.3,delay=.65)}>' + car(300, 290, "#3b7bd1", 1.05, -10) + '</g>'
    b += f'<g {A("gh-pulse",.6)}><circle cx="205" cy="305" r="70" fill="url(#f)"/></g>'
    b += f'<g {A("gh-spin",3,"linear")}><path d="M205 270 l10 24 24 4 -20 14 6 26 -20 -14 -20 14 6 -26 -20 -14 24 -4z" fill="#ffe36a" stroke="#c4400a" stroke-width="4" opacity=".9"/></g>'
    b += f'<g {A("gh-bob",.5)}><rect x="40" y="150" width="46" height="60" rx="6" fill="#d9362f" stroke="#14080a" stroke-width="5"/><rect x="52" y="140" width="22" height="12" fill="#8a8a8a" stroke="#14080a" stroke-width="3"/></g>'
    b += f'<g {A("gh-twinkle",.4)}><circle cx="330" cy="150" r="10" fill="#fff3b0"/><circle cx="85" cy="110" r="7" fill="#ffb21e"/></g>'
    return svg(b, d)

# ───────────── Courier Rush ─────────────
def courier():
    d = lg("a", [(0, "#4a8fd8"), (1, "#bfe3ff")]) + lg("g", [(0, "#ffe27a"), (1, "#ffe27a00")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    for i, (x, w, h, c) in enumerate(((0, 90, 190, "#d9604a"), (80, 80, 140, "#f0c04a"), (150, 100, 220, "#6a7ad8"), (240, 80, 160, "#5ab88a"), (310, 100, 200, "#e0886a"))):
        b += f'<rect x="{x}" y="{250-h}" width="{w}" height="{h}" fill="{c}" stroke="#14202e" stroke-width="5"/>'
        for r in range(int(h/40)):
            for q in range(int(w/30)): b += f'<rect x="{x+10+q*28}" y="{250-h+12+r*40}" width="16" height="22" rx="3" fill="#cfe8ff" stroke="#14202e" stroke-width="2"/>'
    b += '<rect y="250" width="400" height="150" fill="#3c4250"/><path d="M0 250 H400" stroke="#14202e" stroke-width="6"/>'
    b += f'<g {A("gh-dash",.5,"linear")}><path d="M0 330 H400" stroke="#fff" stroke-width="8" stroke-dasharray="36 28"/></g>'
    b += f'<g {A("gh-pulse",1.2)}><rect x="300" y="40" width="40" height="210" fill="url(#g)" opacity=".8"/></g>'
    b += f'<g {A("gh-bob",1.0)}><rect x="296" y="196" width="48" height="44" rx="4" fill="#d9a441" stroke="#14202e" stroke-width="5"/><path d="M296 214 H344 M320 196 V240" stroke="#14202e" stroke-width="4"/></g>'
    b += f'<g {A("gh-slide",1.6)}><g transform="translate(150 330)"><rect x="-70" y="-30" width="140" height="56" rx="14" fill="#3dd1ff" stroke="#14202e" stroke-width="6"/><rect x="-14" y="-24" width="50" height="40" rx="8" fill="#1c2c40" stroke="#14202e" stroke-width="4"/><circle cx="-40" cy="26" r="14" fill="#14202e"/><circle cx="42" cy="26" r="14" fill="#14202e"/></g></g>'
    b += f'<g {A("gh-spin",4,"linear")}><path d="M80 90 l8 18 18 2 -14 12 4 18 -16 -10 -16 10 4 -18 -14 -12 18 -2z" fill="#ffe36a" stroke="#14202e" stroke-width="4"/></g>'
    return svg(b, d)

def blade():
    d = lg("a", [(0, "#1a1226"), (1, "#3a2030")]) + lg("g", [(0, "#ffb070"), (1, "#ffb07000")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    for x in (40, 330):
        b += f'<rect x="{x}" y="120" width="30" height="230" fill="#2a2440" stroke="#0e0a18" stroke-width="5"/>'
        b += f'<g {A("gh-pulse",.9)}><ellipse cx="{x+15}" cy="100" rx="22" ry="34" fill="#ff8a3d"/><ellipse cx="{x+15}" cy="104" rx="10" ry="18" fill="#ffe27a"/></g>'
    b += '<path d="M0 300 L400 300 L400 400 L0 400z" fill="#3a3550" stroke="#0e0a18" stroke-width="6"/>'
    b += '<path d="M0 340 H400 M100 300 L60 400 M220 300 L230 400 M320 300 L370 400" stroke="#0e0a18" stroke-width="4" opacity=".5"/>'
    b += f'<g {A("gh-bob",1.1)}><g transform="translate(290 250)"><circle cx="0" cy="-60" r="26" fill="#efe6d2" stroke="#0e0a18" stroke-width="5"/><rect x="-14" y="-66" width="10" height="12" rx="3" fill="#0e0a18"/><rect x="6" y="-66" width="10" height="12" rx="3" fill="#0e0a18"/><rect x="-22" y="-34" width="44" height="60" rx="10" fill="#cdbf9c" stroke="#0e0a18" stroke-width="5"/></g></g>'
    b += f'<g transform="translate(120 290)"><rect x="-26" y="-70" width="52" height="84" rx="14" fill="#ff6b3d" stroke="#0e0a18" stroke-width="6"/><circle cx="0" cy="-96" r="24" fill="#f2c9a0" stroke="#0e0a18" stroke-width="6"/><path d="M-24 -102 Q0 -134 24 -102 L24 -92 Q0 -112 -24 -92z" fill="#2a3cff" stroke="#0e0a18" stroke-width="5"/></g>'
    b += f'<g transform="translate(150 215)"><g {A("gh-sway",.7)}><g transform="rotate(25)"><rect x="-6" y="-120" width="12" height="110" rx="3" fill="#e8f2ff" stroke="#0e0a18" stroke-width="5"/><rect x="-24" y="-12" width="48" height="12" rx="3" fill="#d9a441" stroke="#0e0a18" stroke-width="5"/><rect x="-5" y="0" width="10" height="26" fill="#6a3a22" stroke="#0e0a18" stroke-width="4"/></g></g></g>'
    b += f'<g {A("gh-twinkle",1.2)}><path d="M210 170 l6 14 14 6 -14 6 -6 14 -6 -14 -14 -6 14 -6z" fill="#ffe27a"/></g>'
    return svg(b, d)

def herd():
    d = lg("a", [(0, "#8fd3ff"), (1, "#e6f6ff")])
    b = '<rect width="400" height="400" fill="url(#a)"/><circle cx="320" cy="70" r="34" fill="#ffe27a"/>'
    b += '<path d="M0 250 Q120 215 220 245 T400 235 V400 H0z" fill="#79c455" stroke="#2b5a1c" stroke-width="5"/><path d="M0 310 Q200 280 400 315 V400 H0z" fill="#5fae3f"/>'
    b += '<g transform="translate(60 120)"><rect x="0" y="40" width="130" height="100" fill="#d6452f" stroke="#3b200c" stroke-width="6"/><path d="M-12 44 L65 -10 L142 44z" fill="#b83420" stroke="#3b200c" stroke-width="6"/><rect x="42" y="76" width="46" height="64" fill="#5a3418" stroke="#3b200c" stroke-width="5"/><path d="M42 76 L88 140 M88 76 L42 140" stroke="#fff3d6" stroke-width="5"/></g>'
    b += f'<g {A("gh-bob",1.0)}><g transform="translate(250 255)"><ellipse cx="0" cy="62" rx="52" ry="9" fill="#0003"/><rect x="-34" y="-10" width="70" height="56" rx="28" fill="#fff" stroke="#3b200c" stroke-width="6"/><rect x="16" y="-62" width="22" height="64" rx="10" fill="#fff" stroke="#3b200c" stroke-width="6"/><ellipse cx="30" cy="-68" rx="18" ry="14" fill="#fff" stroke="#3b200c" stroke-width="6"/><circle cx="36" cy="-72" r="3.5" fill="#3b200c"/><rect x="-24" y="42" width="9" height="26" fill="#fff" stroke="#3b200c" stroke-width="4"/><rect x="22" y="42" width="9" height="26" fill="#fff" stroke="#3b200c" stroke-width="4"/></g></g>'
    b += f'<g {A("gh-sway",.6)}><g transform="translate(130 300)"><ellipse cx="0" cy="40" rx="42" ry="8" fill="#0003"/><rect x="-36" y="-12" width="66" height="42" rx="20" fill="#d9964a" stroke="#3b200c" stroke-width="6"/><circle cx="38" cy="-14" r="22" fill="#d9964a" stroke="#3b200c" stroke-width="6"/><path d="M28 -34 l8 -16 8 18z" fill="#d9964a" stroke="#3b200c" stroke-width="5"/><circle cx="46" cy="-18" r="3.5" fill="#3b200c"/><path d="M-36 0 q-22 -14 -14 -34" fill="none" stroke="#d9964a" stroke-width="10" stroke-linecap="round"/></g></g>'
    b += f'<g {A("gh-twinkle",1.1)}><path d="M60 60 l5 11 11 5 -11 5 -5 11 -5 -11 -11 -5 11 -5z" fill="#fff"/></g>'
    return svg(b, d)

def tide():
    d = lg("a", [(0, "#8fd0ee"), (1, "#e8f7ff")]) + lg("w", [(0, "#2aa7c9"), (1, "#14688f")])
    b = '<rect width="400" height="400" fill="url(#a)"/><circle cx="70" cy="70" r="30" fill="#ffe27a"/>'
    b += '<rect y="230" width="400" height="170" fill="url(#w)"/>'
    b += f'<g {A("gh-drift",5)}><path d="M0 260 q25 -14 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" fill="none" stroke="#fff" stroke-width="5" opacity=".6"/></g>'
    b += f'<g {A("gh-bob",1.3)}><g transform="translate(150 250)"><path d="M-80 0 L80 0 L58 40 L-62 40z" fill="#8a4b24" stroke="#1a1208" stroke-width="6"/><rect x="-4" y="-130" width="8" height="132" fill="#5a3418" stroke="#1a1208" stroke-width="4"/><path d="M-2 -125 Q70 -90 58 -20 L-2 -20z" fill="#f6efe0" stroke="#1a1208" stroke-width="5"/><path d="M-4 -110 Q-50 -80 -48 -22 L-4 -22z" fill="#fff" stroke="#1a1208" stroke-width="5"/><circle cx="-40" cy="14" r="6" fill="#1a1208"/><circle cx="0" cy="14" r="6" fill="#1a1208"/><circle cx="40" cy="14" r="6" fill="#1a1208"/></g></g>'
    b += f'<g {A("gh-bob",1.7,"ease-in-out",None,.4)}><g transform="translate(300 290) scale(.7)"><path d="M-80 0 L80 0 L58 40 L-62 40z" fill="#2b2b3a" stroke="#1a1208" stroke-width="6"/><rect x="-4" y="-130" width="8" height="132" fill="#2a1a10" stroke="#1a1208" stroke-width="4"/><path d="M-2 -125 Q70 -90 58 -20 L-2 -20z" fill="#3a3a4a" stroke="#1a1208" stroke-width="5"/><circle cx="26" cy="-72" r="11" fill="#fff"/><circle cx="23" cy="-74" r="2.5" fill="#1a1208"/><circle cx="30" cy="-74" r="2.5" fill="#1a1208"/></g></g>'
    b += f'<g {A("gh-pulse",.5)}><circle cx="236" cy="258" r="12" fill="#ffb040" opacity=".9"/><circle cx="236" cy="258" r="6" fill="#fff6c0"/></g>'
    return svg(b, d)

def starhop():
    d = lg("a", [(0, "#4fb9ff"), (1, "#d4f3ff")]) + lg("g", [(0, "#7fe08a"), (1, "#3fae5a")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    b += f'<g {A("gh-drift",7)}><ellipse cx="90" cy="80" rx="55" ry="20" fill="#fff"/><ellipse cx="320" cy="130" rx="45" ry="16" fill="#fff"/></g>'
    for x,y,w in [(20,300,120),(170,250,100),(290,200,100)]:
        b += f'<g><path d="M{x} {y} h{w} v60 q-{w//2} 20 -{w} 0z" fill="#c9783c" stroke="#2a1a5e" stroke-width="6"/><rect x="{x}" y="{y-14}" width="{w}" height="26" rx="12" fill="url(#g)" stroke="#2a1a5e" stroke-width="6"/></g>'
    b += f'<g {A("gh-spin",3)}><path d="M330 120 l9 20 22 3 -16 15 4 22 -19 -11 -19 11 4 -22 -16 -15 22 -3z" fill="#ff5fa2" stroke="#2a1a5e" stroke-width="5" stroke-linejoin="round" transform="translate(-30 -40)"/></g>'
    b += f'<g {A("gh-bob",.8)}><g transform="translate(205 210)"><ellipse cx="0" cy="0" rx="30" ry="34" fill="#9a7cff" stroke="#2a1a5e" stroke-width="6"/><circle cx="-10" cy="-6" r="5" fill="#2a1a5e"/><circle cx="10" cy="-6" r="5" fill="#2a1a5e"/><path d="M-8 8q8 8 16 0" fill="none" stroke="#2a1a5e" stroke-width="4" stroke-linecap="round"/></g></g>'
    return svg(b, d)

def cricket():
    d = lg("a", [(0, "#ff8a5a"), (1, "#ffe2a8")]) + lg("g", [(0, "#2f9a4c"), (1, "#1c6a3a")])
    b = '<rect width="400" height="400" fill="url(#a)"/><circle cx="300" cy="110" r="34" fill="#fff2b0"/>'
    b += '<path d="M0 150 H400 V210 H0z" fill="#0b1f4b"/>' + ''.join(f'<rect x="{i*16}" y="{156+(i%3)*14}" width="10" height="12" fill="{c}"/>' for i,c in [(i,["#ff7a1a","#f6f0dc","#c6f23a","#e8374a"][i%4]) for i in range(25)])
    b += '<rect y="205" width="400" height="195" fill="url(#g)"/><path d="M150 400 L185 215 H215 L250 400z" fill="#d8bf8c"/>'
    b += '<rect x="0" y="198" width="400" height="10" fill="#fff"/>'
    b += f'<g {A("gh-bob",1)}><g transform="translate(200 330)"><rect x="-22" y="-60" width="44" height="52" rx="6" fill="#ff7a1a" stroke="#0b1f4b" stroke-width="6"/><rect x="-18" y="-110" width="36" height="36" rx="6" fill="#f2b890" stroke="#0b1f4b" stroke-width="6"/><rect x="-22" y="-8" width="16" height="30" fill="#1f8a4c" stroke="#0b1f4b" stroke-width="5"/><rect x="6" y="-8" width="16" height="30" fill="#1f8a4c" stroke="#0b1f4b" stroke-width="5"/></g></g>'
    b += f'<g {A("gh-spin",.6)}><g transform="translate(300 300) rotate(-35)"><rect x="-8" y="-58" width="16" height="70" rx="4" fill="#e6c58a" stroke="#0b1f4b" stroke-width="5"/><rect x="-4" y="-80" width="8" height="26" fill="#1a1a1a"/></g></g>'
    b += f'<g {A("gh-bob",.7,"ease-in-out",None,.2)}><circle cx="110" cy="250" r="14" fill="#e8374a" stroke="#fff" stroke-width="4"/></g>'
    return svg(b, d)

def circuit():
    d = lg("a", [(0, "#4fb0ff"), (1, "#d6f0ff")]) + lg("r", [(0, "#4a4c58"), (1, "#2a2c36")])
    b = '<rect width="400" height="400" fill="url(#a)"/><rect y="170" width="400" height="230" fill="#4aa65a"/>'
    b += '<path d="M120 400 L185 170 H215 L300 400z" fill="url(#r)"/><path d="M200 190 V400" stroke="#fff" stroke-width="5" stroke-dasharray="26 20"/>'
    b += f'<g {A("gh-drift",1.2)}><path d="M0 330 H400" stroke="#fff" stroke-width="3" opacity=".25"/></g>'
    b += '<path d="M118 400 L184 170" stroke="#ff2e3b" stroke-width="9"/><path d="M302 400 L216 170" stroke="#f4f4f0" stroke-width="9"/>'
    b += f'<g {A("gh-bob",.35)}><g transform="translate(205 300)"><rect x="-38" y="-18" width="76" height="62" rx="12" fill="#ff7a1a" stroke="#12131a" stroke-width="6"/><rect x="-24" y="-40" width="48" height="30" rx="8" fill="#ffd400" stroke="#12131a" stroke-width="6"/><rect x="-46" y="26" width="18" height="30" rx="5" fill="#12131a"/><rect x="28" y="26" width="18" height="30" rx="5" fill="#12131a"/></g></g>'
    b += f'<g {A("gh-pulse",.5)}><path d="M170 120 L200 80 L230 120" fill="none" stroke="#19e0c4" stroke-width="12" stroke-linejoin="round"/></g>'
    b += f'<g {A("gh-drift",3)}><ellipse cx="80" cy="70" rx="50" ry="18" fill="#fff"/></g>'
    return svg(b, d)

def petpatrol():
    d = lg("a", [(0, "#4fb0ff"), (1, "#d6f0ff")]) + lg("g", [(0, "#79d68a"), (1, "#3fae5a")])
    b = '<rect width="400" height="400" fill="url(#a)"/><rect y="150" width="400" height="250" fill="url(#g)"/>'
    b += '<path d="M0 300 H300 V210 H110 V170" fill="none" stroke="#e8a068" stroke-width="46" stroke-linejoin="round"/>'
    for x,y in [(90,260),(250,255),(150,130)]:
        b += f'<g {A("gh-bob",1.2,"ease-in-out",None,x/300)}><g transform="translate({x} {y})"><rect x="-28" y="-6" width="56" height="52" fill="#8a5ab8" stroke="#3b1f4a" stroke-width="6"/><rect x="-34" y="-20" width="68" height="18" fill="#c8c8d8" stroke="#3b1f4a" stroke-width="6"/><rect x="-24" y="-62" width="48" height="44" rx="10" fill="#ff8a3d" stroke="#3b1f4a" stroke-width="6"/><circle cx="-8" cy="-44" r="4" fill="#3b1f4a"/><circle cx="8" cy="-44" r="4" fill="#3b1f4a"/><path d="M-12 -72 l6 -14 6 14M6 -72 l6 -14 6 14" fill="#ff8a3d" stroke="#3b1f4a" stroke-width="5"/></g></g>'
    b += f'<g {A("gh-drift",2.5)}><g transform="translate(300 90)"><ellipse rx="40" ry="14" fill="#c8d0e0" stroke="#3b1f4a" stroke-width="6"/><ellipse cy="-12" rx="20" ry="14" fill="#59e0d0" stroke="#3b1f4a" stroke-width="6"/></g></g>'
    b += f'<g {A("gh-pulse",.6)}><circle cx="265" cy="195" r="7" fill="#ffd84a" stroke="#3b1f4a" stroke-width="3"/></g>'
    return svg(b, d)

def bashlands():
    d = lg("a", [(0, "#4aa8ff"), (1, "#ffe6b8")]) + lg("g", [(0, "#8ad04a"), (1, "#4f9a2c")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    b += f'<g {A("gh-drift",5)}><ellipse cx="80" cy="80" rx="52" ry="16" fill="#fff" opacity=".9"/><ellipse cx="320" cy="130" rx="44" ry="13" fill="#fff" opacity=".85"/></g>'
    b += '<path d="M40 250 H360 L300 370 Q200 410 100 370Z" fill="#7a5238" stroke="#2b2622" stroke-width="6" stroke-linejoin="round"/><ellipse cx="200" cy="250" rx="165" ry="46" fill="url(#g)" stroke="#2b2622" stroke-width="6"/>'
    b += '<g transform="translate(68 232)"><rect x="-6" y="-8" width="12" height="40" fill="#6a4228" stroke="#2b2622" stroke-width="5"/><circle cy="-30" r="34" fill="#3f8a28" stroke="#2b2622" stroke-width="6"/><circle cx="-18" cy="-14" r="20" fill="#4f9a2c" stroke="#2b2622" stroke-width="5"/></g>'
    b += f'<g {A("gh-bob",1.0,"ease-in-out",None,.3)}><g transform="translate(290 232)"><ellipse rx="40" ry="34" fill="#7fb83a" stroke="#2b2622" stroke-width="6"/><circle cx="-12" cy="-6" r="6" fill="#fff" stroke="#2b2622" stroke-width="3"/><circle cx="12" cy="-6" r="6" fill="#fff" stroke="#2b2622" stroke-width="3"/><circle cx="-11" cy="-5" r="2.5" fill="#2b2622"/><circle cx="13" cy="-5" r="2.5" fill="#2b2622"/><path d="M-12 12 q12 8 24 0" fill="none" stroke="#2b2622" stroke-width="4" stroke-linecap="round"/></g></g>'
    b += f'<g {A("gh-bob",.7,"ease-in-out")}><g transform="translate(160 205)"><rect x="-22" y="-6" width="44" height="52" rx="14" fill="#2b2622" stroke="#fff" stroke-width="4"/><circle cy="-30" r="26" fill="#2b2622" stroke="#fff" stroke-width="4"/><rect x="-20" y="-36" width="40" height="12" rx="6" fill="#f3ead7"/><circle cx="-8" cy="-30" r="3" fill="#2b2622"/><circle cx="8" cy="-30" r="3" fill="#2b2622"/><g {A("gh-sway",.5,"ease-in-out")}><rect x="22" y="-40" width="16" height="70" rx="6" fill="#e8502a" stroke="#2b2622" stroke-width="5" transform="rotate(35 30 20)"/></g></g></g>'
    b += f'<g {A("gh-pulse",.5)}><path d="M236 196 l8 -22 8 22 22 8 -22 8 -8 22 -8 -22 -22 -8z" fill="#ffcf4a" stroke="#2b2622" stroke-width="4" stroke-linejoin="round"/></g>'
    return svg(b, d)

def sushirush():
    d = lg("a", [(0, "#1d2b53"), (1, "#4a5a9a")]) + lg("w", [(0, "#c8884e"), (1, "#8a5428")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    b += '<rect y="250" width="400" height="150" fill="url(#w)"/><rect y="244" width="400" height="14" fill="#f6ecd8" stroke="#121c3a" stroke-width="5"/>'
    b += f'<g {A("gh-bob",1.1,"ease-in-out")}><g transform="translate(110 222)"><ellipse rx="62" ry="16" fill="#fff" stroke="#121c3a" stroke-width="6"/><rect x="-44" y="-34" width="88" height="34" rx="16" fill="#f6f2e8" stroke="#121c3a" stroke-width="6"/><path d="M-50 -30 q50 -34 100 0 q-6 22 -50 22 q-44 0 -50 -22z" fill="#ff6f61" stroke="#121c3a" stroke-width="6" stroke-linejoin="round"/><path d="M-26 -42 q8 8 0 18M0 -46 q8 8 0 22M24 -42 q8 8 0 18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/></g></g>'
    b += f'<g {A("gh-sway",1.6,"ease-in-out")}><g transform="translate(272 200)"><circle cy="-6" r="62" fill="#f6f2e8" stroke="#121c3a" stroke-width="6"/><circle cx="-46" cy="-54" r="22" fill="#2a2f3d" stroke="#121c3a" stroke-width="6"/><circle cx="46" cy="-54" r="22" fill="#2a2f3d" stroke="#121c3a" stroke-width="6"/><ellipse cx="-24" cy="-8" rx="17" ry="21" fill="#2a2f3d"/><ellipse cx="24" cy="-8" rx="17" ry="21" fill="#2a2f3d"/><circle cx="-24" cy="-10" r="6" fill="#fff"/><circle cx="24" cy="-10" r="6" fill="#fff"/><ellipse cy="12" rx="9" ry="6" fill="#2a2f3d"/><path d="M-62 -34 q62 -40 124 0 l-6 18 q-56 -26 -112 0z" fill="#ff6f61" stroke="#121c3a" stroke-width="6" stroke-linejoin="round"/></g></g>'
    b += f'<g {A("gh-twinkle",1.4)}><path d="M60 90 l7 -18 7 18 18 7 -18 7 -7 18 -7 -18 -18 -7z" fill="#ffcf4a" stroke="#121c3a" stroke-width="4" stroke-linejoin="round"/></g>'
    b += f'<g {A("gh-drift",4)}><g transform="translate(330 80)"><ellipse rx="30" ry="22" fill="#f3ead7" stroke="#121c3a" stroke-width="5"/><text y="9" text-anchor="middle" font-size="26" font-family="Gloock,serif" fill="#ff6f61">!</text></g></g>'
    return svg(b, d)

def derbydash():
    d = lg("a", [(0, "#4aa8ff"), (1, "#ffe9c0")]) + lg("g", [(0, "#7cc84e"), (1, "#4a9a34")]) + lg("t", [(0, "#c8986a"), (1, "#9a6c40")])
    b = '<rect width="400" height="400" fill="url(#a)"/>'
    b += f'<g {A("gh-drift",6)}><ellipse cx="90" cy="70" rx="50" ry="15" fill="#fff" opacity=".9"/><ellipse cx="320" cy="110" rx="42" ry="12" fill="#fff" opacity=".85"/></g>'
    b += '<rect y="210" width="400" height="190" fill="url(#g)"/><path d="M150 210 L250 210 L420 400 L-20 400Z" fill="url(#t)"/><path d="M-10 250 L400 250" stroke="#f7ecd0" stroke-width="7"/><g stroke="#f7ecd0" stroke-width="7" stroke-linecap="round"><path d="M20 232 v-26M70 232 v-26M330 232 v-26M380 232 v-26"/></g>'
    b += f'<g {A("gh-sway",1.4,"ease-in-out")}><g transform="translate(300 160)"><path d="M0 -40 L30 0 L-30 0Z" fill="#3f8a28" stroke="#24160b" stroke-width="5" stroke-linejoin="round"/><rect x="-5" y="0" width="10" height="24" fill="#6a4228" stroke="#24160b" stroke-width="4"/></g></g>'
    b += '<g transform="translate(100 330)"><rect x="-60" y="-18" width="120" height="10" rx="5" fill="#d9572b" stroke="#24160b" stroke-width="4"/><rect x="-60" y="-2" width="120" height="10" rx="5" fill="#f7ecd0" stroke="#24160b" stroke-width="4"/></g>'
    b += f'<g {A("gh-bob",0.45,"ease-in-out")}><g transform="translate(215 265)"><ellipse cx="0" cy="62" rx="70" ry="14" fill="#24160b" opacity=".25"/><path d="M-62 20 q4 -44 52 -46 l34 -30 q8 -20 24 -18 l8 24 q-4 10 -12 14 l-6 30 q8 34 2 60 l-14 0 l-2 -34 l-36 4 l-4 30 l-14 0 l-2 -30 l-12 0 l-2 30 l-14 0z" fill="#8a5a3a" stroke="#24160b" stroke-width="6" stroke-linejoin="round"/><path d="M34 -62 q-14 4 -22 16 q-4 -20 6 -28z" fill="#3a2616" stroke="#24160b" stroke-width="4"/><circle cx="56" cy="-46" r="4" fill="#24160b"/><path d="M-62 20 q-22 -6 -30 16 q16 -4 30 2z" fill="#3a2616" stroke="#24160b" stroke-width="5"/></g></g>'
    b += f'<g {A("gh-twinkle",1.2)}><path d="M70 150 l6 -16 6 16 16 6 -16 6 -6 16 -6 -16 -16 -6z" fill="#f0c24a" stroke="#24160b" stroke-width="4" stroke-linejoin="round"/></g>'
    return svg(b, d)

BUILD = dict(zip(["relic-run","metro-sprint","drop-zone","voxel-valley","last-outpost","neon-snake","brick-smash","space-dodger","tile-merge","memory-match","minefield","tic-tac-toe","reflex-tap","astray","hexgl","neon-runner","sky-rings","tower-stack","highway-rush","chonk-launch","pizza-panic","toilet-paper-dash","rubber-chicken-rescue","cosmic-cow-heist","crypt-horde","bonegate-defense","scrap-derby","courier-rush","bladewarden","herd-hero","tidebreaker","starhop","boundary-blitz","turbo-circuit","pet-patrol","bashlands","sushi-rush","derby-dash"],
    [relic,metro,dropzone,voxel,outpost,snake,bricks,space,tiles,memory,mines,ttt,reflex,astray,hexgl,nrunner,rings,tower,highway,chonk,pizza,tpd,rchicken,cowheist,crypt,bonegate,derby,courier,blade,herd,tide,starhop,cricket,circuit,petpatrol,bashlands,sushirush,derbydash]))

def uniq(gid, s):
    for i in set(re.findall(r'\bid="([^"]+)"', s)):
        s = s.replace(f'id="{i}"', f'id="{gid}-{i}"').replace(f'url(#{i})', f'url(#{gid}-{i})')
    return s

def main():
    art = {}
    kids = json.load(open(ROOT / "data/kids-art.json"))
    for k, v in kids.items(): art[k] = {"w": "wide", "s": v["s"]}
    for gid, fn in BUILD.items(): art[gid] = {"w": "sq", "s": uniq(gid.replace("-", ""), fn())}
    json.dump(art, open(ROOT / "data/art.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(art), "covers", (ROOT / "data/art.json").stat().st_size // 1024, "KB")

if __name__ == "__main__":
    main()
