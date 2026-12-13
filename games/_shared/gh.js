/* GamingHub game helper. Games run in a sandbox and talk to the app through this. */
window.GH = {
  ready: function () { try { parent.postMessage({ type: "gh-ready" }, "*"); } catch (e) {} },
  score: function (v) { try { parent.postMessage({ type: "gh-score", value: v }, "*"); } catch (e) {} },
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
