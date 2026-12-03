/* SFM Training Style check-in: today's state against the member's own baseline, the
   plan for today, and proof from their own history. Pure functions, no DOM. */
(function (root) {
  "use strict";
  var VERSION = "SFM Training Style Check-in v1.0";
  var ITEMS = [
    { key: "feel", text: "Overall, how do you feel right now?", lo: "Low", hi: "Great" },
    { key: "energy", text: "Energy", lo: "Drained", hi: "Full" },
    { key: "drive", text: "How much do you want to train today?", lo: "Not at all", hi: "Can't wait" },
    { key: "head", text: "Your head", lo: "Stressed", hi: "Calm" },
    { key: "body", text: "Your body", lo: "Sore", hi: "Fresh" },
    { key: "sleep", text: "Last night's sleep", lo: "Poor", hi: "Great" }
  ];
  var BARRIERS = [["tired", "I'm tired"], ["busy", "I'm short on time"], ["sore", "I'm sore"], ["bored", "It feels repetitive"],
    ["stuck", "My progress feels stuck"], ["flat", "I just don't feel like it"], ["stressed", "I'm stressed"], ["none", "Nothing, I'm ready"]];
  var OPTIONS = {
    full: { label: "Full session", sub: "Today's plan as written." },
    min: { label: "Start small", sub: "Do the first 10 minutes, then decide. Most days, starting is the hard part." },
    recover: { label: "Recovery day", sub: "Swap to a recovery session and keep the habit going." }
  };
  var START_BASE = 50;

  function readiness(a) {
    var v = ITEMS.map(function (q) { return a[q.key]; }).filter(function (x) { return typeof x === "number"; });
    return v.length ? Math.round((v.reduce(function (x, y) { return x + y; }, 0) / v.length - 1) / 4 * 100) : null;
  }
  function mean(v) { v = v.filter(function (x) { return typeof x === "number"; }); return v.length ? v.reduce(function (x, y) { return x + y; }, 0) / v.length : null; }
  /* Baseline: the average of the last 10 check-ins. Under 3 check-ins, a neutral starting line. */
  function baseline(history) {
    var h = (history || []).slice(-10);
    if (h.length < 3) return { value: START_BASE, items: {}, starting: true, n: h.length };
    var items = {}; ITEMS.forEach(function (q) { items[q.key] = mean(h.map(function (x) { return x.a && x.a[q.key]; })); });
    return { value: Math.round(mean(h.map(function (x) { return x.readiness; }))), items: items, starting: false, n: h.length };
  }
  function ranked(a, k) { var v = a[k]; return Array.isArray(v) ? v : v ? [v] : []; }
  function weekKey(d) { var t = new Date(d); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t.getTime(); }

  function proof(history, now) {
    var h = (history || []).filter(function (x) { return x && x.readiness != null; });
    if (!h.length) return [];
    var out = [], trained = h.filter(function (x) { return x.trained === "yes" || x.trained === "recover"; });
    out.push("You've checked in " + h.length + " time" + (h.length > 1 ? "s" : "") + " and trained after " + trained.length + ".");
    var low = h.filter(function (x) { return x.baseline != null && x.readiness <= x.baseline - 8; }), lowT = low.filter(function (x) { return x.trained === "yes" || x.trained === "recover"; });
    if (low.length) out.push("On days you started below your usual, you still trained " + lowT.length + " of " + low.length + " times.");
    var rated = h.filter(function (x) { return typeof x.after === "number" && x.a && typeof x.a.feel === "number"; });
    if (rated.length) {
      var inn = mean(rated.map(function (x) { return x.a.feel; })), outv = mean(rated.map(function (x) { return x.after; }));
      if (outv > inn) out.push("You walk in at " + inn.toFixed(1) + " out of 5 on average and leave at " + outv.toFixed(1) + ".");
    }
    /* Weeks in a row with 2 or more sessions, counting back from this week (or last week if this week isn't there yet). */
    var per = {}; trained.forEach(function (x) { var k = weekKey(x.at); per[k] = (per[k] || 0) + 1; });
    var wk = weekKey(now || Date.now()), run = 0, step = 7 * 864e5;
    if ((per[wk] || 0) < 2) wk -= step;
    while ((per[wk] || 0) >= 2) { run++; wk -= step; }
    if (run >= 2) out.push("Weeks in a row with 2 or more sessions: " + run + ".");
    return out;
  }

  var FLAT = { optimizer: "Do it for the data: today is one more point toward your next report.", explorer: "Try one thing today you haven't done before.",
    anchor: "Just show up for your usual slot. Your trainer will take it from there.", connector: "Say hello to someone at the studio, or text your training partner." };
  var READY = { optimizer: "Pick one number to beat today.", explorer: "Ask your trainer for one new piece today.",
    anchor: "Keep the rhythm: same slot, steady effort.", connector: "Bring someone's energy into it today, or bring someone along next time." };

  function plan(a, profile, history) {
    var p = profile || {}, style = p.style || "anchor", r = readiness(a), base = baseline(history), delta = r == null ? 0 : r - base.value;
    var status = delta >= 8 ? "above" : delta <= -8 ? "below" : "usual";
    var bars = ranked(a, "barrier").filter(function (x) { return x !== "none"; });
    var rec = (a.body <= 2 && a.energy <= 2) || bars[0] === "sore" && a.body <= 2 ? "recover" : (status === "below" || a.drive <= 2) ? "min" : "full";
    var variety = style === "explorer" || style === "connector";
    var M = {
      tired: "Low-energy days are where habits get built. Start small and tell your trainer at check-in so they can set today's effort.",
      busy: p.ifthen ? "Your plan for this, in your words: " + p.ifthen : "Book your next session before you leave today, so a busy week has one fixed point.",
      sore: "Soreness eases as your body adapts. Tell your trainer: they'll adjust today, and recovery helps.",
      bored: variety ? "Ask your trainer for one new piece today." : "Same session, new target: pick one number to beat.",
      stuck: "Progress comes in steps, with flat stretches between them. Your reports compare 15-day windows, which show changes single sessions can't. Ask your trainer to change one thing.",
      flat: "You don't need to feel like it to start. " + FLAT[style],
      stressed: "Moderate training lowers stress for most people. Keep the effort steady today and finish with recovery if you can."
    };
    var moves = bars.map(function (b) { return M[b]; }).filter(Boolean);
    if (!moves.length) moves.push(status === "below" ? FLAT[style] : READY[style]);
    if (p.second && p.secondStrong && READY[p.second] && moves.length < 3) moves.push("Your " + p.secondName + " side: " + READY[p.second].replace(/^./, function (c) { return c.toLowerCase(); }));
    var words = [];
    if (p.goal) words.push(["Why you started", "In a year, you want to: " + p.goal]);
    if (p.ifthen && bars.indexOf("busy") < 0) words.push(["Your plan, in your words", p.ifthen]);
    var head = { above: "You're above your usual today.", usual: "You're right around your usual today.", below: "You're below your usual today." }[status];
    if (base.starting) head = { above: "You're starting strong today.", usual: "You're in a steady place today.", below: "Today's a lower day." }[status];
    var compare = ITEMS.map(function (q) {
      var b = base.items[q.key]; return { key: q.key, label: q.text.length > 18 ? { feel: "Overall", drive: "Want to train" }[q.key] || q.text : q.text,
        today: a[q.key], base: b == null ? null : Math.round(b * 10) / 10 };
    });
    return { readiness: r, baseline: base.value, startingBaseline: base.starting, delta: delta, status: status, headline: head,
             recommend: rec, options: OPTIONS, moves: moves.slice(0, 3), words: words, proof: proof(history), compare: compare };
  }

  /* Three check-ins in a row below the member's usual: the trainer reaches out. */
  function dip(history) {
    var h = (history || []).slice(-3);
    return h.length === 3 && h.every(function (x) { return x.baseline != null && x.readiness <= x.baseline - 8; });
  }
  function lift(entry) { return entry && typeof entry.after === "number" && entry.a && typeof entry.a.feel === "number" ? entry.after - entry.a.feel : null; }

  /* The profile travels to the check-in as a short code in the link, so it works on any device. */
  function encodeProfile(res) {
    var o = { v: 1, style: res.style, second: res.second, secondStrong: !!res.supportStrong, secondName: res.st2 && res.st2.name.replace("The ", ""),
      name: res.st && res.st.name, share: res.scores && res.scores.share, goal: res.goal || "", ifthen: (res.backup || []).filter(function (b) { return /in your words/.test(b[0]); }).map(function (b) { return b[1]; })[0] || "" };
    var s = JSON.stringify(o);
    var b64 = typeof btoa === "function" ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, "utf8").toString("base64");
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodeProfile(code) {
    try {
      var b = String(code || "").replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
      var s = typeof atob === "function" ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, "base64").toString("utf8");
      var o = JSON.parse(s); return o && o.v === 1 ? o : null;
    } catch (e) { return null; }
  }

  var api = { VERSION: VERSION, ITEMS: ITEMS, BARRIERS: BARRIERS, OPTIONS: OPTIONS, readiness: readiness, baseline: baseline, plan: plan,
              proof: proof, dip: dip, lift: lift, encodeProfile: encodeProfile, decodeProfile: decodeProfile };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TSC = api;
})(this);
