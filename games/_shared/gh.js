/* GamingHub game helper. Games run in a sandbox and talk to the app through this. */
window.GH = {
  ready: function () { try { parent.postMessage({ type: "gh-ready" }, "*"); } catch (e) {} },
  score: function (v) { try { parent.postMessage({ type: "gh-score", value: v }, "*"); } catch (e) {} },
  // One save slot per game, kept by the app. load(cb) calls cb(data|null).
  save: function (data) { try { parent.postMessage({ type: "gh-save", data: data }, "*"); } catch (e) {} },
  load: function (cb) {
    var done = false, h = function (ev) { if (ev.data && ev.data.type === "gh-loaded" && !done) { done = true; removeEventListener("message", h); cb(ev.data.data || null); } };
    addEventListener("message", h); try { parent.postMessage({ type: "gh-load" }, "*"); } catch (e) {}
    setTimeout(function () { if (!done) { done = true; removeEventListener("message", h); cb(null); } }, 700);
  },
  // Size a canvas to its box at the device pixel ratio; calls cb(w,h) in CSS pixels.
  fit: function (cv, cb) {
    function go() {
      var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
      var c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); cb(r.width, r.height);
    }
    window.addEventListener("resize", go); go();
  }
};
