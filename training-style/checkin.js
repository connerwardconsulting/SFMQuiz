/* SFM Training Style check-in: screens, history on the device, sending. */
(function () {
  "use strict";
  function addSkins(bar) {
    var w = document.createElement("span"); w.className = "skins";
    w.innerHTML = '<button data-s="app">Dark</button><button data-s="spa">Light</button>';
    var mark = function () { w.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(document.documentElement.getAttribute("data-skin") === b.dataset.s)); }); };
    w.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b && window.TS_setSkin) { TS_setSkin(b.dataset.s); mark(); } });
    bar.appendChild(w); mark();
  }
  var CFG = window.TS_CONFIG || {}, C = window.TSC;
  var qs = new URLSearchParams(location.search);
  var PREVIEW = !!CFG.preview || qs.get("preview") === "1";
  var PKEY = "sfm_ts_profile", HKEY = "sfm_ts_checkins", MEMBER_KEY = "sfm_beta_member", OUTBOX = "sfm_ts_outbox";
  var $ = function (id) { return document.getElementById(id); };
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* Profile: from the link (?b=) on any device, else what this device saved when the profile was taken. */
  var fromLink = qs.get("b") ? C.decodeProfile(qs.get("b")) : null;
  if (fromLink) save(PKEY, fromLink);
  var profile = fromLink || load(PKEY, null);
  var member = load(MEMBER_KEY, {}) || {};
  if (qs.get("n")) member.name = qs.get("n");
  if (qs.get("e")) member.email = String(qs.get("e")).trim().toLowerCase();
  if (qs.get("m")) member.token = qs.get("m");
  if (!member.session) member.session = "s_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  save(MEMBER_KEY, member);
  var studio = (qs.get("s") || CFG.defaultStudio || "rsf").toLowerCase();
  var hist = load(HKEY, []), cur = { a: {} };

  function show(id) { document.querySelectorAll(".screen").forEach(function (s) { s.classList.remove("on"); }); $(id).classList.add("on"); window.scrollTo(0, 0); }
  function pending() { var l = hist[hist.length - 1]; return l && l.after == null && !l.skipAfter && Date.now() - l.at < 12 * 3600e3 ? l : null; }

  /* ---- home ---- */
  function home() {
    $("hStyle").textContent = profile ? "Your style: " + profile.name.replace("The ", "") + (profile.secondStrong ? ", with " + profile.secondName + " side" : "") : "";
    if (!profile) { $("hProfile").hidden = false; $("hLede").textContent = "Six quick taps. Take your Training Style profile first and the check-in coaches you in your own style."; }
    var p = pending();
    if (p) return after(p);
    show("c-home");
  }

  /* ---- check-in ---- */
  function scaleHtml(key, v, lo, hi) {
    return '<div class="scale">' + [1, 2, 3, 4, 5].map(function (n) {
      return '<button class="pt' + (v === n ? " sel" : "") + '" data-k="' + key + '" data-n="' + n + '" aria-pressed="' + (v === n) + '">' + n + '</button>'; }).join("") +
      '</div><div class="ends"><span>' + esc(lo) + '</span><span>' + esc(hi) + '</span></div>';
  }
  var ORD = ["1st", "2nd"];
  function renderCi() {
    var a = cur.a, ord = Array.isArray(a.barrier) ? a.barrier : [];
    $("ciItems").innerHTML = C.ITEMS.map(function (q) {
      return '<div class="item" id="ci_' + q.key + '"><div class="it">' + esc(q.text) + '</div>' + scaleHtml(q.key, a[q.key], q.lo, q.hi) + '</div>';
    }).join("") + '<div class="item" id="ci_barrier"><div class="it">Anything in the way today?</div><div class="is">Tap the biggest first, then a second if there is one.</div><div class="opts">' +
      C.BARRIERS.map(function (o) { var pos = ord.indexOf(o[0]);
        return '<button class="opt rank' + (pos >= 0 ? " sel" : "") + '" data-b="' + o[0] + '" aria-pressed="' + (pos >= 0) + '"><span class="dot">' + (pos >= 0 ? ORD[pos] : "") + '</span><span>' + esc(o[1]) + '</span></button>'; }).join("") + '</div></div>';
    $("ciItems").querySelectorAll("[data-k]").forEach(function (b) { b.addEventListener("click", function () { var y = scrollY; a[b.dataset.k] = +b.dataset.n; renderCi(); scrollTo(0, y); }); });
    $("ciItems").querySelectorAll("[data-b]").forEach(function (b) { b.addEventListener("click", function () {
      var v = b.dataset.b, o = (a.barrier || []).slice(), at = o.indexOf(v), y = scrollY;
      if (v === "none") o = at >= 0 ? [] : ["none"]; else { o = o.filter(function (x) { return x !== "none"; }); if (at >= 0) o.splice(at, 1); else if (o.length < 2) o.push(v); else o[1] = v; }
      a.barrier = o; renderCi(); scrollTo(0, y); }); });
  }
  function ciNext() {
    var miss = C.ITEMS.filter(function (q) { return typeof cur.a[q.key] !== "number"; });
    if (miss.length) { $("ciErr").textContent = miss.length === 1 ? "One still needs a tap." : miss.length + " still need a tap."; $("ci_" + miss[0].key).scrollIntoView({ block: "center" }); return; }
    if (!(cur.a.barrier || []).length) cur.a.barrier = ["none"];
    today();
  }

  /* ---- today ---- */
  function today() {
    var pl = C.plan(cur.a, profile || {}, hist);
    cur.plan = pl;
    $("tStyle").textContent = "Daily check-in";
    $("tHead").textContent = pl.headline;
    var pos = function (v) { return Math.max(3, Math.min(97, v)); };
    $("tGauge").innerHTML = '<div class="g-track"><span class="g-base" style="left:' + pos(pl.baseline) + '%"></span><span class="g-lab" style="left:' + pos(pl.baseline) + '%">' +
      (pl.startingBaseline ? "Starting line" : "Your usual") + '</span><span class="g-today" style="left:' + pos(pl.readiness) + '%"></span></div><div class="g-ends"><span>Low</span><span>Ready</span></div>';
    $("tLede").textContent = "Today " + pl.readiness + " out of 100" + (pl.startingBaseline ? ". Your usual takes shape after 3 check-ins." : ", against your usual " + pl.baseline + ".");
    $("tCmpH").textContent = pl.startingBaseline ? "Today" : "Today against your usual";
    $("tCompare").innerHTML = pl.compare.map(function (c) {
      var d = c.base == null ? null : c.today - c.base, cls = d == null || Math.abs(d) < 0.5 ? "" : d > 0 ? "up" : "dn";
      return '<div class="cmp"><span>' + esc(c.label) + '</span><span class="ct"><i style="width:' + ((c.today - 1) / 4 * 100) + '%"></i>' +
        (c.base == null ? "" : '<b style="left:' + ((c.base - 1) / 4 * 100) + '%"></b>') + '</span><span class="cn ' + cls + '">' + c.today + (c.base == null ? "" : " / " + c.base) + '</span></div>';
    }).join("") + '<div class="legend2"><span>Today</span>' + (pl.startingBaseline ? "" : '<span class="b">Your usual</span>') + '</div>';
    $("tMoves").innerHTML = pl.moves.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("");
    $("tWordsB").hidden = !pl.words.length;
    $("tWords").innerHTML = pl.words.map(function (w) { return "<dt>" + esc(w[0]) + "</dt><dd>" + esc(w[1]) + "</dd>"; }).join("");
    $("tOpts").innerHTML = ["full", "min", "recover"].map(function (k) {
      var o = pl.options[k];
      return '<button class="opt" data-o="' + k + '"><span class="dot"></span><span>' + esc(o.label) + (pl.recommend === k ? ' <span class="tag">Suggested</span>' : "") + '<small>' + esc(o.sub) + '</small></span></button>';
    }).join("");
    $("tChosen").textContent = "";
    $("tOpts").querySelectorAll("[data-o]").forEach(function (b) { b.addEventListener("click", function () { choose(b.dataset.o); }); });
    proofAndChart(pl.proof);
    show("c-today"); syncState();
  }
  function choose(k) {
    $("tOpts").querySelectorAll(".opt").forEach(function (b) { b.classList.toggle("sel", b.dataset.o === k); b.setAttribute("aria-pressed", b.dataset.o === k); });
    var pl = cur.plan, entry = { at: Date.now(), a: cur.a, readiness: pl.readiness, baseline: pl.startingBaseline ? null : pl.baseline, choice: k, recommend: pl.recommend };
    if (cur.saved) { hist[hist.length - 1].choice = k; } else { hist.push(entry); cur.saved = true; }
    hist = hist.slice(-200); save(HKEY, hist);
    $("tChosen").textContent = { full: "Go get it.", min: "Ten minutes. Then decide.", recover: "Recovery it is." }[k] + " Open this page after your session and tap how you feel.";
    send(hist[hist.length - 1], "checkin");
  }
  function proofAndChart(lines) {
    $("tProofB").hidden = !lines.length && hist.length < 2;
    $("tProof").innerHTML = lines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("");
    var h = hist.slice(-14), el = $("tChart");
    if (h.length < 2) { el.style.display = "none"; return; }
    el.style.display = "";
    var draw = function () {
      var W = el.clientWidth, H = el.clientHeight, pad = 14, x = function (i) { return pad + i * (W - 2 * pad) / Math.max(1, h.length - 1); }, y = function (v) { return H - pad - v / 100 * (H - 2 * pad); };
      var line = h.map(function (e, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(e.readiness).toFixed(1); }).join(" ");
      var base = h.map(function (e, i) { return e.baseline == null ? "" : (i && h[i - 1].baseline != null ? "L" : "M") + x(i).toFixed(1) + " " + y(e.baseline).toFixed(1); }).join(" ");
      var dots = h.map(function (e, i) { return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(e.readiness).toFixed(1) + '" r="4.5" style="fill:var(--orange)"/>' +
        (typeof e.after === "number" ? '<circle cx="' + x(i).toFixed(1) + '" cy="' + y((e.after - 1) / 4 * 100).toFixed(1) + '" r="4.5" style="fill:var(--good,#5fd39a)"/>' : ""); }).join("");
      el.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Readiness at each of your last ' + h.length + ' check-ins"><path d="' + base + '" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="2" stroke-dasharray="5 5"/>' +
        '<path d="' + line + '" fill="none" style="stroke:var(--orange)" stroke-width="2.5"/>' + dots + '</svg>';
    };
    if (window.__tsRO) window.__tsRO.disconnect();
    window.__tsRO = new ResizeObserver(draw); window.__tsRO.observe(el);
    if (!$("tLegend")) el.insertAdjacentHTML("afterend", '<div class="legend2" id="tLegend"><span>Before</span><span class="a">After your session</span><span class="b">Your usual</span></div>');
  }

  /* ---- after the session ---- */
  var aState = {};
  function after(p) {
    aState = { entry: p };
    $("aBefore").textContent = "You walked in at " + p.a.feel + " out of 5.";
    var paint = function () {
      $("aScale").innerHTML = [1, 2, 3, 4, 5].map(function (n) { return '<button class="pt' + (aState.v === n ? " sel" : "") + '" data-n="' + n + '">' + n + '</button>'; }).join("");
      $("aDid").innerHTML = [["yes", "I trained"], ["recover", "I did recovery instead"], ["no", "I didn't make it today"]].map(function (o) {
        return '<button class="opt' + (aState.did === o[0] ? " sel" : "") + '" data-d="' + o[0] + '"><span class="dot"></span><span>' + o[1] + '</span></button>'; }).join("");
      $("aScale").querySelectorAll("[data-n]").forEach(function (b) { b.addEventListener("click", function () { aState.v = +b.dataset.n; paint(); }); });
      $("aDid").querySelectorAll("[data-d]").forEach(function (b) { b.addEventListener("click", function () { aState.did = b.dataset.d; paint(); }); });
    };
    paint(); show("c-after");
  }
  function saveAfter() {
    if (!aState.did) { $("aErr").textContent = "Tap what you did."; return; }
    if (aState.did !== "no" && !aState.v) { $("aErr").textContent = "Tap how you feel now."; return; }
    var e = aState.entry; e.trained = aState.did; if (aState.v) e.after = aState.v; save(HKEY, hist);
    send(e, "after");
    cur = { a: e.a, saved: true, plan: C.plan(e.a, profile || {}, hist.slice(0, -1)) };
    today();
    var lf = C.lift(e);
    $("tHead").textContent = e.trained === "no" ? "Thanks for checking in." : lf > 0 ? "You came in at " + e.a.feel + " and left at " + e.after + "." : "Session done.";
    $("tChosen").textContent = e.trained === "no" ? "Tomorrow is a fresh start. Book your next session now so it's on the calendar." : "Logged. That's one more in the bank.";
    $("tOpts").querySelectorAll(".opt").forEach(function (b) { b.classList.toggle("sel", b.dataset.o === e.choice); });
    proofAndChart(C.proof(hist));
  }

  /* ---- sending: rows only, no team email, unless three low check-ins in a row ---- */
  function send(e, phase) {
    if (PREVIEW || !CFG.endpoint) return syncState();
    var low = C.dip(hist), body = {
      t: member.token || null, session: member.session, member: member.name || "", email: member.email || "", cohort: qs.get("c") || "member",
      variant: "training-style-checkin", studio: studio, src: "checkin", status: low && phase === "checkin" ? "complete" : "checkin-" + phase,
      quizVersion: C.VERSION, answers: Object.assign({}, e.a, { choice: e.choice, recommend: e.recommend, trained: e.trained || null, after: e.after == null ? null : e.after }),
      scores: { ci_readiness: e.readiness, ci_baseline: e.baseline, ci_delta: e.baseline == null ? null : e.readiness - e.baseline, ci_lift: C.lift(e), ci_style: profile ? profile.name : null },
      staffFlags: low ? ["CHECKIN_DIP: three check-ins in a row below their usual; reach out personally"] : [],
      teamSummary: low ? ["Check-in: three in a row below their usual (latest " + e.readiness + " vs usual " + e.baseline + "). In the way: " + (e.a.barrier || []).join(", ")] : [],
      headline: "Check-in " + e.readiness + "/100", insights: [], startedAt: new Date(e.at).toISOString(), updatedAt: new Date().toISOString()
    };
    var box = load(OUTBOX, []); box.push({ id: "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), body: body }); save(OUTBOX, box.slice(-40)); flush();
  }
  var sending = 0;
  function flush() {
    if (PREVIEW || !CFG.endpoint) return;
    load(OUTBOX, []).forEach(function (item) {
      sending++; syncState();
      fetch(CFG.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item.body), keepalive: true, mode: "cors" })
        .then(function (r) { return r.ok ? r.text() : ""; })
        .then(function (t) { if (/success/i.test(t)) save(OUTBOX, load(OUTBOX, []).filter(function (x) { return x.id !== item.id; })); })
        .catch(function () {}).then(function () { sending--; syncState(); });
    });
  }
  function syncState() {
    var el = $("sync"); if (!el) return;
    if (PREVIEW || !CFG.endpoint) { el.textContent = "Preview: check-ins stay on this device."; return; }
    var n = load(OUTBOX, []).length; el.className = "sync" + (n && !sending ? " warn" : "");
    el.textContent = sending ? "Saving..." : n ? "Saved on this device. It will send when you're back online." : "Saved. Your trainer can see your check-ins.";
  }

  $("hStart").addEventListener("click", function () { cur = { a: {} }; renderCi(); show("c-q"); });
  $("qBack").addEventListener("click", function () { show("c-home"); });
  $("ciNext").addEventListener("click", ciNext);
  $("aSave").addEventListener("click", saveAfter);
  $("aLater").addEventListener("click", function () { var p = pending(); if (p) { p.skipAfter = Date.now() - p.at > 3 * 3600e3; save(HKEY, hist); } show("c-home"); });
  $("tDone").addEventListener("click", function (ev) { ev.preventDefault(); cur = { a: {} }; show("c-home"); });
  window.addEventListener("online", flush);
  if (PREVIEW) { var pv = document.createElement("div"); pv.className = "preview"; pv.innerHTML = 'Preview. Nothing is sent. <a href="index.html" style="color:inherit;text-decoration:underline">Profile</a>'; document.body.appendChild(pv); addSkins(pv); }
  home(); flush();
})();
