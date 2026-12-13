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
  function thumb(g) {
    if (g.thumb && g.thumb.img) return `<div class="thumb"><img loading="lazy" alt="" src="${esc(g.thumb.img)}"></div>`;
    const t = g.thumb || {};
    return `<div class="thumb" style="background:linear-gradient(135deg,${esc(t.c1 || "#3b2f8f")},${esc(t.c2 || "#0e7490")})">${esc(t.emoji || "🎮")}</div>`;
  }
  function card(g) {
    const best = scores()[g.id];
    return `<a class="card" href="#/play/${esc(g.id)}" aria-label="Play ${esc(g.title)}">
      ${thumb(g)}
      ${best != null ? `<span class="best">★ ${esc(best)}</span>` : ""}
      <button class="fav" data-fav="${esc(g.id)}" aria-label="Favorite" aria-pressed="${isFav(g.id)}">${isFav(g.id) ? "❤️" : "🤍"}</button>
      <div class="meta"><div class="t">${esc(g.title)}</div><div class="c">${esc(catName(g.category))}</div></div>
    </a>`;
  }
  const grid = (list) => `<div class="grid">${list.map(card).join("")}</div>`;
  const chips = (active) => `<div class="chips"><a class="chip ${!active ? "on" : ""}" href="#/">All</a>` +
    DB.categories.map((c) => `<a class="chip ${active === c.id ? "on" : ""}" href="#/category/${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</a>`).join("") + `</div>`;
  const footer = () => `<footer class="site"><span>© ${new Date().getFullYear()} GamingHub</span>
    <a href="#/page/privacy">Privacy</a><a href="#/page/terms">Terms</a><a href="#/page/dmca">Copyright / DMCA</a><a href="#/page/credits">Game credits</a></footer>`;

  function setTab(name) {
    document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === name));
  }
  function setTitle(t) { document.title = t ? t + " — GamingHub" : "GamingHub — Free Games in Your Browser"; }

  // ───────── pages ─────────
  function pageHome() {
    setTab("home"); setTitle("");
    const rec = recent().map((id) => byId[id]).filter(Boolean).slice(0, 8);
    const pick = DB.games.length ? DB.games[Math.floor(Date.now() / 864e5) % DB.games.length] : null;
    let h = "";
    if (pick) {
      h += `<div class="hero"><div class="big">${esc((pick.thumb || {}).emoji || "🎮")}</div><div>
        <h1>${esc(pick.title)}</h1><p>${esc(pick.desc)}</p><a class="btn" href="#/play/${esc(pick.id)}">▶ Play now</a></div></div>`;
    }
    h += chips("");
    if (rec.length) h += `<h2>Continue playing <a href="#/recent">See all</a></h2>${grid(rec)}`;
    h += adSlot("home");
    DB.categories.forEach((c) => {
      const list = DB.games.filter((g) => g.category === c.id).slice(0, 8);
      if (list.length) h += `<h2>${esc(c.icon)} ${esc(c.name)} <a href="#/category/${esc(c.id)}">See all</a></h2>${grid(list)}`;
    });
    h += `<h2>All games (${DB.games.length})</h2>${grid(DB.games)}`;
    view.innerHTML = h + footer();
  }
  function pageCategories() {
    setTab("categories"); setTitle("Categories");
    view.innerHTML = `<h1>Categories</h1><div class="catgrid">` + DB.categories.map((c) => {
      const n = DB.games.filter((g) => g.category === c.id).length;
      return `<a class="cat" href="#/category/${esc(c.id)}"><i>${esc(c.icon)}</i><span>${esc(c.name)}<small>${n} game${n === 1 ? "" : "s"}</small></span></a>`;
    }).join("") + `</div>` + footer();
  }
  function pageCategory(id) {
    setTab("categories");
    const c = DB.categories.find((x) => x.id === id);
    if (!c) return pageNotFound();
    setTitle(c.name);
    const list = DB.games.filter((g) => g.category === id);
    view.innerHTML = chips(id) + `<h1>${esc(c.icon)} ${esc(c.name)}</h1>` + (list.length ? grid(list) : `<div class="empty">No games here yet.</div>`) + adSlot("home") + footer();
  }
  function pageList(kind) {
    const isFavs = kind === "favorites";
    setTab(kind); setTitle(isFavs ? "Favorites" : "Recently played");
    const ids = isFavs ? favs() : recent();
    const list = ids.map((id) => byId[id]).filter(Boolean);
    view.innerHTML = `<h1>${isFavs ? "❤️ Favorites" : "🕘 Recently played"}</h1>` +
      (list.length ? grid(list) : `<div class="empty">${isFavs ? "Tap the heart on any game to save it here." : "Games you play will show up here."}</div>`) + footer();
  }
  function pageSearch(q) {
    setTab("home"); setTitle("Search");
    const s = q.trim().toLowerCase();
    const list = DB.games.filter((g) => (g.title + " " + g.desc + " " + catName(g.category) + " " + (g.tags || []).join(" ")).toLowerCase().includes(s));
    view.innerHTML = `<h1>Results for “${esc(q)}”</h1>` + (list.length ? grid(list) : `<div class="empty">No games found. Try another word.</div>`) + footer();
  }
  function pageNotFound() {
    view.innerHTML = `<div class="empty">That page was not found. <a class="btn" href="#/">Go home</a></div>`;
  }

  const PAGES = {
    privacy: { t: "Privacy Policy", src: "pages/privacy.html" },
    terms: { t: "Terms of Use", src: "pages/terms.html" },
    dmca: { t: "Copyright / DMCA", src: "pages/dmca.html" }
  };
  async function pageStatic(name) {
    setTab("");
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

  // ───────── player ─────────
  let playerCleanup = null;
  function pagePlay(id) {
    const g = byId[id];
    if (!g) return pageNotFound();
    setTitle(g.title);
    pushRecent(id);
    document.body.classList.add("playing");
    const best = scores()[id];
    view.innerHTML = `<div class="player">
      <div class="pbar">
        <button class="ib" id="pBack" aria-label="Back">←</button>
        <div class="ttl">${esc(g.title)}</div>
        <div class="sc" id="pScore">${best != null ? "Best ★ " + esc(best) : ""}</div>
        <button class="ib" id="pFav" aria-label="Favorite">${isFav(id) ? "❤️" : "🤍"}</button>
        <button class="ib" id="pRestart" aria-label="Restart">↻</button>
        <button class="ib" id="pFull" aria-label="Fullscreen">⛶</button>
      </div>
      <div class="stage" id="stage">
        <div class="loading" id="pLoad"><div class="spin"></div><div>Loading ${esc(g.title)}…</div></div>
      </div></div>`;
    const load = $("#pLoad"), stage = $("#stage");
    const done = () => load.classList.add("hide");
    // Build the iframe in code with src set BEFORE it is added, so the browser's
    // early "blank page loaded" event can't hide the loading screen too soon.
    const frame = document.createElement("iframe");
    frame.id = "pFrame"; frame.title = g.title;
    frame.setAttribute("allow", "autoplay; fullscreen; gamepad");
    frame.setAttribute("allowfullscreen", "");
    frame.setAttribute("sandbox", "allow-scripts allow-pointer-lock allow-popups");
    frame.addEventListener("load", () => setTimeout(done, 250));
    frame.src = "games/" + encodeURIComponent(id) + "/index.html";
    stage.appendChild(frame);
    const failTimer = setTimeout(done, 8000);

    const onMsg = (ev) => {
      if (ev.source !== frame.contentWindow || !ev.data || typeof ev.data !== "object") return;
      if (ev.data.type === "gh-ready") done();
      if (ev.data.type === "gh-score") {
        if (saveScore(id, ev.data.value)) $("#pScore").textContent = "Best ★ " + ev.data.value;
      }
    };
    window.addEventListener("message", onMsg);

    $("#pBack").onclick = () => { if (history.length > 1) history.back(); else location.hash = "#/"; };
    $("#pFav").onclick = (e) => { e.currentTarget.textContent = toggleFav(id) ? "❤️" : "🤍"; };
    $("#pRestart").onclick = () => { load.classList.remove("hide"); frame.src = frame.src; };
    $("#pFull").onclick = async () => {
      try {
        if (document.fullscreenElement) { await document.exitFullscreen(); return; }
        const el = document.documentElement;
        await (el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen());
        if (g.orientation && screen.orientation && screen.orientation.lock) { try { await screen.orientation.lock(g.orientation); } catch (e) { /* not supported */ } }
      } catch (e) { /* iOS Safari: fullscreen unsupported → use Add to Home Screen */ }
    };
    playerCleanup = () => {
      clearTimeout(failTimer); window.removeEventListener("message", onMsg);
      document.body.classList.remove("playing");
      try { if (document.fullscreenElement) document.exitFullscreen(); if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* ignore */ }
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
    else if (parts[0] === "category") pageCategory(parts[1]);
    else if (parts[0] === "favorites") pageList("favorites");
    else if (parts[0] === "recent") pageList("recent");
    else if (parts[0] === "play") pagePlay(parts[1]);
    else if (parts[0] === "search") pageSearch(new URLSearchParams(qs || "").get("q") || "");
    else if (parts[0] === "page") await pageStatic(parts[1]);
    else pageNotFound();
    fillAds();
  }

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
