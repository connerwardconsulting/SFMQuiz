/* SFM Training Style v2: item bank, scoring, member report and trainer brief.
   Pure data and functions. No DOM, so it runs in the browser and in Node tests.
   Scales adapted from published instruments for coaching use, not diagnosis:
   motivation from the BREQ-3 (Self-Determination Theory), effort from the PRETIE-Q,
   confidence from exercise barrier self-efficacy scales. */
(function (root) {
  "use strict";
  var VERSION = "SFM Training Style v2.1";
  var LIKE = ["Not like me", "Very like me"], SURE = ["Not sure", "Very sure"];
  function L(key, text, rev) { return { key: key, type: "likert", text: text, rev: !!rev }; }
  function S(key, text) { return { key: key, type: "sure", text: text }; }

  /* Questions shared with the quiz hub (Goals and Readiness, Program Finder): same key, text and options,
     so an answer given once fills in here, and an answer given here fills in there. fresh = days an answer stays on file. */
  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(function (d) { return [d, d]; });
  var SHARED_Q = {
    avail_days: { key: "avail_days", type: "multi", shared: true, short: "Days you can train", text: "Days you can train", opts: DAYS },
    avail_times: { key: "avail_times", type: "multi", shared: true, short: "Times you can train", text: "Times you can train",
      opts: [["early", "Early morning (6 to 9 am)"], ["midday", "Midday (10 am to 2 pm)"], ["afternoon", "Afternoon (2 to 5 pm)"], ["evening", "Evening (after 5 pm)"]] },
    coach_style: { key: "coach_style", type: "single", shared: true, fresh: 180, short: "Coaching style", text: "During a session, how do you like to be coached?",
      opts: [["guided", "Talk me through everything"], ["balanced", "Show me, then check in"], ["independent", "Show me once, then let me work"]] },
    push_style: { key: "push_style", type: "single", shared: true, fresh: 180, short: "Encouragement", text: "What gets the most out of you?",
      opts: [["loud", "Loud encouragement"], ["quiet", "Quiet confidence. A nod is enough"], ["hard", "Push me hard"], ["own_pace", "Let me set the pace"]] },
    talk_style: { key: "talk_style", type: "single", shared: true, fresh: 180, short: "Between sets", text: "Between sets, you would rather",
      opts: [["chat", "Chat"], ["focus", "Stay focused, keep talk to a minimum"], ["depends", "Depends on the day"]] },
    why_style: { key: "why_style", type: "single", shared: true, fresh: 180, short: "The why", text: "How much of the why do you want?",
      opts: [["science", "Explain the science"], ["brief", "A sentence or two"], ["just_do", "Just tell me what to do"]] },
    barriers: { key: "barriers", type: "multi", shared: true, optional: true, short: "What held you back", text: "What has held you back before?",
      opts: [["time", "Time"], ["accountability", "Motivation or accountability"], ["unsure", "Not sure what works for my body"],
             ["pain", "Injuries or pain"], ["inconsistent", "Inconsistency"]] }
  };
  /* Read from earlier quizzes and used in the results, never asked here. */
  var CONTEXT = {
    still_doing: { short: "Twenty years from now", opts: { hike_travel: "Hiking and travel", grandkids: "Keeping up with grandchildren", racquet_golf: "Golf, tennis or pickleball",
      ski: "Skiing", carry: "Carrying my own bags and groceries", home: "Living in my own home without help", working: "Working", other: "Other" } },
    first90: { short: "What would make the first 90 days worth it", opts: { capable: "Stronger and more capable", recomp: "More muscle, less fat",
      cardio: "Better heart and lung fitness", scale: "A number on the scale", injury: "Back from an injury", unsure: "Not sure yet" } },
    why_now: { short: "Why now" },
    goal_primary: { short: "Main goal", opts: { G_LEAN: "Build or keep muscle", G_BODYCOMP: "More muscle, less fat", G_BONE: "Protect my bones and balance",
      G_GLP1: "Keep my muscle while on a GLP-1", G_WOMEN: "Training built for women\u2019s health", G_RECOVER: "Recover faster and sleep deeper",
      G_TRAIN: "Train for a sport or activity", G_HEART: "Heart and metabolic health", G_MOVE: "Move more easily and feel steadier", G_INJURY: "Recover from or prevent an injury" } },
    start_point: { short: "Where you are starting", opts: { "new": "Just getting started", returning: "Getting back into it after time off", event: "Training for a sport or event",
      changed: "My needs have changed (age, injury, life stage)", precise: "Looking for something more precise" } },
    activities: { short: "Outside the studio" },
    train_sport: { short: "Sport", opts: { golf: "Golf", racket: "Tennis or pickleball", other: "Something else" } },
    plan_format: { short: "How you get your plan", opts: { print: "Printed at the studio", email: "Email", both: "Both" } },
    name: { short: "Name" }
  };
  function sharedLabel(k, v) {
    var q = SHARED_Q[k] || CONTEXT[k]; if (v == null || v === "") return "";
    var list = Array.isArray(v) ? v : [v];
    var lab = function (x) {
      if (q && Array.isArray(q.opts)) { var o = q.opts.filter(function (p) { return p[0] === x; })[0]; return o ? o[1] : x; }
      return q && q.opts && q.opts[x] ? q.opts[x] : x;
    };
    return list.map(lab).join(", ");
  }

  var SCREENS = [
    { id: "why", part: "Why you train", title: "Why are you training?", sub: "Answer for how you feel now. There are no right answers.",
      items: [L("m_int1", "I enjoy how training makes me feel."), L("m_id1", "I value what training does for my health and how I age."),
              L("m_ij1", "I feel guilty when I miss a session."), L("m_ex1", "I train because someone else wants me to."),
              L("m_int2", "I find training satisfying in itself."), L("m_id2", "Training fits the person I want to be."),
              L("m_ij2", "I'd feel I let myself down if I stopped."), L("m_ex2", "I'd train less if no one was checking on me.")] },
    { id: "fuel", part: "What keeps you going", title: "What keeps you going?",
      items: [{ key: "ts_draw", type: "rank", max: 4, text: "What keeps you coming back?", sub: "Tap them in order, most important first. Rank as many as fit you.",
                opts: [["optimizer", "Seeing my progress in clear numbers"], ["explorer", "New challenges to try"],
                       ["anchor", "A trainer who knows me, and a set routine"], ["connector", "Training around other people"]] },
              L("f_data1", "I like tracking my numbers."), L("f_ppl1", "A trainer noticing my effort keeps me going."),
              L("f_data2", "Seeing a number go up motivates me."), L("f_ppl2", "I show up more when someone expects me."),
              { key: "ts_plan", type: "single", text: "When it comes to your plan, which do you prefer?",
                opts: [["data", "Show me the data and we decide together"], ["tell", "Tell me exactly what to do"], ["either", "Either works for me"]] }] },
    { id: "people", part: "Training with others", title: "Training with others",
      items: [L("s_tog1", "I enjoy training alongside other people."), L("s_tog2", "I'd like to train with a partner or friend."),
              L("s_solo", "I prefer it to be just me and my trainer.", true), L("c_1", "I like seeing how I rank against people my age."),
              L("c_2", "A bit of friendly competition pushes me."), L("c_3", "I only want to compare myself with my past self.", true)] },
    { id: "week", part: "How you like your week", title: "How you like your week",
      items: [L("p_r1", "I like knowing exactly what each session will be."), L("p_v1", "I get bored doing the same thing."),
              L("p_r2", "I like seeing the same session improve over time."), L("p_v2", "I like trying new equipment and programs."),
              { key: "ts_slot", type: "single", text: "Your ideal training times are:", opts: [["fixed", "The same days and times every week"], ["flex", "Different from week to week"], ["mix", "A mix of both"]] },
              SHARED_Q.avail_days, SHARED_Q.avail_times] },
    { id: "effort", part: "Effort", title: "Hard work",
      items: [L("e_pref1", "I prefer hard sessions over easy ones."), L("e_pref2", "I like finding my limit."),
              L("e_tol1", "When a set gets tough, I keep pushing."), L("e_tol2", "I can push through discomfort to finish."),
              L("e_rev", "Very hard sessions put me off coming back.", true)] },
    { id: "sure", part: "Confidence", title: "How sure are you that you'll train 3 times a week, even when:",
      items: [S("se_busy", "Work or life gets busy"), S("se_tired", "You feel tired"), S("se_travel", "You travel"),
              S("se_sore", "You're sore from your last session"), S("se_progress", "Progress feels slow"),
              { key: "conf", type: "scale10", text: "Overall, how confident are you that you'll train 3 times a week for the next 12 weeks?", lo: "Not at all", hi: "Completely" }] },
    { id: "settings", part: "Your settings", title: "How we coach you",
      items: [SHARED_Q.coach_style, SHARED_Q.push_style, SHARED_Q.talk_style, SHARED_Q.why_style] },
    { id: "plan", part: "Your plan", title: "Your plan",
      items: [{ key: "ts_goal", type: "text", optional: true, text: "In a year, what do you want to be able to do?", sub: "Optional. In your own words.", ph: "Hike with my grandkids without stopping" },
              { key: "ts_obstacle", type: "rank", max: 2, text: "What is most likely to get in the way?", sub: "Tap the most likely first, then a second if there is one.",
                opts: [["travel", "Travel"], ["work", "Work"], ["family", "Family"], ["energy", "Low energy"], ["body", "Aches or injury"], ["none", "Nothing I can think of"]] },
              { key: "ts_ifthen", type: "text", optional: true, text: "When that happens, what will you do?", sub: "Optional. One line, like \"I'll book a morning slot before I leave.\"",
                when: function (a) { var o = a.ts_obstacle; return Array.isArray(o) && o.length > 0 && o.indexOf("none") < 0; } },
              SHARED_Q.barriers] }
  ];
  var ITEMS = []; SCREENS.forEach(function (s) { s.items.forEach(function (q) { q.screen = s.id; ITEMS.push(q); }); });

  var STYLES = {
    optimizer: { short: "Clear numbers and a steady rhythm.", name: "The Optimizer", art: "an Optimizer", axes: "Numbers and routine",
      strength: "You run on evidence. Clear numbers and a steady rhythm let you see every gain, and that is what keeps you coming back." },
    explorer: { short: "New challenges and fresh data.", name: "The Explorer", art: "an Explorer", axes: "Numbers and variety",
      strength: "You run on curiosity. New challenges and fresh data keep you sharp, and you learn fast when something is new." },
    anchor: { short: "A set routine and a trainer who knows you.", name: "The Anchor", art: "an Anchor", axes: "People and routine",
      strength: "You run on consistency and people. A set routine and a trainer who knows you make training part of your week." },
    connector: { short: "Energy from people and new experiences.", name: "The Connector", art: "a Connector", axes: "People and variety",
      strength: "You run on energy from people and new experiences. Training with others and having something new to aim at keeps you all in." }
  };
  var DRIVES = {
    int: "You train because you enjoy it. We'll keep your sessions worth looking forward to.",
    id: "You train because you value what it does for your health and how you age. Every report connects back to that.",
    ij: "You hold yourself to a high standard. Clear targets let that standard work for you.",
    ex: "Someone in your corner encouraged you to start. Over your first weeks we'll help you find your own reasons to stay."
  };
  var SITUATIONS = {
    se_busy: ["When life gets busy", "Your sessions are booked ahead, and a shorter session still keeps the habit going."],
    se_tired: ["When you feel tired", "Tell your trainer at check-in. A lighter session or recovery keeps you moving without draining you."],
    se_travel: ["When you travel", "Book your first session back before you leave, so your return is already on the calendar."],
    se_sore: ["When you're sore", "Soreness eases as your body adapts. Your trainer adjusts the day, and recovery sessions help."],
    se_progress: ["When progress feels slow", "Your strength report every 15 days shows changes before you can feel them."]
  };
  var OB_LABEL = { travel: "travel", work: "work", family: "family", energy: "low energy" };

  /* Ranked answers are arrays, most important first. Older single answers read as a one-item ranking. */
  function rk(a, k) { var v = a[k]; return Array.isArray(v) ? v : (v != null && v !== "" ? [v] : []); }
  function top(a, k) { return rk(a, k)[0]; }
  function has(a, k, v) { return rk(a, k).indexOf(v) >= 0; }
  var RANK_W = [12, 8, 5, 3];
  var SUPPORT = {
    optimizer: "Your Optimizer side means clear numbers keep you on track.",
    explorer: "Your Explorer side means something new every so often keeps you sharp.",
    anchor: "Your Anchor side means a steady routine and a familiar trainer keep you grounded.",
    connector: "Your Connector side means training around other people lifts your energy."
  };
  function visible(q, a) { return !q.when || !!q.when(a); }
  function answered(q, a) { var v = a[q.key]; return Array.isArray(v) ? v.length > 0 : v != null && v !== ""; }
  function val(a, k) { var q = ITEMS.filter(function (x) { return x.key === k; })[0], v = a[k]; if (typeof v !== "number") return null; return q && q.rev ? 6 - v : v; }
  function mean(a, keys) { var v = keys.map(function (k) { return val(a, k); }).filter(function (x) { return x != null; }); return v.length ? v.reduce(function (x, y) { return x + y; }, 0) / v.length : null; }
  function pct(m) { return m == null ? null : Math.round((m - 1) / 4 * 100); }
  function clamp(x) { return Math.max(0, Math.min(100, Math.round(x))); }

  function score(a) {
    var num = mean(a, ["f_data1", "f_data2"]), ppl = mean(a, ["f_ppl1", "f_ppl2"]);
    var rou = mean(a, ["p_r1", "p_r2"]), vari = mean(a, ["p_v1", "p_v2"]);
    var fuel = num != null && ppl != null ? num - ppl : 0, pace = rou != null && vari != null ? rou - vari : 0;
    /* Tie-breaks nudge a dead-even axis by a quarter point; "either" and "mix" leave it even. */
    if (fuel === 0) fuel = a.ts_plan === "tell" ? -0.25 : a.ts_plan === "data" ? 0.25 : 0;
    if (pace === 0) pace = a.ts_slot === "flex" ? -0.25 : a.ts_slot === "fixed" ? 0.25 : 0;
    var n = Math.max(0, Math.min(100, 50 + fuel * 12.5)), v = Math.max(0, Math.min(100, 50 - pace * 12.5));
    /* Share of each style: closeness to its corner on both axes, plus the member's own ranking. */
    var raw = { optimizer: (n + 5) * (105 - v), explorer: (n + 5) * (v + 5), anchor: (105 - n) * (105 - v), connector: (105 - n) * (v + 5) };
    var tot = 0, k; for (k in raw) tot += raw[k];
    var share = {}; for (k in raw) share[k] = raw[k] / tot * 100;
    rk(a, "ts_draw").forEach(function (sid, i) { if (share[sid] != null) share[sid] += RANK_W[i] || 0; });
    tot = 0; for (k in share) tot += share[k];
    for (k in share) share[k] = share[k] / tot * 100;
    var order = ["optimizer", "explorer", "anchor", "connector"].sort(function (x, y) {
      return share[y] - share[x] || rk(a, "ts_draw").indexOf(x) - rk(a, "ts_draw").indexOf(y); });
    var rounded = {}, sum = 0; order.forEach(function (x) { rounded[x] = Math.round(share[x]); sum += rounded[x]; });
    rounded[order[0]] += 100 - sum;
    var id = order[0], second = order[1];
    var m = { int: mean(a, ["m_int1", "m_int2"]), id: mean(a, ["m_id1", "m_id2"]), ij: mean(a, ["m_ij1", "m_ij2"]), ex: mean(a, ["m_ex1", "m_ex2"]) };
    var rai = m.int != null && m.id != null && m.ij != null && m.ex != null ? 2 * m.int + m.id - m.ij - 2 * m.ex : null;
    var drive = Object.keys(m).filter(function (k) { return m[k] != null; }).sort(function (x, y) { return m[y] - m[x] || ["id", "int", "ij", "ex"].indexOf(x) - ["id", "int", "ij", "ex"].indexOf(y); })[0] || "id";
    return {
      id: id, second: second, order: order, share: rounded, drive: drive, motives: m,
      /* Every dimension on 0 to 100. The bars put the first-named end at 0. */
      numbers: clamp(n), variety: clamp(v),
      together: pct(mean(a, ["s_tog1", "s_tog2", "s_solo"])), compare: pct(mean(a, ["c_1", "c_2", "c_3"])),
      intensity: pct(mean(a, ["e_pref1", "e_pref2", "e_tol1", "e_tol2", "e_rev"])),
      autonomy: rai == null ? null : clamp((rai + 12) / 24 * 100),
      efficacy: pct(mean(a, ["se_busy", "se_tired", "se_travel", "se_sore", "se_progress"])),
      confidence: typeof a.conf === "number" ? a.conf : null,
      close: rounded[order[0]] - rounded[order[1]] <= 8
    };
  }

  function risk(s, a) {
    var pts = 0, why = [];
    function add(n, t) { pts += n; why.push(t); }
    if (s.autonomy != null && s.autonomy < 50) add(2, "motivation leans on outside pressure");
    if (s.efficacy != null && s.efficacy < 50) add(2, "low confidence across barrier situations");
    if (s.confidence != null && s.confidence <= 6) add(1, "overall confidence " + s.confidence + "/10");
    if (s.intensity != null && s.intensity < 40) add(1, "low tolerance for hard sessions");
    var br = rk(a, "ts_before").filter(function (x) { return ["hard", "results", "bored"].indexOf(x) >= 0; });
    if (br.length) add(1, "past break: " + br.map(function (x) { return { hard: "too hard", results: "no visible progress", bored: "repetition" }[x]; }).join(", "));
    var held = rk(a, "barriers").filter(function (x) { return x === "accountability" || x === "inconsistent"; });
    if (held.length && !br.length) add(1, "held back before by " + held.map(function (x) { return { accountability: "motivation or accountability", inconsistent: "inconsistency" }[x]; }).join(" and "));
    var ctx = a._ctx || {};
    if (ctx.start_point === "returning") add(1, "getting back into it after time off");
    var obs = rk(a, "ts_obstacle").filter(function (x) { return x !== "none"; });
    if (obs.length >= 2 && !a.ts_ifthen) add(1, "two obstacles and no plan written");
    return { points: pts, level: pts >= 5 ? "High" : pts >= 3 ? "Medium" : "Low", drivers: why };
  }

  /* Settings come from the shared hub questions; older v2.0 answers (ts_detail, ts_voice, ts_time) still read. */
  function detailOf(a) { return { science: "full", brief: "key", just_do: "simple" }[a.why_style] || a.ts_detail || "key"; }
  function coachingOf(a) {
    if (a.coach_style || a.push_style || a.talk_style) {
      var parts = [];
      if (a.coach_style) parts.push({ guided: "We talk you through every step.", balanced: "We show you, then check in.", independent: "We show you once, then let you work." }[a.coach_style]);
      if (a.push_style) parts.push({ loud: "Loud encouragement.", quiet: "Quiet confidence; a nod is enough.", hard: "We push you hard.", own_pace: "You set the pace." }[a.push_style]);
      if (a.talk_style) parts.push({ chat: "Chat between sets.", focus: "Talk kept to a minimum between sets.", depends: "Chat or focus between sets, depending on the day." }[a.talk_style]);
      return parts.join(" ");
    }
    return (rk(a, "ts_voice").length ? rk(a, "ts_voice") : ["explain"]).map(function (x) { return { direct: "straight to the point", encourage: "encouraging", explain: "with the why behind it" }[x]; })
      .join(", and ").replace(/^./, function (c) { return c.toUpperCase(); }) + ".";
  }
  var TIME_LABEL = { early: "early morning", late_am: "late morning", midday: "midday", afternoon: "afternoon", evening: "evening" };
  function scheduleOf(a) {
    var days = rk(a, "avail_days"), times = rk(a, "avail_times").length ? rk(a, "avail_times") : rk(a, "ts_time");
    var d = days.length === 7 ? "Any day" : days.length ? days.map(function (x) { return x.slice(0, 3); }).join(", ") : "";
    var t = times.map(function (x) { return TIME_LABEL[x] || x; }).join(" or ");
    return (d && t ? d + ", " + t : d || (t ? t.replace(/^./, function (c) { return c.toUpperCase(); }) : "")) + (d || t ? "." : "");
  }

  function result(a, ctx) {
    ctx = ctx || {};
    a = Object.assign({}, a, { _ctx: ctx });
    var s = score(a), st = STYLES[s.id], st2 = STYLES[s.second];
    /* Routine, variety or a mix; numbers, people or both. A blend gets blended set-up, never a forced pick. */
    var pace = s.variety <= 42 ? "routine" : s.variety >= 58 ? "variety" : "mix", fuelM = s.numbers >= 58 ? "numbers" : s.numbers <= 42 ? "people" : "both";
    var routine = pace === "routine", numbers = fuelM === "numbers";
    var push = s.intensity != null && (s.intensity >= 60 || (a.push_style === "hard" && s.intensity >= 50)), peers = s.compare != null && s.compare >= 60, together = s.together != null && s.together >= 60;
    /* A new or returning member eases in for two weeks even if they ask to be pushed. */
    var easeIn = !push || has(a, "ts_before", "hard") || ctx.start_point === "new" || ctx.start_point === "returning";
    var supportStrong = s.share[s.second] >= 25;
    var between = supportStrong ? SUPPORT[s.second] : "";
    var blend = s.order.map(function (x) { return { id: x, name: STYLES[x].name, pct: s.share[x] }; });
    var mlist = Object.keys(s.motives).filter(function (k2) { return s.motives[k2] != null; }).sort(function (x, y) { return s.motives[y] - s.motives[x]; });
    var drives = [DRIVES[s.drive]];
    if (mlist[1] && mlist[1] !== s.drive && s.motives[mlist[1]] >= 3.5) drives.push(DRIVES[mlist[1]]);

    var bars = [
      { key: "numbers", lo: "People", hi: "Numbers", v: s.numbers, line: s.numbers >= 60 ? "Your numbers keep you going." : s.numbers <= 40 ? "People keep you going." : "Numbers and people both matter to you." },
      { key: "variety", lo: "Routine", hi: "Variety", v: s.variety, line: s.variety >= 60 ? "Something new keeps you sharp." : s.variety <= 40 ? "A steady rhythm suits you." : "You like rhythm with some change." },
      { key: "together", lo: "Just me", hi: "Together", v: s.together, line: together ? "You draw energy from others." : s.together != null && s.together <= 40 ? "You focus best one on one." : "Either works for you." },
      { key: "compare", lo: "My own past", hi: "My age group", v: s.compare, line: peers ? "A bit of competition pushes you." : "You measure against yourself." },
      { key: "intensity", lo: "Build up", hi: "Push hard", v: s.intensity, line: push ? "You like finding your limit." : s.intensity != null && s.intensity <= 40 ? "You do best building up to hard work." : "You'll push once you're set up." }
    ].filter(function (b) { return b.v != null; });

    var str = [];
    if (s.autonomy != null && s.autonomy >= 65) str.push([s.autonomy, "You train for your own reasons. That is the strongest base for staying with it."]);
    if (s.efficacy != null && s.efficacy >= 70) str.push([s.efficacy, "You expect to keep training when life gets in the way."]);
    if (s.intensity != null && s.intensity >= 65) str.push([s.intensity, "You handle hard work, and ARX rewards it."]);
    if (s.variety <= 35) str.push([100 - s.variety, "Consistency. A set rhythm is the most reliable way to build a habit."]);
    if (s.variety >= 65) str.push([s.variety, "You adapt quickly to new challenges."]);
    if (s.numbers >= 65) str.push([s.numbers, "You use feedback well. Your reports will show you exactly what is working."]);
    if (s.numbers <= 35) str.push([100 - s.numbers, "You build strong coaching relationships, and that keeps you accountable."]);
    if (together) str.push([s.together, "You draw energy from the people around you."]);
    if (s.confidence != null && s.confidence >= 8) str.push([s.confidence * 10, "You're confident about the next 12 weeks."]);
    str.sort(function (x, y) { return y[0] - x[0]; });
    var strengths = str.slice(0, 3).map(function (x) { return x[1]; });
    if (!strengths.length) strengths = ["You're open to being coached, which lets your trainer fit the plan to you."];

    var low = Object.keys(SITUATIONS).filter(function (k) { return typeof a[k] === "number" && a[k] <= 3; })
      .sort(function (x, y) { return a[x] - a[y]; }).slice(0, 2);
    var backup = low.map(function (k) { return SITUATIONS[k]; });
    if (a.ts_ifthen) backup.push(["Your plan, in your words", a.ts_ifthen]);
    if (has(a, "barriers", "time") && !low.some(function (k) { return k === "se_busy"; })) backup.push(["When time is short", "A booked slot beats a free one. Your sessions run about 20 to 30 minutes, and a short one still counts."]);
    if (!backup.length) backup.push(["Your check-ins", "Your trainer checks in at every session, so small slips get caught early."]);

    var BOOK = { routine: "Same days and times each week, booked ahead. ", variety: "A rotation across the studio's equipment. ",
                 mix: "Mostly the same days and times, with one rotating session each week. " };
    var DAY30 = { routine: "Same block, with targets raised.", variety: "A new program block.", mix: "Your core block with targets raised, plus one new piece." };
    var timeline = [
      ["Weeks 1 and 2", BOOK[pace] +
        (!easeIn ? "You'll find your limit on ARX early, form first." : "ARX stays below max effort while you learn each movement.")],
      ["Day 5 to 14", "Your Master Training Consultation. Your trainer builds your plan around this profile."],
      ["Day 15", "Your first strength report: " + { full: "every number.", key: "the key numbers.", simple: "a clear on-track check." }[detailOf(a)]],
      ["Day 30", "Body scan. " + DAY30[pace]],
      ["Day 45", "Strength update and a check-in on your goal."],
      ["Day 60", "Body scan, and your progress so far side by side."],
      ["Day 90", "Longevity Check 2, and your plan for the next 90 days."]
    ];
    var settings = [
      ["Reports", { full: "Every number, with the science behind it.", key: "The key numbers, with a sentence or two of why.", simple: "A clear on-track check and what to do next." }[detailOf(a)]],
      ["Progress", peers ? "Your own numbers, plus where you rank for your age." : "Measured against your own past numbers."],
      ["First two weeks", !easeIn ? "We find your limit early." : "We build you up to full effort."],
      ["Coaching", coachingOf(a)]
    ];
    var TIMES = TIME_LABEL;
    if (scheduleOf(a)) settings.push(["When you train", scheduleOf(a)]);
    if (ctx.plan_format) settings.push(["Your plan", sharedLabel("plan_format", ctx.plan_format) + "."]);

    /* ---- trainer brief ---- */
    var r = risk(s, a);
    var flags = [];
    if (s.motives.ex != null && s.motives.ex >= 4) flags.push("MOTIVATION_OUTSIDE: help them name their own reason at the consult");
    if (s.motives.ij != null && s.motives.ij >= 4 && (s.motives.int || 0) < 3) flags.push("MOTIVATION_GUILT: tie sessions to enjoyment, not obligation");
    if (easeIn) flags.push("EASE_IN: ARX below max for weeks 1 and 2, end each session on the easiest piece");
    if (has(a, "ts_before", "results") || has(a, "barriers", "unsure") || (a.se_progress && a.se_progress <= 2)) flags.push("EARLY_WIN: point out a strength gain by session 3");
    if ((has(a, "ts_before", "bored") || s.variety >= 50) && pace !== "variety") flags.push("BOREDOM_RISK: plan the day 30 change early");
    if (has(a, "barriers", "pain")) flags.push("TRAIN_AROUND: pain or injury held them back before; read the health answers before session 1");
    if (has(a, "barriers", "time")) flags.push("TIME: time held them back before; book fixed slots ahead and keep sessions tight");
    if (a.push_style === "hard" && s.intensity != null && s.intensity < 50) flags.push("PUSH_MISMATCH: asks to be pushed hard but scores low on effort; push the next rep, not the load");
    if (r.level !== "Low") flags.push("ADHERENCE_" + r.level.toUpperCase() + ": " + r.drivers.join("; "));
    var openers = [];
    openers.push({ optimizer: "Which number matters most to you right now?", explorer: "What do you want to try first?",
                   anchor: "Which days and times will you protect every week?", connector: "Is there someone you'd like to bring along?" }[s.id]);
    if (supportStrong) openers.push({ optimizer: "Which number would you like to see move first?", explorer: "Is there something new you'd like to try along the way?",
                   anchor: "Which session would you like to keep the same every week?", connector: "Would training alongside someone help?" }[s.second]);
    if (s.drive === "ex" || s.drive === "ij") openers.push("If no one else were asking, what would make this worth it for you?");
    else openers.push("What will be different in your life a year from now if this works?");
    if (ctx.why_now) openers.push("They wrote: \u201c" + String(ctx.why_now).trim().slice(0, 140).replace(/[.!\s]+$/, "") + ".\u201d Ask: what would tell you it is working?");
    if (low.length) openers.push("What's your plan for weeks when " + SITUATIONS[low[0]][0].replace(/^When /, "").replace("you're", "you are") + "?");
    var setup = [
      { routine: "Book recurring same-day, same-time slots for weeks 1 to 4", variety: "Book a rotation across modalities for weeks 1 to 4",
        mix: "Book recurring slots for weeks 1 to 4 with one rotating session a week" }[pace] + (scheduleOf(a) ? " (" + scheduleOf(a).replace(/\.$/, "") + ")" : ""),
      !easeIn ? "ARX: find their limit early, form first" : "ARX: below max for weeks 1 and 2" + (a.push_style === "hard" ? " (they asked to be pushed hard: push effort and form, not load)" : ""),
      "Reports: " + detailOf(a) + " detail",
      peers ? "Percentiles and Vestaboard: on" : "Percentiles and Vestaboard: off",
      "Missed week: " + { numbers: pace === "variety" ? "note with something new to try" : "data note with distance to next report", people: "personal trainer text",
        both: "personal trainer text with their latest numbers" }[fuelM],
      "Day 30: " + { routine: "same block, higher targets", variety: "new program block", mix: "core block, higher targets, plus one new piece" }[pace],
      ([a.coach_style, a.push_style, a.talk_style].filter(Boolean).length ? "Coaching: " + ["coach_style", "push_style", "talk_style", "why_style"].filter(function (k) { return a[k]; }).map(function (k) { return sharedLabel(k, a[k]).toLowerCase(); }).join("; ")
        : "Coaching voice: " + (rk(a, "ts_voice").join(" then ") || "explain"))
    ];
    if (together) setup.push("Offer partner sessions or the partner SmartStart");
    var obs = rk(a, "ts_obstacle").filter(function (x) { return OB_LABEL[x]; }).map(function (x) { return OB_LABEL[x]; });
    var f = function (x) { return x == null ? "n/a" : x; };
    var team = [
      "Training Style: " + st.name + " " + s.share[s.id] + "%, supporting " + st2.name + " " + s.share[s.second] + "%" + (s.close ? " (close)" : "") +
        ". Blend: " + blend.map(function (b) { return b.name.replace("The ", "") + " " + b.pct; }).join(", ") +
        (rk(a, "ts_draw").length ? ". Their own ranking: " + rk(a, "ts_draw").map(function (x) { return STYLES[x].name.replace("The ", ""); }).join(" > ") : "") +
        ". Adherence risk: " + r.level + (r.drivers.length ? " (" + r.drivers.join("; ") + ")" : ""),
      "Scores 0-100: numbers " + f(s.numbers) + ", variety " + f(s.variety) + ", together " + f(s.together) + ", compare " + f(s.compare) +
        ", intensity " + f(s.intensity) + ", own motivation " + f(s.autonomy) + ", barrier confidence " + f(s.efficacy) + ". Confidence " + f(s.confidence) + "/10",
      "Main drive: " + { int: "enjoyment", id: "values health and ageing", ij: "self-standard / guilt", ex: "someone else's push" }[s.drive],
      "Set up: " + setup.join("; "),
      "Consult openers: " + openers.join(" | ")
    ];
    if (obs.length) team.push("Likely obstacle: " + obs.join(", ") + (a.ts_ifthen ? ". Their plan: " + a.ts_ifthen : ". No plan written"));
    if (a.ts_goal) team.push("Their one-year goal: " + a.ts_goal);
    var earlier = ["first90", "still_doing", "goal_primary", "start_point", "train_sport", "activities"].filter(function (k) { return ctx[k] != null && ctx[k] !== "" && !(Array.isArray(ctx[k]) && !ctx[k].length); })
      .map(function (k) { return CONTEXT[k].short + ": " + sharedLabel(k, ctx[k]); });
    if (ctx.why_now) earlier.unshift("Why now, in their words: " + ctx.why_now);
    if (rk(a, "barriers").length) earlier.push("Held back before by: " + sharedLabel("barriers", a.barriers));
    if (earlier.length) team.push("From Goals and Readiness and the Program Finder: " + earlier.join(" | "));

    return {
      style: s.id, second: s.second, st: st, st2: st2, supportStrong: supportStrong, blend: blend,
      scores: s, between: between, bars: bars, drive: drives.join(" "), goal: a.ts_goal || "",
      words: (function () {
        var w = [];
        if (ctx.why_now) w.push(["Why you started", String(ctx.why_now)]);
        if (a.ts_goal) w.push(["In a year", a.ts_goal]);
        if (ctx.first90) w.push(["Your first 90 days", sharedLabel("first90", ctx.first90)]);
        if (ctx.still_doing && ctx.still_doing.length) w.push(["Twenty years from now", sharedLabel("still_doing", ctx.still_doing)]);
        return w;
      })(),
      firstName: ctx.name ? String(ctx.name).trim().split(/\s+/)[0] : "",
      strengths: strengths, backup: backup, timeline: timeline, settings: settings,
      risk: r, flags: flags, openers: openers, setup: setup, team: team, earlier: earlier,
      headline: "You're " + st.art + (supportStrong ? ", with " + st2.art.replace(/^an? /, function (x) { return x; }) + " side." : "."),
      insights: ["Training Style: " + st.name + (supportStrong ? ", with " + st2.name.replace("The ", "") + " side" : "") + ".", "Strength to build on: " + strengths[0]],
      fields: { ts_style: st.name, ts_risk: r.level, ts_risk_points: r.points, ts_numbers: s.numbers, ts_variety: s.variety, ts_together: s.together,
                ts_compare: s.compare, ts_intensity: s.intensity, ts_autonomy: s.autonomy, ts_efficacy: s.efficacy, ts_confidence: s.confidence,
                ts_style_2: st2.name, ts_share_1: s.share[s.id], ts_share_2: s.share[s.second],
                ts_share_optimizer: s.share.optimizer, ts_share_explorer: s.share.explorer, ts_share_anchor: s.share.anchor, ts_share_connector: s.share.connector,
                ts_ranked: rk(a, "ts_draw").join(" > ") || null,
                ts_drive: s.drive, ts_detail: detailOf(a), ts_coaching: coachingOf(a), ts_schedule: scheduleOf(a) || null,
                ts_barriers: rk(a, "barriers").join(", ") || null, ts_prefilled: (ctx._onFile || []).join(", ") || null }
    };
  }

  var api = { VERSION: VERSION, SCREENS: SCREENS, ITEMS: ITEMS, STYLES: STYLES, LIKE: LIKE, SURE: SURE,
              SHARED_Q: SHARED_Q, CONTEXT: CONTEXT, sharedLabel: sharedLabel,
              score: score, risk: risk, result: result, visible: visible, answered: answered };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TS = api;
})(this);
