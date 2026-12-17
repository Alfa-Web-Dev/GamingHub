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
  let byId = {};
  async function load() {
    const res = await fetch("data/games.json", { cache: "no-cache" });
    DB = await res.json();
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
  const GRADS = ["#7c3aed,#c026d3", "#0891b2,#2563eb", "#ea580c,#dc2626", "#059669,#65a30d", "#db2777,#f97316", "#4f46e5,#06b6d4", "#ca8a04,#ea580c", "#0d9488,#2563eb"];
  const grad = (i) => `--g:linear-gradient(135deg,${GRADS[i % GRADS.length].split(",").join(",")})`;
  const catIdx = (id) => Math.max(0, DB.categories.findIndex((c) => c.id === id));
  const is3d = (g) => (g.tags || []).includes("3d");
  function thumb(g) {
    if (g.thumb && g.thumb.img) return `<div class="thumb"><img loading="lazy" alt="" src="${esc(g.thumb.img)}"></div>`;
    const t = g.thumb || {};
    return `<div class="thumb" style="background:linear-gradient(135deg,${esc(t.c1 || "#3b2f8f")},${esc(t.c2 || "#0e7490")})">${esc(t.emoji || "🎮")}</div>`;
  }
  // small square app-icon version of the thumbnail
  function icon(g) {
    if (g.thumb && g.thumb.img) return `<div class="ic"><img loading="lazy" alt="" src="${esc(g.thumb.img)}"></div>`;
    const t = g.thumb || {};
    return `<div class="ic" style="background:linear-gradient(135deg,${esc(t.c1 || "#3b2f8f")},${esc(t.c2 || "#0e7490")})">${esc(t.emoji || "🎮")}</div>`;
  }
  // honest sub-line: category (+ 3D) and the player's own best score — never invented ratings
  function sub(g) {
    const best = scores()[g.id];
    return `<div class="sub">${esc(catName(g.category))}${is3d(g) ? " · 3D" : ""}${best != null ? ` · <b>Best ${esc(best)}</b>` : ""}</div>`;
  }
  const heart = (g, side) => `<button class="fav" style="${side}" data-fav="${esc(g.id)}" aria-label="Favorite" aria-pressed="${isFav(g.id)}">${isFav(g.id) ? "❤️" : "🤍"}</button>`;
  const PLAY = `<span class="play">⚡ Play</span>`;
  // .card — used in every grid (one per game, so counts stay checkable)
  function card(g, kind) {
    if (kind === "big") {
      return `<a class="card big" href="#/play/${esc(g.id)}" aria-label="Play ${esc(g.title)}">
        ${thumb(g)}<span class="badge">⚡ INSTANT</span>${heart(g, "left:10px")}
        <div class="row">${icon(g)}<div class="info"><div class="t">${esc(g.title)}</div>${sub(g)}</div>${PLAY}</div></a>`;
    }
    return `<a class="card tile" href="#/play/${esc(g.id)}" aria-label="Play ${esc(g.title)}">
      ${thumb(g)}${heart(g, "right:8px")}
      <div class="meta"><div class="t">${esc(g.title)}</div>${sub(g)}</div></a>`;
  }
  const grid = (list, kind) => `<div class="grid ${kind === "big" ? "list" : ""}">${list.map((g) => card(g, kind)).join("")}</div>`;
  const poster = (g) => `<a class="poster" href="#/play/${esc(g.id)}" aria-label="Play ${esc(g.title)}">${thumb(g)}<span class="badge">⚡ INSTANT</span>
    <div class="meta"><div class="t">${esc(g.title)}</div>${sub(g)}</div></a>`;
  const pick = (g) => `<a class="pick" href="#/play/${esc(g.id)}" aria-label="Play ${esc(g.title)}">${thumb(g)}
    <div class="meta"><div class="tt" style="min-width:0"><div class="t">${esc(g.title)}</div>${sub(g)}</div>${PLAY.replace('class="play"', 'class="play sm"')}</div></a>`;
  const mini = (g) => `<a class="mini" href="#/play/${esc(g.id)}" aria-label="Play ${esc(g.title)}">${thumb(g)}<div class="t">${esc(g.title)}</div>${sub(g)}</a>`;
  const sec = (title, link, subtitle) => `<div class="sec"><div><h2>${title}</h2>${subtitle ? `<small>${subtitle}</small>` : ""}</div>${link ? `<a href="${link}">See all</a>` : ""}</div>`;
  const footer = () => `<footer class="site"><span>© ${new Date().getFullYear()} GamingHub</span>
    <a href="#/page/privacy">Privacy</a><a href="#/page/terms">Terms</a><a href="#/page/dmca">Copyright / DMCA</a><a href="#/page/credits">Game credits</a></footer>`;

  function setTab(name) {
    document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === name));
  }
  function setTitle(t) { document.title = t ? t + " — GamingHub" : "GamingHub — Free Games in Your Browser"; }
  // header: centered title, back arrow on inner pages, logo on top-level pages
  function setHead(title, back) {
    $("#topTitle").textContent = title;
    $("#topBack").hidden = !back; $("#logo").hidden = !!back;
  }
  const dayShuffle = (arr) => { // stable for one day, so "picks" feel curated
    const seed = Math.floor(Date.now() / 864e5); const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = (seed * 31 + i * 17) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // ───────── pages ─────────
  function pageHome() {
    setTab("home"); setTitle(""); setHead("GAMES", false);
    const rec = recent().map((id) => byId[id]).filter(Boolean).slice(0, 10);
    const main = DB.games.filter((g) => !g.kids), kidsList = DB.games.filter((g) => g.kids);
    const editors = main.filter(is3d).concat(main.filter((g) => !is3d(g))).slice(0, 8);
    let h = sec("Explore Categories") + `<div class="cats">` + DB.categories.map((c, i) =>
      `<a class="cat" href="#/category/${esc(c.id)}"><i style="${grad(i)}">${esc(c.icon)}</i><span>${esc(c.name)}</span></a>`).join("") + `</div>`;
    if (kidsList.length) h += sec("🧸 Kids Zone", "#/kids", `${kidsList.length} fun games for little players`) + `<div class="hs">${dayShuffle(kidsList).slice(0, 10).map(poster).join("")}</div>`;
    h += sec("Editor’s Choice", "", "Top games suggested for you") + `<div class="hs">${editors.map(poster).join("")}</div>`;
    if (rec.length) h += sec("Continue Playing", "#/recent") + `<div class="hs">${rec.map(mini).join("")}</div>`;
    h += adSlot("home");
    h += sec("Our Top Picks For You", "#/categories") + `<div class="hs">${dayShuffle(main).slice(0, 8).map(pick).join("")}</div>`;
    h += sec(`All Games (${main.length})`) + grid(main);
    h += `<div class="wrap"><div class="em">🎮✨🚀</div><h3>That’s a wrap!</h3><p>New games are added regularly. Keep playing!</p><button id="toTop">Back to Top ↑</button></div>`;
    view.innerHTML = h + footer();
    $("#toTop").onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function pageCategories() {
    setTab("categories"); setTitle("Categories"); setHead("CATEGORIES", false);
    view.innerHTML = `<div class="catpage">` + DB.categories.map((c, i) => {
      const n = DB.games.filter((g) => g.category === c.id).length;
      return `<a class="catrow" href="#/category/${esc(c.id)}"><i style="${grad(i)}">${esc(c.icon)}</i><span><b>${esc(c.name)}</b><small>${n} game${n === 1 ? "" : "s"}</small></span></a>`;
    }).join("") + `</div>` + footer();
  }
  // Kids Zone: the original illustrated front page, shown in a sandboxed frame; cards ask the app to open a game
  let kidsY = 0;
  function pageKids() {
    setTab("categories"); setTitle("Kids Zone"); setHead("KIDS ZONE", true);
    view.innerHTML = `<iframe id="kidsFrame" title="Kids Zone" sandbox="allow-scripts" style="display:block;border:0;width:calc(100% + 28px);margin:0 -14px;height:calc(100dvh - var(--top-h) - var(--safe-t) - var(--tabs-h) - var(--safe-b))"></iframe>`;
    const f = $("#kidsFrame"); f.name = "kidsy:" + kidsY; f.src = "kids/index.html";
  }
  window.addEventListener("message", (ev) => {
    const f = document.getElementById("kidsFrame");
    if (!f || ev.source !== f.contentWindow || !ev.data || typeof ev.data !== "object") return;
    if (ev.data.type === "kids-scroll") kidsY = +ev.data.y || 0;
    if (ev.data.type === "gh-open" && /^kids-[a-z0-9-]+$/.test(ev.data.id || "") && byId[ev.data.id]) { kidsY = +ev.data.y || kidsY; goFull(byId[ev.data.id]); location.hash = "#/play/" + ev.data.id; }
  });
  function pageCategory(id) {
    if (id === "kids") { location.replace("#/kids"); return; }
    setTab("categories");
    const c = DB.categories.find((x) => x.id === id);
    if (!c) return pageNotFound();
    setTitle(c.name); setHead(c.name, true);
    const list = DB.games.filter((g) => g.category === id);
    view.innerHTML = (list.length ? grid(list, "big") : `<div class="empty">No games here yet.</div>`) + (id === "kids" ? "" : adSlot("home")) + footer();
  }
  function pageList(kind) {
    const isFavs = kind === "favorites";
    setTab(kind); setTitle(isFavs ? "Favorites" : "Recently played"); setHead(isFavs ? "FAVORITES" : "RECENT", false);
    const ids = isFavs ? favs() : recent();
    const list = ids.map((id) => byId[id]).filter(Boolean);
    view.innerHTML = (list.length ? grid(list, "big") : `<div class="empty">${isFavs ? "Tap the heart on any game to save it here." : "Games you play will show up here."}</div>`) + footer();
  }
  function pageSearch(q) {
    setTab("home"); setTitle("Search"); setHead("Search", true);
    const s = q.trim().toLowerCase();
    const list = DB.games.filter((g) => (g.title + " " + g.desc + " " + catName(g.category) + " " + (g.tags || []).join(" ")).toLowerCase().includes(s));
    view.innerHTML = `<h1>Results for “${esc(q)}”</h1>` + (list.length ? grid(list, "big") : `<div class="empty">No games found. Try another word.</div>`) + footer();
  }
  function pageNotFound() {
    setHead("GAMES", true);
    view.innerHTML = `<div class="empty">That page was not found. <a class="btn" href="#/">Go home</a></div>`;
  }

  const PAGES = {
    privacy: { t: "Privacy Policy", src: "pages/privacy.html" },
    terms: { t: "Terms of Use", src: "pages/terms.html" },
    dmca: { t: "Copyright / DMCA", src: "pages/dmca.html" }
  };
  async function pageStatic(name) {
    setTab("");
    setHead(name === "credits" ? "Game credits" : ((PAGES[name] || {}).t || "GAMES"), true);
    if (name === "credits") {
      setTitle("Game credits");
      view.innerHTML = `<div class="doc"><h1>Game credits</h1><p>Every game on GamingHub is either created by us or used under the license shown below.</p>` +
        DB.games.map((g) => `<p><b>${esc(g.title)}</b> — ${esc(g.author || "Unknown")} · License: ${esc(g.license)}${g.source ? ` · <a href="${esc(g.source)}" rel="noopener nofollow" target="_blank">source</a>` : ""}${g.attribution ? `<br><small>${esc(g.attribution)}</small>` : ""}</p>`).join("") + `</div>` + footer();
      return;
    }
    const p = PAGES[name]; if (!p) return pageNotFound();
    setTitle(p.t);
    try {
      const r = await fetch(p.src); let html = await r.text();
      const mail = (DB.site && DB.site.contact_email) || "(contact email not set yet)";
      html = html.replace(/\{\{CONTACT_EMAIL\}\}/g, esc(mail)).replace(/\{\{SITE_NAME\}\}/g, esc((DB.site && DB.site.name) || "GamingHub"));
      view.innerHTML = `<div class="doc">${html}</div>` + footer();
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
    else if (parts[0] === "favorites") pageList("favorites");
    else if (parts[0] === "recent") pageList("recent");
    else if (parts[0] === "play") pagePlay(parts[1]);
    else if (parts[0] === "search") pageSearch(new URLSearchParams(qs || "").get("q") || "");
    else if (parts[0] === "page") await pageStatic(parts[1]);
    else pageNotFound();
    fillAds();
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
    b.textContent = on ? "❤️" : "🤍"; b.setAttribute("aria-pressed", on);
    if (/^#\/favorites/.test(location.hash)) route();
  });

  // search box
  const q = $("#q"); let qTimer;
  q.addEventListener("input", () => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => {
      const v = q.value.trim();
      if (v) location.hash = "#/search?q=" + encodeURIComponent(v);
      else if (/^#\/search/.test(location.hash)) location.hash = "#/";
    }, 200);
  });

  // header back arrow
  $("#topBack").addEventListener("click", () => { if (history.length > 1) history.back(); else location.hash = "#/"; });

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
