/* SFM Training Style: screens, saving, sending, member report, trainer brief. */
(function () {
  "use strict";
  function addSkins(bar) {
    var w = document.createElement("span"); w.className = "skins";
    w.innerHTML = '<button data-s="app">Dark</button><button data-s="spa">Light</button>';
    var mark = function () { w.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(document.documentElement.getAttribute("data-skin") === b.dataset.s)); }); };
    w.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b && window.TS_setSkin) { TS_setSkin(b.dataset.s); mark(); } });
    bar.appendChild(w); mark();
  }
  var CFG = window.TS_CONFIG || {}, TS = window.TS;
  var qs = new URLSearchParams(location.search);
  var PREVIEW = !!CFG.preview || qs.get("preview") === "1", STAFF = qs.get("staff") === "1" || location.hash === "#staff";
  var KEY = "sfm_ts_v2", MEMBER_KEY = "sfm_beta_member", OUTBOX = "sfm_ts_outbox";
  var $ = function (id) { return document.getElementById(id); };

  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function validEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || "").trim()); }

  var member = load(MEMBER_KEY, {}) || {};
  if (qs.get("n")) member.name = qs.get("n");
  if (qs.get("e")) member.email = qs.get("e");
  if (qs.get("k")) member.token = qs.get("k");
  if (member.email) member.email = String(member.email).trim().toLowerCase();
  if (!member.session) member.session = "s_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  save(MEMBER_KEY, member);
  var studio = (qs.get("s") || CFG.defaultStudio || "rsf").toLowerCase();
  /* ---- answers already on file ----
     Shared questions use the quiz hub's keys. An answer on file and still fresh fills in and is shown as
     "From your earlier answers" with a Change button. Sources, newest answer wins:
       1. the quiz hub's saved profile on this device (sfm_profile_v2: { f: { key: { v, at } } })
       2. ?pf= on the link: base64url JSON { key: value } or { key: { v, at } } (the journey email can carry it)
       3. CFG.sharedEndpoint: GET ?k=<member link token> (sent as t=) returns { key: { v, at } } (Supabase training_style.shared_answers)
     Context keys (why_now, first90, still_doing, goal_primary, start_point...) are read for the results and never asked. */
  var PROFILE_KEY = "sfm_profile_v2";
  var SHARED = {};
  function takeShared(map) {
    Object.keys(map || {}).forEach(function (k) {
      var x = map[k], rec = x && typeof x === "object" && !Array.isArray(x) && "v" in x ? x : { v: x, at: new Date(0).toISOString() };
      if (rec.v == null || rec.v === "" || (Array.isArray(rec.v) && !rec.v.length)) return;
      if (!SHARED[k] || Date.parse(rec.at || 0) >= Date.parse(SHARED[k].at || 0)) SHARED[k] = { v: rec.v, at: rec.at || new Date(0).toISOString() };
    });
  }
  try { var hubProfile = JSON.parse(localStorage.getItem(PROFILE_KEY)); if (hubProfile && hubProfile.f) takeShared(hubProfile.f); } catch (e) {}
  try {
    if (qs.get("pf")) { var b64 = qs.get("pf").replace(/-/g, "+").replace(/_/g, "/"); takeShared(JSON.parse(decodeURIComponent(escape(atob(b64))))); }
  } catch (e) {}
  if (window.TS_SHARED) takeShared(window.TS_SHARED);
  function isFresh(k, days) {
    var x = SHARED[k]; if (!x) return false; if (!days) return true;
    var at = Date.parse(x.at); return !at || (Date.now() - at) < days * 864e5;
  }
  function context() {
    var c = {}; Object.keys(TS.CONTEXT).forEach(function (k) { if (SHARED[k]) c[k] = SHARED[k].v; });
    if (!c.name && member.name) c.name = member.name;
    c._onFile = Object.keys(st.given || {});
    return c;
  }
  /* Fill in every shared question that has a fresh answer on file. Runs once per attempt, before the first screen. */
  function prefill() {
    if (st.prefilled) return;
    st.onFile = {}; st.given = {}; st.prefilled = true;
    TS.ITEMS.forEach(function (q) {
      if (!q.shared || !isFresh(q.key, q.fresh)) return;
      var v = SHARED[q.key].v;
      if (q.type === "multi") {
        var ok = q.opts.map(function (o) { return o[0]; }); v = (Array.isArray(v) ? v : [v]).filter(function (x) { return ok.indexOf(x) >= 0; });
        if (!v.length) return;
      } else if (!q.opts.some(function (o) { return o[0] === v; })) return;
      st.a[q.key] = v; st.onFile[q.key] = true; st.given[q.key] = v;
    });
    if (!member.name && SHARED.name) { member.name = SHARED.name.v; save(MEMBER_KEY, member); }
    if (!member.email && SHARED.email) { member.email = String(SHARED.email.v).trim().toLowerCase(); save(MEMBER_KEY, member); }
    save(KEY, st);
  }
  function loadRemote(done) {
    var code = qs.get("k") || member.token;
    if (!CFG.sharedEndpoint || !code) { done(); return; }
    var finished = false, end = function () { if (!finished) { finished = true; done(); } };
    setTimeout(end, 2500);
    fetch(CFG.sharedEndpoint + (CFG.sharedEndpoint.indexOf("?") >= 0 ? "&" : "?") + "t=" + encodeURIComponent(code), { mode: "cors" })
      .then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { takeShared(j); }).catch(function () {}).then(end);
  }
  /* Write this attempt's shared answers back to the hub profile on this device, so the hub skips them too. */
  /* An answer counts as "on file" when it still matches what was filled in, even if the member opened Change. */
  function same(x, y) { return JSON.stringify(x) === JSON.stringify(y); }
  function keptFromFile(a) { var o = {}; Object.keys(st.given || {}).forEach(function (k) { if (same(a[k], st.given[k])) o[k] = a[k]; }); return o; }
  function writeBack(a) {
    try {
      var prof = JSON.parse(localStorage.getItem(PROFILE_KEY)) || { f: {} }; if (!prof.f) prof.f = {};
      var now = new Date().toISOString(), out = {};
      TS.ITEMS.forEach(function (q) {
        if (!q.shared || a[q.key] == null || (Array.isArray(a[q.key]) && !a[q.key].length)) return;
        out[q.key] = a[q.key];
        if (!(st.given && q.key in st.given && same(a[q.key], st.given[q.key]))) prof.f[q.key] = { v: a[q.key], at: now };
      });
      localStorage.setItem(PROFILE_KEY, JSON.stringify(prof));
      return out;
    } catch (e) { return {}; }
  }

  function fresh() { return { a: {}, i: 0, started: null, done: false, onFile: {}, prefilled: false }; }
  var st = load(KEY, null) || fresh();

  function show(id) {
    document.querySelectorAll(".screen").forEach(function (s) { s.classList.remove("on"); });
    $(id).classList.add("on"); window.scrollTo(0, 0);
  }
  function needsWho() { return !(member.name && validEmail(member.email)); }
  function items(scr) { return scr.items.filter(function (q) { return TS.visible(q, st.a) && !(st.onFile && st.onFile[q.key]); }); }
  function onFileHere(scr) { return scr.items.filter(function (q) { return st.onFile && st.onFile[q.key]; }); }
  function onFileHtml(scr) {
    var list = onFileHere(scr); if (!list.length) return "";
    return '<div class="onfile"><div class="of-h">From your earlier answers</div><dl>' + list.map(function (q) {
      return "<dt>" + esc(q.short || q.text) + "</dt><dd>" + esc(TS.sharedLabel(q.key, st.a[q.key])) + "</dd>";
    }).join("") + '</dl><button class="clear" data-change="' + scr.id + '">Change</button></div>';
  }
  function missing(scr) { return items(scr).filter(function (q) { return !q.optional && !TS.answered(q, st.a); }); }

  /* ---- question screens ---- */
  var ORD = ["1st", "2nd", "3rd", "4th"];
  function itemHtml(q) {
    var v = st.a[q.key], t = q.type, body = "";
    if (t === "likert" || t === "sure") {
      var ends = t === "sure" ? TS.SURE : TS.LIKE;
      body = '<div class="scale" role="group" aria-label="' + esc(q.text) + '">' + [1, 2, 3, 4, 5].map(function (n) {
        return '<button class="pt' + (v === n ? " sel" : "") + '" data-k="' + q.key + '" data-n="' + n + '" aria-pressed="' + (v === n) + '">' + n + '</button>';
      }).join("") + '</div><div class="ends"><span>' + ends[0] + '</span><span>' + ends[1] + '</span></div>';
    } else if (t === "scale10") {
      body = '<div class="scale s11" role="group">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) {
        return '<button class="pt' + (v === n ? " sel" : "") + '" data-k="' + q.key + '" data-n="' + n + '" aria-pressed="' + (v === n) + '">' + n + '</button>';
      }).join("") + '</div><div class="ends"><span>' + esc(q.lo) + '</span><span>' + esc(q.hi) + '</span></div>';
    } else if (t === "rank") {
      var order = Array.isArray(v) ? v : [];
      body = '<div class="opts">' + q.opts.map(function (o) {
        var pos = order.indexOf(o[0]), sel = pos >= 0;
        return '<button class="opt rank' + (sel ? " sel" : "") + '" data-k="' + q.key + '" data-v="' + esc(o[0]) + '" aria-pressed="' + sel + '"' +
          (sel ? ' aria-label="' + esc(o[1]) + ', ranked ' + ORD[pos] + '"' : '') + '>' +
          '<span class="dot">' + (sel ? ORD[pos] : "") + '</span><span>' + esc(o[1]) + '</span></button>';
      }).join("") + '</div>' + (order.length ? '<button class="clear" data-clear="' + q.key + '">Clear ranking</button>' : "");
    } else if (t === "text") {
      body = '<textarea data-k="' + q.key + '" maxlength="300" placeholder="' + esc(q.ph || "") + '" aria-label="' + esc(q.text) + '">' + esc(v || "") + '</textarea>';
    } else {
      body = '<div class="opts">' + q.opts.map(function (o) {
        var sel = t === "multi" ? (Array.isArray(v) && v.indexOf(o[0]) >= 0) : v === o[0];
        return '<button class="opt' + (t === "multi" ? " multi" : "") + (sel ? " sel" : "") + '" data-k="' + q.key + '" data-v="' + esc(o[0]) + '" aria-pressed="' + sel + '">' +
          '<span class="dot"></span><span>' + esc(o[1]) + '</span></button>';
      }).join("") + '</div>';
    }
    return '<div class="item" id="it_' + q.key + '"><div class="it">' + esc(q.text) + '</div>' + (q.sub ? '<div class="is">' + esc(q.sub) + '</div>' : (t === "multi" ? '<div class="is">Tap all that apply.</div>' : "")) + body + '</div>';
  }
  function render() {
    var scr = TS.SCREENS[st.i]; if (!scr) return finish();
    $("qPart").textContent = scr.part;
    $("qText").textContent = scr.title;
    $("qSub").textContent = scr.sub || "";
    $("count").textContent = (st.i + 1) + " of " + TS.SCREENS.length;
    $("progFill").style.width = Math.round(st.i / TS.SCREENS.length * 100) + "%";
    $("backBtn").hidden = st.i === 0 && !needsWho();
    $("qItems").innerHTML = onFileHtml(scr) + items(scr).map(itemHtml).join("");
    var ch = $("qItems").querySelector("[data-change]");
    if (ch) ch.addEventListener("click", function () { onFileHere(scr).forEach(function (q) { delete st.onFile[q.key]; }); save(KEY, st); render(); });
    $("qErr").textContent = "";
    $("nextBtn").textContent = st.i === TS.SCREENS.length - 1 ? "See my profile" : "Next";
    $("qItems").querySelectorAll("[data-clear]").forEach(function (el) {
      el.addEventListener("click", function () { var y = window.scrollY; st.a[el.dataset.clear] = []; save(KEY, st); render(); window.scrollTo(0, y); });
    });
    $("qItems").querySelectorAll("[data-k]").forEach(function (el) {
      if (el.tagName === "TEXTAREA") el.addEventListener("input", function () { st.a[el.dataset.k] = el.value; save(KEY, st); });
      else el.addEventListener("click", function () { pick(el); });
    });
  }
  function pick(el) {
    var k = el.dataset.k, q = TS.ITEMS.filter(function (x) { return x.key === k; })[0];
    if (el.dataset.n != null) st.a[k] = Number(el.dataset.n);
    else if (q.type === "rank") {
      var rv = el.dataset.v, ord = Array.isArray(st.a[k]) ? st.a[k].slice() : [];
      if (rv === "none") ord = ord.indexOf("none") >= 0 ? [] : ["none"];
      else {
        ord = ord.filter(function (x) { return x !== "none"; });
        var at2 = ord.indexOf(rv);
        if (at2 >= 0) ord.splice(at2, 1); else if (!q.max || ord.length < q.max) ord.push(rv); else ord[ord.length - 1] = rv;
      }
      st.a[k] = ord;
    } else if (q.type === "multi") {
      var v = el.dataset.v, cur = Array.isArray(st.a[k]) ? st.a[k].slice() : [];
      if (v === "none") cur = cur.indexOf("none") >= 0 ? [] : ["none"];
      else { cur = cur.filter(function (x) { return x !== "none"; }); var at = cur.indexOf(v); if (at >= 0) cur.splice(at, 1); else { if (q.max && cur.length >= q.max) cur.shift(); cur.push(v); } }
      st.a[k] = cur;
    } else st.a[k] = el.dataset.v;
    save(KEY, st);
    var y = window.scrollY, item = $("it_" + k), had = !!(item && item.classList.contains("miss"));
    render(); window.scrollTo(0, y);
    if (had) markMissing();
  }
  function markMissing() {
    var miss = missing(TS.SCREENS[st.i]);
    miss.forEach(function (q) { var n = $("it_" + q.key); if (n) n.classList.add("miss"); });
    return miss;
  }
  function next() {
    var miss = markMissing();
    if (miss.length) {
      $("qErr").textContent = miss.length === 1 ? "One question still needs an answer." : miss.length + " questions still need an answer.";
      $("it_" + miss[0].key).scrollIntoView({ behavior: "smooth", block: "center" }); return;
    }
    st.i++; save(KEY, st); if (st.i >= TS.SCREENS.length) finish(); else { show("s-q"); render(); }
  }
  function back() {
    if (st.i === 0) { show(needsWho() ? "s-who" : "s-intro"); return; }
    st.i--; save(KEY, st); render(); window.scrollTo(0, 0);
  }

  /* ---- result ---- */
  function clean() { var out = {}; TS.ITEMS.forEach(function (q) { if (TS.visible(q, st.a) && TS.answered(q, st.a)) out[q.key] = st.a[q.key]; }); return out; }
  function li(a) { return a.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join(""); }
  function dl(a) { return a.map(function (p) { return "<dt>" + esc(p[0]) + "</dt><dd>" + esc(p[1]) + "</dd>"; }).join(""); }
  function finish() {
    var a = clean(), ctx = context(), r = TS.result(a, ctx);
    if (!st.done) {
      st.done = true; save(KEY, st);
      try { var dm = JSON.parse(localStorage.getItem("sfm_done")) || {}; dm["training-style"] = new Date().toISOString(); localStorage.setItem("sfm_done", JSON.stringify(dm)); } catch (e) {}
      post({
        t: member.token || null, session: member.session, member: member.name || "", email: member.email || "",
        cohort: qs.get("c") || "member", variant: "training-style", studio: studio, src: qs.get("src") || "training-style",
        status: "complete", quizVersion: TS.VERSION, answers: a, onFile: keptFromFile(a),
        shared: writeBack(a), context: (function () { var c = {}; Object.keys(ctx).forEach(function (k) { if (k.charAt(0) !== "_" && k !== "name") c[k] = ctx[k]; }); return c; })(),
        codes: ["STYLE_" + r.style.toUpperCase(), "RISK_" + r.risk.level.toUpperCase()], staffFlags: r.flags, teamSummary: r.team,
        recovery: null, gmNotes: [], insights: r.insights, headline: r.headline,
        scores: r.fields, brief: { risk: r.risk, openers: r.openers, setup: r.setup },
        startedAt: st.started, updatedAt: new Date().toISOString()
      });
    }
    $("rHead").textContent = r.firstName ? r.firstName + ", " + r.headline.charAt(0).toLowerCase() + r.headline.slice(1) : r.headline;
    $("rAxes").textContent = r.st.axes;
    $("rLede").textContent = r.st.strength;
    $("rBlend").innerHTML = '<div class="blend" role="img" aria-label="' + esc(r.blend.map(function (b) { return b.name + " " + b.pct + "%"; }).join(", ")) + '">' +
      r.blend.map(function (b, i) { return '<i class="c' + i + '" style="width:' + b.pct + '%"></i>'; }).join("") + '</div><ul class="legend">' +
      r.blend.map(function (b, i) { return '<li><span class="sw c' + i + '"></span>' + esc(b.name.replace("The ", "")) + '<b>' + b.pct + '%</b></li>'; }).join("") + '</ul>';
    $("rBetween").textContent = r.between;
    $("r4").innerHTML = r.blend.map(function (b) {
      return '<div class="s4"><div class="s4h"><span>' + esc(b.name) + '</span><b>' + b.pct + '%</b></div><p>' + esc(TS.STYLES[b.id].short) + '</p><div class="s4bar"><i style="width:' + b.pct + '%"></i></div></div>';
    }).join("");
    try {
      var code = window.TSC.encodeProfile(r); save("sfm_ts_profile", window.TSC.decodeProfile(code));
      var lp = new URLSearchParams(); lp.set("b", code); if (member.name) lp.set("n", member.name); if (member.email) lp.set("e", member.email); lp.set("s", studio); if (member.token) lp.set("k", member.token);
      $("rCheckLink").href = "checkin.html?" + lp.toString();
    } catch (e) {}
    $("rBars").innerHTML = r.bars.map(function (b) {
      return '<div class="bar-row"><div class="bar-ends"><span>' + esc(b.lo) + '</span><span>' + esc(b.hi) + '</span></div>' +
        '<div class="track" role="img" aria-label="' + esc(b.lo + " to " + b.hi + ": " + b.v + " of 100") + '"><i style="left:' + Math.max(4, Math.min(96, b.v)) + '%"></i></div>' +
        '<div class="bar-num">' + (b.v >= 50 ? b.v + "% " + esc(b.hi) : (100 - b.v) + "% " + esc(b.lo)) + '</div><div class="bar-line">' + esc(b.line) + '</div></div>';
    }).join("");
    $("rDrive").textContent = r.drive;
    $("rGoal").innerHTML = r.words.length ? '<dl class="words">' + dl(r.words) + "</dl>" : "";
    $("rStr").innerHTML = li(r.strengths);
    $("rBack").innerHTML = dl(r.backup);
    $("rTl").innerHTML = r.timeline.map(function (t) { return "<li><b>" + esc(t[0]) + "</b>" + esc(t[1]) + "</li>"; }).join("");
    $("rSet").innerHTML = dl(r.settings);
    if (STAFF) {
      var s = r.scores, row = function (k, v) { return "<tr><td>" + k + "</td><td>" + (v == null ? "n/a" : v) + "</td></tr>"; };
      $("rStaff").hidden = false;
      $("rStaff").innerHTML = "<h3>Trainer brief</h3><span class=\"risk " + r.risk.level + "\">Adherence risk: " + r.risk.level + "</span>" +
        (r.risk.drivers.length ? "<ul>" + li(r.risk.drivers) + "</ul>" : "") +
        "<table>" + r.blend.map(function (b) { return row(b.name, b.pct + "%"); }).join("") + row("Numbers (vs people)", s.numbers) + row("Variety (vs routine)", s.variety) + row("Together (vs solo)", s.together) +
        row("Compare with age group", s.compare) + row("Intensity", s.intensity) + row("Own motivation", s.autonomy) +
        row("Barrier confidence", s.efficacy) + row("12-week confidence", s.confidence == null ? null : s.confidence + "/10") + "</table>" +
        (r.earlier && r.earlier.length ? "<h4>From Goals and Readiness and the Program Finder</h4><ul>" + li(r.earlier) + "</ul>" : "") +
        "<h4>Consult openers</h4><ul>" + li(r.openers) + "</ul><h4>Set up</h4><ul>" + li(r.setup) + "</ul>" +
        (r.flags.length ? "<h4>Flags</h4><ul>" + li(r.flags) + "</ul>" : "");
    }
    if (CFG.hubUrl) $("hubLink").href = CFG.hubUrl; else $("hubLink").style.display = "none";
    show("s-result"); syncState();
  }

  /* ---- sending ---- */
  function outbox() { return load(OUTBOX, []); }
  function post(body) {
    if (PREVIEW || !CFG.endpoint) { console.log("[Training Style] preview, not sent:", body); return; }
    var box = outbox(); box.push({ id: "p_" + Date.now().toString(36), body: body }); save(OUTBOX, box.slice(-20)); flush();
  }
  var sending = 0;
  function flush() {
    if (PREVIEW || !CFG.endpoint) return;
    outbox().forEach(function (item) {
      sending++; syncState();
      fetch(CFG.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item.body), keepalive: true, mode: "cors" })
        .then(function (r) { return r.ok ? r.text() : ""; })
        .then(function (t) { if (/success/i.test(t)) save(OUTBOX, outbox().filter(function (x) { return x.id !== item.id; })); })
        .catch(function () {})
        .then(function () { sending--; syncState(); });
    });
  }
  function syncState() {
    var el = $("sync"); if (!el) return;
    if (PREVIEW || !CFG.endpoint) { el.textContent = "Preview: answers are not sent."; el.className = "sync"; return; }
    var n = outbox().length;
    el.className = "sync" + (n && !sending ? " warn" : "");
    el.textContent = sending ? "Sending your answers to your trainer..." : n ? "Your answers haven't sent yet. Keep this page open a moment, or reopen this link later and they will send." : "Sent to your trainer.";
  }

  /* ---- identity and start ---- */
  function who() {
    var n = $("whoName").value.trim(), e = $("whoEmail").value.trim().toLowerCase();
    if (n.length < 2) { $("whoErr").textContent = "Please add your name."; return; }
    if (!validEmail(e)) { $("whoErr").textContent = "Please check your email."; return; }
    member.name = n; member.email = e; save(MEMBER_KEY, member); begin();
  }
  function begin() { prefill(); if (!st.started) st.started = new Date().toISOString(); save(KEY, st); show("s-q"); render(); }
  function start() {
    if (st.done) { st = fresh(); save(KEY, st); }
    prefill();
    if (needsWho()) { $("whoName").value = member.name || ""; $("whoEmail").value = member.email || ""; show("s-who"); } else begin();
  }
  $("startBtn").addEventListener("click", start);
  $("whoBtn").addEventListener("click", who);
  $("nextBtn").addEventListener("click", next);
  $("backBtn").addEventListener("click", back);
  $("redoBtn").addEventListener("click", function () { st = fresh(); save(KEY, st); show("s-intro"); });
  window.addEventListener("online", flush);
  if (PREVIEW) { var p = document.createElement("div"); p.className = "preview"; p.innerHTML = 'Preview. Nothing is sent. <a href="#staff" style="color:inherit;text-decoration:underline">Trainer view</a> \u00b7 <a href="analytics.html" style="color:inherit;text-decoration:underline">Analytics</a>'; document.body.appendChild(p); addSkins(p); }
  window.addEventListener("hashchange", function () { STAFF = location.hash === "#staff" || qs.get("staff") === "1"; if (st.done) finish(); });

  loadRemote(function () {
    if (st.done) finish(); else if (st.started && !needsWho()) { show("s-q"); render(); } else show("s-intro");
    flush();
  });
})();
