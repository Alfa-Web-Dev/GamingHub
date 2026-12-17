/* GamingHub kids-game storage shim. Games run in a sandbox with no storage of their own, so
   localStorage/sessionStorage are replaced by an object that is pre-filled by the app (via window.name)
   and written back with GH.save. Original code © GamingHub. */
(function () {
  var d = {};
  try { if (typeof name === "string" && name.indexOf("ghsave:") === 0) d = JSON.parse(name.slice(7)) || {}; window.name = ""; } catch (e) { d = {}; }
  var t = 0;
  function flush() { clearTimeout(t); t = setTimeout(function () { try { window.GH && GH.save({ ls: d }); } catch (e) {} }, 400); }
  function make(persist) {
    var m = persist ? d : {};
    var api = {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? String(m[k]) : null; },
      setItem: function (k, v) { m[String(k)] = String(v); if (persist) flush(); },
      removeItem: function (k) { delete m[k]; if (persist) flush(); },
      clear: function () { for (var k in m) delete m[k]; if (persist) flush(); },
      key: function (i) { return Object.keys(m)[i] || null; }
    };
    Object.defineProperty(api, "length", { get: function () { return Object.keys(m).length; } });
    return api;
  }
  try { Object.defineProperty(window, "localStorage", { value: make(true), configurable: true }); } catch (e) {}
  try { Object.defineProperty(window, "sessionStorage", { value: make(false), configurable: true }); } catch (e) {}
  addEventListener("pagehide", function () { try { GH.save({ ls: d }); } catch (e) {} });
})();
