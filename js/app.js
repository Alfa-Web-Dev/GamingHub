/* GamingHub — app shell. No dependencies. */
(function () {
  "use strict";

  // ───────── tiny helpers ─────────
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const view = $("#view");

  // ───────── storage (safe even if blocked) ─────────
  const store = {
    get(k, d) { try { const v = localStorage.getItem("gh:" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("gh:" + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  const favs = () => store.get("favs", []);
  const recent = () => store.get("recent", []);
  const scores = () => store.get("scores", {});
  const isFav = (id) => favs().includes(id);
  function toggleFav(id) {
    const f = favs(); const i = f.indexOf(id);
    if (i >= 0) f.splice(i, 1); else f.unshift(id);
    store.set("favs", f); return i < 0;
  }
  function pushRecent(id) {
    const r = recent().filter((x) => x !== id); r.unshift(id); store.set("recent", r.slice(0, 40));
  }
  function saveScore(id, v) {
    const s = scores(); v = Number(v);
    if (!isFinite(v)) return false;
    if (s[id] == null || v > s[id]) { s[id] = v; store.set("scores", s); return true; }
    return false;
  }

  // ───────── data ─────────
  let DB = { categories: [], games: [] };
  let byId = {}, ART = {};
  async function load() {
    const [res, ares] = await Promise.all([fetch("data/games.json", { cache: "no-cache" }), fetch("data/art.json").catch(() => null)]);
    DB = await res.json();
    try { if (ares && ares.ok) ART = await ares.json(); } catch (e) { /* covers fall back to the still image */ }
    byId = Object.fromEntries(DB.games.map((g) => [g.id, g]));
  }
  const catName = (id) => (DB.categories.find((c) => c.id === id) || {}).name || id;

  // ───────── ads ─────────
  let adsLoaded = false;
  function adSlot(name) {
    const A = window.GH_ADS || {};
    if (!A.publisherId || !A.slots || !A.slots[name]) return "";
    return `<div class="ad" data-ad="${esc(name)}"><small>Advertisement</small></div>`;
  }
  function fillAds() {
    const A = window.GH_ADS || {};
    if (!A.publisherId) return;
    const holders = document.querySelectorAll(".ad[data-ad]");
    if (!holders.length) return;
    if (!adsLoaded) {
      adsLoaded = true;
      const s = document.createElement("script");
      s.async = true; s.crossOrigin = "anonymous";
      s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(A.publisherId);
      document.head.appendChild(s);
    }
    holders.forEach((h) => {
      if (h.dataset.done) return; h.dataset.done = "1";
      const ins = document.createElement("ins");
      ins.className = "adsbygoogle"; ins.style.display = "block";
      ins.setAttribute("data-ad-client", A.publisherId);
      ins.setAttribute("data-ad-slot", A.slots[h.dataset.ad]);
      ins.setAttribute("data-ad-format", "auto");
      ins.setAttribute("data-full-width-responsive", "true");
      h.appendChild(ins);
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { /* ignore */ }
    });
  }

  // ───────── UI pieces ─────────
  const GRADS = ["#ffd1dc,#ffb3c6", "#cfe8ff,#a8d0ff", "#ffe0b3,#ffc180", "#c9f2d6,#9fe6b8", "#e3d4ff,#c9b0ff", "#fff3a8,#ffe066", "#bff5ee,#8be9dc", "#ffd6c9,#ffb199"];
  const grad = (i) => `--g:linear-gradient(135deg,${GRADS[i % GRADS.length]})`;
  const is3d = (g) => (g.tags || []).includes("3d");
  const ICON = {
    hot: '<svg viewBox="0 0 24 24"><path d="M12 3c1 3.5 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.2 1.4.8 2.2 1.7 2.7C10.4 8.6 10.8 5.6 12 3z"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M10 4l1.8 4.7L16.5 10.5l-4.7 1.8L10 17l-1.8-4.7L3.5 10.5l4.7-1.8z"/><path d="M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>',
    kids: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="10" rx="5"/><path d="M8 11v4M6 13h4M16 12v.01M18.5 14v.01"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>'
  };
  ICON.chev = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
  ICON.pad = '<svg viewBox="0 0 24 24"><rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.2" r=".6"/><circle cx="18" cy="13.8" r=".6"/></svg>';
  const CATICON = {
    kids: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7"/><circle cx="6.2" cy="6.8" r="2.4"/><circle cx="17.8" cy="6.8" r="2.4"/><path d="M9.5 14.6c1.4 1.4 3.6 1.4 5 0"/><circle cx="9.6" cy="11.6" r=".5"/><circle cx="14.4" cy="11.6" r=".5"/></svg>',
    arcade: '<svg viewBox="0 0 24 24"><path d="M6 20h12M12 20v-7"/><circle cx="12" cy="8" r="4"/><path d="M4 13h16"/></svg>',
    puzzle: '<svg viewBox="0 0 24 24"><path d="M5 9h3.2a2 2 0 1 1 3.6 0H15v3.2a2 2 0 1 1 0 3.6V19H5z"/><path d="M15 9V5h4v4h-4z"/></svg>',
    racing: '<svg viewBox="0 0 24 24"><path d="M3 15l2-5.5A2 2 0 0 1 6.9 8h10.2a2 2 0 0 1 1.9 1.5L21 15v3.5H3z"/><circle cx="7.5" cy="15.5" r="1.4"/><circle cx="16.5" cy="15.5" r="1.4"/><path d="M5 12h14"/></svg>',
    action: '<svg viewBox="0 0 24 24"><path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/></svg>',
    board: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M12 4v16M4 12h16"/><path d="M4 4h8v8H4zM12 12h8v8h-8z" fill="currentColor" stroke="none" opacity=".25"/></svg>',
    casual: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c1.9 2.2 5.1 2.2 7 0"/><circle cx="9" cy="9.6" r=".6"/><circle cx="15" cy="9.6" r=".6"/></svg>',
    sandbox: '<svg viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9"/></svg>'
  };
  const catIco = (id) => CATICON[id] || ICON.pad;
  function setTheme(t) { document.body.dataset.theme = t; }
  // art: illustrated, animated cover (inline SVG). Falls back to the still image / emoji.
  function art(g) {
    const a = ART[g.id];
    if (a) return `<div class="art">${a.s}</div>`;
    const t = g.thumb || {};
    return `<div class="art">${t.img ? `<img loading="lazy" decoding="async" alt="" src="${esc(t.img)}">`
      : `<div class="emo" style="background:linear-gradient(135deg,${esc(t.c1 || "#3b2f8f")},${esc(t.c2 || "#0e7490")})">${ICON.pad}</div>`}</div>`;
  }
  const isWide = (g) => !!(ART[g.id] && ART[g.id].w === "wide");
  const heart = (g) => `<button class="fav" data-fav="${esc(g.id)}" aria-label="Favorite" aria-pressed="${isFav(g.id)}">${ICON.heart}</button>`;
  // .card = tile in a mosaic grid (one per game, so counts stay checkable). Sizes: 1x1, 2x2 (big), 2x1 (wide banners)
  function card(g, i, mosaic) {
    const wide = isWide(g), big = !wide && mosaic && i % 6 === 0, right = big && (i / 6) % 2 === 1;
    return `<a class="card${big ? " big" : ""}${wide ? " wide" : ""}${right ? " r" : ""}" href="#/game/${esc(g.id)}" aria-label="${esc(g.title)}">${art(g)}${heart(g)}<span class="cap">${esc(g.title)}</span></a>`;
  }
  const grid = (list, cls) => `<div class="grid ${cls || ""}">${list.map((g, i) => card(g, i, true)).join("")}</div>`;
  const rowcard = (g) => `<a class="rowcard${isWide(g) ? " wide" : ""}" href="#/game/${esc(g.id)}" aria-label="${esc(g.title)}">${art(g)}
    <span class="cap">${esc(g.title)}</span></a>`;
  const sec = (title, link, subtitle, icon) => link
    ? `<a class="sec" href="${link}"><h2>${icon || ""}${title}</h2>${ICON.chev}</a>`
    : `<div class="sec"><h2>${icon || ""}${title}</h2></div>`;
  const inn = (h) => `<div class="in">${h}</div>`;
  const band = (cls, h) => `<section class="band ${cls}"><div class="in">${h}</div></section>`;
  const footer = () => `<div class="in"><footer class="site"><span>© ${new Date().getFullYear()} GamingHub</span>
    <a href="#/page/privacy">Privacy</a><a href="#/page/terms">Terms</a><a href="#/page/dmca">Copyright / DMCA</a><a href="#/page/credits">Game credits</a></footer></div>`;
  const catTile = (c, i, n) => `<a class="catbox" href="#/${c.id === "kids" ? "kids" : "category/" + esc(c.id)}"><i style="${grad(i)}">${catIco(c.id)}</i><b>${esc(c.name)}</b></a>`;

  // covers only animate while on screen (battery); the browser also freezes them when the tab is hidden
  let io = null;
  function wireAnim() {
    if (io) io.disconnect();
    if (!("IntersectionObserver" in window)) return;
    io = new IntersectionObserver((ents) => ents.forEach((e) => e.target.classList.toggle("off", !e.isIntersecting)), { rootMargin: "80px" });
    view.querySelectorAll(".card,.rowcard").forEach((c) => io.observe(c));
  }

  function setTab(name) { document.querySelectorAll("#nav .ni").forEach((a) => a.classList.toggle("on", a.dataset.tab === name)); }
  function setTitle(t) { document.title = t ? t + " — GamingHub" : "GamingHub — Free Games in Your Browser"; }
  const dayShuffle = (arr) => { // stable for one day, so "picks" feel curated
    const seed = Math.floor(Date.now() / 864e5); const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = (seed * 31 + i * 17) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const mainGames = () => DB.games.filter((g) => !g.kids);
  const hotList = () => { const m = mainGames(); return m.filter(is3d).concat(m.filter((g) => !is3d(g))); };

  // ───────── pages ─────────
  function pageHome() {
    setTab(""); setTheme("home"); setTitle("");
    const rec = recent().map((id) => byId[id]).filter(Boolean).slice(0, 12);
    const main = mainGames(), kidsList = DB.games.filter((g) => g.kids), hot = hotList();
    let h = inn(grid(hot.slice(0, 6)));
    if (rec.length) h += band("c-sun", sec("Continue playing", "#/me", "", ICON.clock) + `<div class="hs">${rec.map(rowcard).join("")}</div>`);
    h += band("c-lav" + (rec.length ? " rev" : ""), sec("Popular games", "#/hot", "", ICON.hot) + `<div class="hs">${hot.slice(6, 18).concat(hot.slice(0, 6)).slice(0, 12).map(rowcard).join("")}</div>`);
    if (kidsList.length) h += band("c-peach", sec("Kids Zone", "#/kids", "", catIco("kids")) + `<div class="hs">${dayShuffle(kidsList).slice(0, 12).map(rowcard).join("")}</div>`);
    h += band("c-sky rev", sec("New games", "#/new", "", ICON.spark) + `<div class="hs">${main.slice(0, 12).map(rowcard).join("")}</div>`);
    h += band("c-mint", sec("All games", "", "", ICON.grid) + adSlot("home") + grid(main));
    view.innerHTML = h + band("c-sun rev last", footer());
  }
  function pageHot() {
    setTab("hot"); setTheme("hot"); setTitle("Hot games");
    view.innerHTML = inn(sec("Hot games", "", "", ICON.hot) + grid(hotList()) + adSlot("home") + footer());
  }
  function pageNew() {
    setTab("new"); setTheme("new"); setTitle("New games");
    view.innerHTML = inn(sec("New games", "", "", ICON.spark) + grid(mainGames()) + footer());
  }
  function pageCategories() {
    setTab("search"); setTheme("cats"); setTitle("Categories");
    view.innerHTML = inn(sec("Categories", "", "", ICON.grid) + `<div class="catgrid">` + DB.categories.map((c, i) => catTile(c, i)).join("") + `</div>` + footer());
  }
  function pageMe() {
    setTab("me"); setTheme("me"); setTitle("My games");
    const fv = favs().map((id) => byId[id]).filter(Boolean), rc = recent().map((id) => byId[id]).filter(Boolean).slice(0, 12);
    view.innerHTML = inn(sec("Favorites", "", "", ICON.heart) + (fv.length ? grid(fv) : `<div class="empty">Hover a game and tap its heart to save it here.</div>`) +
      sec("Recently played", "", "", ICON.clock) + (rc.length ? grid(rc) : `<div class="empty">Games you play will show up here.</div>`) + footer());
  }
  function pageKids() {
    setTab("kids"); setTheme("kids"); setTitle("Kids Zone");
    const list = DB.games.filter((g) => g.kids);
    view.innerHTML = inn(sec("Kids Zone", "", "", catIco("kids")) + grid(list, "kidsgrid") + footer());
  }
  function pageCategory(id) {
    if (id === "kids") { location.replace("#/kids"); return; }
    const c = DB.categories.find((x) => x.id === id);
    if (!c) return pageNotFound();
    setTab("search"); setTheme(["a", "b", "c", "cats", "search"][Math.max(0, DB.categories.findIndex((x) => x.id === id)) % 5]); setTitle(c.name);
    const list = DB.games.filter((g) => g.category === id);
    view.innerHTML = inn(sec(esc(c.name), "", "", catIco(c.id)) + (list.length ? grid(list) : `<div class="empty">No games here yet.</div>`) + adSlot("home") + footer());
  }
  function searchResults(q) {
    const s = q.trim().toLowerCase();
    if (!s) return sec("Popular games", "", "", ICON.hot) + grid(hotList().slice(0, 8));
    const list = DB.games.filter((g) => (g.title + " " + g.desc + " " + catName(g.category) + " " + (g.tags || []).join(" ")).toLowerCase().includes(s));
    return list.length ? sec(`${list.length} result${list.length === 1 ? "" : "s"}`) + grid(list) : `<div class="empty">No games found. Try another word.</div>`;
  }
  function pageSearch(q) {
    setTab("search"); setTheme("search"); setTitle("Search");
    view.innerHTML = inn(`<label class="sbox"><span class="sr">Search games</span>${'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'}
      <input id="q" type="search" placeholder="What do you play?" autocomplete="off" enterkeyhint="search" value="${esc(q)}"></label>
      <div class="catgrid">` + DB.categories.map((c, i) => catTile(c, i)).join("") + `</div><div id="res">${searchResults(q)}</div>` + footer());
    const inp = $("#q"); let t;
    inp.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const v = inp.value;
        try { history.replaceState(null, "", v.trim() ? "#/search?q=" + encodeURIComponent(v.trim()) : "#/search"); } catch (e) { /* ignore */ }
        $("#res").innerHTML = searchResults(v); wireAnim();
      }, 150);
    });
    if (!q) setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 50);
  }
  function pageNotFound() {
    setTab(""); setTheme("home");
    view.innerHTML = inn(`<div class="empty">That page was not found. <a class="btn" href="#/">Go home</a></div>`);
  }

  const PAGES = {
    privacy: { t: "Privacy Policy", src: "pages/privacy.html" },
    terms: { t: "Terms of Use", src: "pages/terms.html" },
    dmca: { t: "Copyright / DMCA", src: "pages/dmca.html" }
  };
  async function pageStatic(name) {
    setTab(""); setTheme("home");
    if (name === "credits") {
      setTitle("Game credits");
      view.innerHTML = `<div class="in"><div class="doc"><h1>Game credits</h1><p>Every game on GamingHub is either created by us or used under the license shown below.</p>` +
        DB.games.map((g) => `<p><b>${esc(g.title)}</b> — ${esc(g.author || "Unknown")} · License: ${esc(g.license)}${g.source ? ` · <a href="${esc(g.source)}" rel="noopener nofollow" target="_blank">source</a>` : ""}${g.attribution ? `<br><small>${esc(g.attribution)}</small>` : ""}</p>`).join("") + `</div></div>` + footer();
      return;
    }
    const p = PAGES[name]; if (!p) return pageNotFound();
    setTitle(p.t);
    try {
      const r = await fetch(p.src); let html = await r.text();
      const mail = (DB.site && DB.site.contact_email) || "(contact email not set yet)";
      html = html.replace(/\{\{CONTACT_EMAIL\}\}/g, esc(mail)).replace(/\{\{SITE_NAME\}\}/g, esc((DB.site && DB.site.name) || "GamingHub"));
      view.innerHTML = `<div class="in"><div class="doc">${html}</div></div>` + footer();
      // fetched pages may contain a tiny inline <script> (date); re-run it
      view.querySelectorAll(".doc script").forEach((s) => { try { new Function(s.textContent)(); } catch (e) { /* ignore */ } });
    } catch (e) { view.innerHTML = `<div class="empty">Could not load this page. Check your connection.</div>`; }
  }

  // ───────── player (full screen, no bar: the phone's Back button leaves the game) ─────────
  let playerCleanup = null, fsOn = false, fsByApp = false;
  async function goFull(g) {
    try {
      if (document.fullscreenElement) return;
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen; if (!req) return;
      await req.call(el, { navigationUI: "hide" });
      const o = g && g.orientation;
      if ((o === "portrait" || o === "landscape") && screen.orientation && screen.orientation.lock) { try { await screen.orientation.lock(o); } catch (e) { /* not supported */ } }
    } catch (e) { /* iOS Safari has no fullscreen: use "Add to Home Screen" */ }
  }
  // Back button in fullscreen first closes fullscreen; treat that as "leave the game"
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement) { fsOn = true; return; }
    const wasOn = fsOn, byApp = fsByApp; fsOn = false; fsByApp = false;
    if (wasOn && !byApp && document.body.classList.contains("playing")) { if (history.length > 1) history.back(); else location.hash = "#/"; }
  });
  function pageGame(id) {
    const g = byId[id];
    if (!g) return pageNotFound();
    setTab(""); setTheme("home"); setTitle(g.title);
    const more = DB.games.filter((x) => x.id !== id && (x.kids ? g.kids : !g.kids) && (g.kids || x.category === g.category)).concat(hotList()).filter((x, i, a) => x.id !== id && a.indexOf(x) === i).slice(0, 12);
    const orient = g.orientation === "landscape" ? "Best in landscape" : g.orientation === "portrait" ? "Best in portrait" : "Portrait or landscape";
    const best = scores()[id];
    const playico = '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M8 5.5v13l11-6.5z"/></svg>';
    view.innerHTML = inn(`<div class="gp">
      <a class="ghero" href="#/play/${esc(id)}" aria-label="Play ${esc(g.title)}">
        <span class="art">${art(g)}</span>
        <span class="shade"></span>
        <span class="bigplay">${playico}</span>
        <span class="gtxt"><b>${esc(g.title)}</b><small>by ${esc(g.author || "GamingHub")}</small></span>
      </a>
      <div class="gbar"><a class="btn go" href="#/play/${esc(id)}">${playico}Play now</a>${heart(g).replace('class="fav"', 'class="fav gfav"')}</div>
      <div class="gcard"><p>${esc(g.desc)}</p>
        <div class="gmeta"><span>${esc(catName(g.category))}</span><span>${orient}</span>${best ? `<span>Best score ${esc(best)}</span>` : ""}</div></div>
    </div>` + sec("More games", "", "", ICON.grid) + `<div class="hs">${more.map(rowcard).join("")}</div>` + footer());
  }
  function pagePlay(id) {
    const g = byId[id];
    if (!g) return pageNotFound();
    setTitle(g.title);
    pushRecent(id);
    document.body.classList.add("playing");
    const best = scores()[id];
    view.innerHTML = `<div class="player">
      <div class="stage" id="stage">
        <div class="loading" id="pLoad"><div class="spin"></div><div>Loading ${esc(g.title)}…</div></div>
      </div><div class="hint" id="pHint">Press your phone’s Back button to exit</div></div>`;
    const load = $("#pLoad"), stage = $("#stage");
    const done = () => load.classList.add("hide");
    // Build the iframe in code with src set BEFORE it is added, so the browser's
    // early "blank page loaded" event can't hide the loading screen too soon.
    const frame = document.createElement("iframe");
    frame.id = "pFrame"; frame.title = g.title;
    frame.setAttribute("allow", "autoplay; fullscreen; gamepad; accelerometer; gyroscope");
    frame.setAttribute("allowfullscreen", "");
    frame.setAttribute("sandbox", "allow-scripts allow-pointer-lock allow-popups");
    frame.addEventListener("load", () => setTimeout(done, 250));
    try { const sv = store.get("save:" + id, null); if (sv && sv.ls) frame.name = "ghsave:" + JSON.stringify(sv.ls); } catch (e) { /* ignore */ }
    frame.src = "games/" + encodeURIComponent(id) + "/index.html";
    stage.appendChild(frame);
    const failTimer = setTimeout(done, 8000);

    const onMsg = (ev) => {
      if (ev.source !== frame.contentWindow || !ev.data || typeof ev.data !== "object") return;
      if (ev.data.type === "gh-ready") done();
      // games can keep one small save slot (opaque sandbox has no storage of its own)
      if (ev.data.type === "gh-load") { try { frame.contentWindow.postMessage({ type: "gh-loaded", data: store.get("save:" + id, null) }, "*"); } catch (e) { /* ignore */ } }
      if (ev.data.type === "gh-save") { try { if (JSON.stringify(ev.data.data).length < 450000) store.set("save:" + id, ev.data.data); } catch (e) { /* ignore */ } }
      if (ev.data.type === "gh-score") saveScore(id, ev.data.value);
    };
    window.addEventListener("message", onMsg);

    setTimeout(() => { const h = $("#pHint"); if (h) h.classList.add("hide"); }, 3200);
    goFull(g); // works when the tap on the game card is still "fresh"
    playerCleanup = () => {
      clearTimeout(failTimer); window.removeEventListener("message", onMsg);
      document.body.classList.remove("playing");
      try { if (document.fullscreenElement) { fsByApp = true; document.exitFullscreen(); } if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* ignore */ }
    };
  }

  // ───────── router ─────────
  async function route() {
    if (playerCleanup) { playerCleanup(); playerCleanup = null; }
    const h = location.hash.replace(/^#\/?/, "");
    const [path, qs] = h.split("?");
    const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
    window.scrollTo(0, 0);
    if (!parts.length) pageHome();
    else if (parts[0] === "categories") pageCategories();
    else if (parts[0] === "kids") pageKids();
    else if (parts[0] === "category") pageCategory(parts[1]);
    else if (parts[0] === "hot") pageHot();
    else if (parts[0] === "new") pageNew();
    else if (parts[0] === "me" || parts[0] === "favorites" || parts[0] === "recent") pageMe();
    else if (parts[0] === "game") pageGame(parts[1]);
    else if (parts[0] === "play") pagePlay(parts[1]);
    else if (parts[0] === "search") pageSearch(new URLSearchParams(qs || "").get("q") || "");
    else if (parts[0] === "page") await pageStatic(parts[1]);
    else pageNotFound();
    fillAds(); wireAnim();
  }

  // tapping a game: ask for fullscreen right inside the tap (browsers only allow it from a user gesture)
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#/play/"]'); if (!a || e.target.closest("[data-fav]")) return;
    goFull(byId[decodeURIComponent(a.getAttribute("href").split("/")[2] || "")]);
  }, true);

  // favorite hearts on cards (event delegation)
  view.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fav]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const on = toggleFav(b.dataset.fav);
    b.setAttribute("aria-pressed", on);
    if (/^#\/(me|favorites)/.test(location.hash)) route();
  });

  // install button
  let deferred;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; $("#installBtn").hidden = false; });
  $("#installBtn").addEventListener("click", async () => {
    if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#installBtn").hidden = true;
  });

  // service worker
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  // ───────── boot ─────────
  (async function boot() {
    try { await load(); } catch (e) {
      view.innerHTML = `<div class="empty">Could not load the game list. Check your connection and refresh.</div>`;
    }
    window.addEventListener("hashchange", route);
    await route();
    setTimeout(() => $("#splash").classList.add("hide"), 450);
  })();
})();
