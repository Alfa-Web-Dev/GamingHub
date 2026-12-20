/* GamingHub real-sound layer. Plays recorded CC0 samples (games/_shared/audio/*.mp3, see docs/SOURCES.md) and background music.
   RS.preload(["boing","coin"]) · RS.play("boing",{v:1,r:1,j:.05,pan:0}) → true if a real sample was played
   RS.wrap(sfxObject,{boing:"boing",moo:{n:"moo",r:.6}}) swaps an object's synth functions for samples (the old function stays as fallback)
   RS.music("happy",.35) · RS.loop("beam",.5) → {set(v,r),stop()} · RS.button() adds a small sound on/off button */
(function () {
  var BASE = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^/]*$/, "") : "../_shared/") + "audio/";
  var AC = null, master = null, man = null, manP = null, bufs = {}, want = {}, muted = false, mus = null, musName = "", musVol = .35, unlocked = false;
  function ctx() {
    if (!AC) { try { var C = window.AudioContext || window.webkitAudioContext; AC = new C(); master = AC.createGain(); master.gain.value = .9; var cp = AC.createDynamicsCompressor(); cp.threshold.value = -10; cp.ratio.value = 4; master.connect(cp); cp.connect(AC.destination); } catch (e) { AC = null; } }
    return AC;
  }
  function manifest(cb) {
    if (man) return cb(man);
    if (!manP) manP = fetch(BASE + "manifest.json").then(function (r) { return r.json(); }).then(function (j) { man = j; return j; }).catch(function () { man = { sfx: {}, music: {} }; return man; });
    manP.then(cb);
  }
  function loadOne(key) {
    if (bufs[key] !== undefined || !ctx()) return; bufs[key] = null;
    fetch(BASE + key + ".mp3").then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
      AC.decodeAudioData(ab, function (b) { bufs[key] = b; }, function () { bufs[key] = false; });
    }).catch(function () { bufs[key] = false; });
  }
  function preload(names) {
    manifest(function (m) { names.forEach(function (n) { var c = m.sfx[n] || 0; want[n] = c; for (var i = 1; i <= c; i++) loadOne(n + i); }); });
  }
  function pickBuf(name) {
    var c = want[name]; if (!c) { if (man && man.sfx[name]) { want[name] = man.sfx[name]; preload([name]); } return null; }
    var tries = c, i = 1 + Math.floor(Math.random() * c);
    while (tries--) { var b = bufs[name + i]; if (b) return b; i = i % c + 1; }
    return null;
  }
  function play(name, o) {
    if (muted) return true; o = o || {};
    var a = ctx(); if (!a) return false; var b = pickBuf(name); if (!b) return false;
    if (a.state === "suspended") a.resume();
    var s = a.createBufferSource(), g = a.createGain(), j = o.j == null ? .05 : o.j;
    s.buffer = b; s.playbackRate.value = (o.r || 1) * (1 + (Math.random() * 2 - 1) * j); g.gain.value = (o.v == null ? 1 : o.v);
    var out = g;
    if (o.pan && a.createStereoPanner) { var p = a.createStereoPanner(); p.pan.value = o.pan; g.connect(p); out = p; }
    s.connect(g); out.connect(master); s.start(0); return true;
  }
  function loop(name, v) {
    var h = { g: null, s: null, stopped: false }, k = 0;
    function go() {
      if (h.stopped) return; var a = ctx(), b = pickBuf(name);
      if (!a || !b) { if (k++ < 60) setTimeout(go, 250); return; }
      var s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; g.gain.value = muted ? 0 : (v == null ? .5 : v); s.connect(g); g.connect(master); s.start(0); h.s = s; h.g = g; h.v = v == null ? .5 : v;
    }
    preload([name]); go();
    h.set = function (vol, rate) { if (h.g) { h.v = vol; h.g.gain.setTargetAtTime(muted ? 0 : vol, AC.currentTime, .05); if (rate && h.s) h.s.playbackRate.setTargetAtTime(rate, AC.currentTime, .08); } };
    h.stop = function () { h.stopped = true; try { if (h.s) h.s.stop(); } catch (e) {} };
    return h;
  }
  function music(name, vol) {
    musName = name; musVol = vol == null ? .35 : vol;
    if (mus) { try { mus.pause(); } catch (e) {} mus = null; }
    mus = new Audio(BASE + "music/" + name + ".mp3"); mus.loop = true; mus.preload = "auto"; mus.volume = muted ? 0 : musVol;
    tryMusic();
  }
  function tryMusic() { if (!mus || document.hidden) return; var p = mus.play(); if (p && p.catch) p.catch(function () {}); }
  function duck(v) { if (mus) mus.volume = muted ? 0 : musVol * (v == null ? 1 : v); }
  function stopMusic() { if (mus) { try { mus.pause(); } catch (e) {} } }
  function unlock() {
    if (unlocked) return; unlocked = true; var a = ctx(); if (a && a.state === "suspended") a.resume(); tryMusic();
  }
  ["pointerdown", "touchstart", "keydown", "click"].forEach(function (ev) { addEventListener(ev, function () { if (!unlocked) unlock(); else { if (AC && AC.state === "suspended") AC.resume(); if (mus && mus.paused) tryMusic(); } }, true); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { if (mus) mus.pause(); if (AC && AC.suspend) AC.suspend(); } else { if (AC && AC.resume) AC.resume(); tryMusic(); } });
  function setMuted(m) { muted = !!m; if (mus) mus.volume = muted ? 0 : musVol; var b = document.getElementById("rsBtn"); if (b) b.classList.toggle("off", muted); }
  function button() {
    if (document.getElementById("rsBtn")) return;
    var st = document.createElement("style");
    st.textContent = "#rsBtn{position:fixed;left:calc(8px + env(safe-area-inset-left));top:calc(54px + env(safe-area-inset-top));width:32px;height:32px;border-radius:50%;border:0;padding:0;background:rgba(0,0,0,.38);z-index:6;display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation;opacity:.8}#rsBtn svg{width:20px;height:20px;fill:none;stroke:#fff;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}#rsBtn .x{display:none}#rsBtn.off .w{display:none}#rsBtn.off .x{display:block}";
    document.head.appendChild(st);
    var b = document.createElement("button"); b.id = "rsBtn"; b.setAttribute("aria-label", "Sound on or off");
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="w" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/><path class="x" d="M17 9l5 6M22 9l-5 6"/></svg>';
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); }, true);
    b.addEventListener("click", function (e) { e.stopPropagation(); setMuted(!muted); }); document.body.appendChild(b);
  }

  /* drop-in for the old synth tone()/noise(): maps each call onto a recorded sample (never a beep) */
  function tone(f, d, type, v, slide) {
    f = f || 440; d = d || .1; v = v == null ? .06 : v; slide = slide || 0; var g = Math.min(1, v * 14);
    if (type === "sawtooth" && f <= 140 && d >= .25) return play("hurt", { v: g });
    if (type === "sawtooth" && (slide < 0 || f <= 260) && d >= .4) return play("fail", { v: g * .8 });
    if (type === "sawtooth") return play("boom", { v: g * .7 });
    if (f >= 600) return play("coin", { v: g, r: Math.max(.7, Math.min(1.8, f / 900)) });
    if (d <= .1) return play("click", { v: g, r: 1 + (f - 400) / 2000 });
    if (type === "square" && f < 200) return play("thud", { v: g });
    return play("bump", { v: g, r: .8 + f / 1500 });
  }
  function noise(d, v) { return play("whoosh", { v: Math.min(1, (v == null ? .2 : v) * 2), r: d > .2 ? .8 : 1.3 }); }
  function engine() { var h = loop("engine", .3); return { set: function (t) { h.set(.3 + .25 * t, .75 + t * 1.1); }, stop: function () { h.stop(); } }; }
  /* swap synth functions of an object for recorded samples; the old function is the fallback until the sample is loaded */
  function wrap(obj, map) {
    var names = []; Object.keys(map).forEach(function (k) { var m = map[k]; names.push(typeof m === "string" ? m : m.n); }); preload(names);
    Object.keys(map).forEach(function (k) {
      var m = map[k], o = typeof m === "string" ? { n: m } : m, orig = obj[k];
      obj[k] = function () { if (!play(o.n, o)) { if (orig) return orig.apply(obj, arguments); } };
    });
  }
  window.RS = { preload: preload, play: play, loop: loop, music: music, duck: duck, stopMusic: stopMusic, wrap: wrap, engine: engine, tone: tone, noise: noise, button: button, mute: setMuted, get muted() { return muted; }, ctx: ctx };
})();
