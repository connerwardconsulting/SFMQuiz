/* Two modes, picked before the page paints.
   Dark  = "app" skin: Longevity meets technology.
   Light = "spa" skin: Longevity meets tranquility.
   Order: ?skin=dark|light|app|spa, then the member's saved choice, then config (default "auto" = follow the phone's setting).
   ?app=1 marks the page as opened inside the member app. */
(function () {
  var qs = new URLSearchParams(location.search), d = document.documentElement;
  var ALIAS = { app: "app", spa: "spa", dark: "app", light: "spa" };
  var TAG = { app: "Longevity meets technology", spa: "Longevity meets tranquility" };
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  var system = function () { return mq && !mq.matches ? "spa" : "app"; };
  var saved = null; try { saved = ALIAS[localStorage.getItem("sfm_ts_skin")] || null; } catch (e) {}
  var asked = ALIAS[qs.get("skin")] || null;
  if (asked) { try { localStorage.setItem("sfm_ts_skin", asked); } catch (e) {} saved = asked; }
  var cfg = window.TS_CONFIG && ALIAS[TS_CONFIG.skin];
  function apply(v) {
    d.setAttribute("data-skin", v);
    d.setAttribute("data-mode", v === "spa" ? "light" : "dark");
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", v === "spa" ? "#f6f1ea" : "#0f0f11");
  }
  apply(saved || cfg || system());
  if (mq && !saved && !cfg) {
    var follow = function () { if (!localStorage.getItem("sfm_ts_skin")) apply(system()); };
    mq.addEventListener ? mq.addEventListener("change", follow) : mq.addListener(follow);
  }
  if (qs.get("app") === "1" || (window.TS_CONFIG && TS_CONFIG.embedded)) d.setAttribute("data-embed", "1");
  window.TS_TAGLINE = TAG;
  window.TS_setSkin = function (v) { v = ALIAS[v]; if (!v) return; try { localStorage.setItem("sfm_ts_skin", v); } catch (e) {} apply(v); };
})();
