/* Leaderboard page + home "Current record holders". No dependencies.
   All API strings go through textContent. Add ?mock=1 to use built-in sample data. */
(function () {
  "use strict";

  var API = (typeof window !== "undefined" && window.IQ_API) || "https://license.kuudra.net/api/v1/runs";
  var MOCK = typeof location !== "undefined" && new URLSearchParams(location.search).get("mock") === "1";
  var CATS = [
    { id: "daily", label: "Daily", color: "#FFE259" },
    { id: "weekly", label: "Weekly", color: "#4FACFE" },
    { id: "monthly", label: "Monthly", color: "#B58CFF" },
    { id: "lifetime", label: "Lifetime", color: "#FFD700" }
  ];
  // API key and label, in run order. phasesMs is an object keyed by these API names.
  var PHASES = [
    ["SUPPLIES", "Supplies"], ["BUILD", "Build"], ["EATEN", "Eaten"], ["STUN", "Stun"],
    ["DPS", "DPS"], ["SKIP", "Skip"], ["BOSS", "Boss"]
  ];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function fmtTime(ms) { return (ms / 1000).toFixed(2) + "s"; }

  /* Minecraft chat colors, and the same color tiers as the in-game hover (CustomSplitsWidget,
     RunsFormat.supplyTimeColor, FreshersTimerWidget). */
  var MC = {
    white: "#FFFFFF", darkPurple: "#AA00AA", blue: "#5555FF", green: "#55FF55", darkGreen: "#00AA00",
    gold: "#FFAA00", yellow: "#FFFF55", red: "#FF5555", darkRed: "#AA0000",
    aqua: "#55FFFF", darkAqua: "#00AAAA", gray: "#AAAAAA", darkGray: "#555555"
  };
  var TIERS = [MC.white, MC.darkPurple, MC.blue, MC.green, MC.gold, MC.red];
  function tier(sec, th) {
    if (sec <= 0) return MC.white;
    for (var i = 0; i < th.length; i++) if (sec <= th[i]) return TIERS[i];
    return MC.darkRed;
  }
  var PHASE_TH = {
    SUPPLIES: [22.0, 23.0, 24.6, 27.0, 30.0, 34.0], BUILD: [12, 13.5, 15.0, 17.0, 19.0, 20.0],
    EATEN: [4.0, 4.4, 5.0, 5.5, 6.0, 7.0], STUN: [0, 0, 0, 0.1, 0.3, 0.8],
    DPS: [2.5, 3.2, 3.6, 3.8, 4.2, 4.5], SKIP: [3.5, 4.0, 4.6, 4.8, 5.0, 5.2], BOSS: [1.7, 2.0, 2.3, 2.8, 3.3, 4.0]
  };
  function tierColor(ms) {
    var s = ms / 1000;
    if (s <= 0) return MC.white;
    if (s >= 52.5 && s <= 59.0) return MC.blue;
    if (s >= 50.0 && s <= 52.49) return MC.darkPurple;
    return tier(s, [50.0, 52.49, 59.49, 65.0, 70.0, 80.0]);
  }
  function supplyColor(ms) {
    if (ms < 19000) return MC.white;
    if (ms < 20000) return MC.darkPurple;
    if (ms < 22600) return MC.blue;
    if (ms < 25000) return MC.green;
    if (ms < 28000) return MC.darkGreen;
    if (ms < 32000) return MC.yellow;
    return MC.red;
  }
  function freshColor(sec) {
    if (sec <= 5) return MC.blue;
    if (sec <= 7) return MC.green;
    if (sec <= 9) return MC.gold;
    return MC.red;
  }
  function colored(text, color, bold) {
    var s = el("span", bold ? "mc-b" : null, text);
    s.style.color = color;
    return s;
  }

  function rel(ts) {
    var s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return "just now";
    var m = Math.floor(s / 60); if (m < 60) return m + " min ago";
    var h = Math.floor(m / 60); if (h < 24) return h + " h ago";
    var d = Math.floor(h / 24); if (d < 30) return d + " d ago";
    var mo = Math.floor(d / 30); if (mo < 12) return mo + " mo ago";
    return Math.floor(d / 365) + " y ago";
  }

  function partyNames(e) {
    return (e.party || []).map(function (p) { return p.name || "Unknown"; }).join(", ");
  }

  // Party names as profile links (plain text when a member has no uuid). Names go in via textContent.
  function partyNode(e) {
    var box = el("span", "lb-party");
    (e.party || []).forEach(function (p, i) {
      if (i) box.appendChild(document.createTextNode(", "));
      var name = p.name || "Unknown";
      if (typeof p.uuid === "string" && p.uuid) {
        var a = el("a", null, name);
        a.href = "player.html?uuid=" + encodeURIComponent(p.uuid) + (MOCK ? "&mock=1" : "");
        a.addEventListener("click", function (ev) { ev.stopPropagation(); });
        a.addEventListener("keydown", function (ev) { ev.stopPropagation(); });
        box.appendChild(a);
      } else {
        box.appendChild(document.createTextNode(name));
      }
    });
    return box;
  }

  /* ── Hypixel civil dates (UTC-4, no DST), no libraries ──
     A civil date is "YYYY-MM-DD". Shift epoch by -4h and read the getUTC* fields. */
  var HOUR = 3600000, DAY = 24 * HOUR, OFF = 4 * HOUR;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function civilOf(ms) { return fromUtc(ms - OFF); }
  function fromUtc(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate()); }
  function toUtc(s) { var p = s.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function validDate(s) { return typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && fromUtc(toUtc(s)) === s; }
  function startOf(period, s) {
    var t = toUtc(s);
    if (period === "weekly") return fromUtc(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY); // Monday
    if (period === "monthly") return s.slice(0, 8) + "01";
    return s;
  }
  function shiftStart(period, s, dir) { // s = a period start; returns the previous (-1) or next (+1) period start
    var t = toUtc(s);
    if (period === "weekly") return fromUtc(t + dir * 7 * DAY);
    if (period === "monthly") { var d = new Date(t); return fromUtc(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + dir, 1)); }
    return fromUtc(t + dir * DAY);
  }
  function startMs(period, s) { return toUtc(startOf(period, s)) + OFF; }
  function endMs(period, s) { return toUtc(shiftStart(period, startOf(period, s), 1)) + OFF; }
  function dayLabel(s, year) {
    var p = s.split("-");
    return MONTHS[+p[1] - 1].slice(0, 3) + " " + (+p[2]) + (year ? ", " + p[0] : "");
  }
  function rangeLabel(period, s) {
    var a = startOf(period, s);
    if (period === "daily") return dayLabel(a, true);
    if (period === "monthly") return MONTHS[+a.slice(5, 7) - 1] + " " + a.slice(0, 4);
    var b = fromUtc(toUtc(a) + 6 * DAY), span = a.slice(0, 4) !== b.slice(0, 4);
    return dayLabel(a, span) + " - " + dayLabel(b, span);
  }
  function resetsIn(ms) {
    var m = Math.max(1, Math.ceil(ms / 60000));
    if (m < 60) return m + "m";
    var h = Math.floor(m / 60);
    return h >= 48 ? Math.floor(h / 24) + "d " + (h % 24) + "h" : h + "h";
  }
  var OPEN_LABEL = { daily: "Today", weekly: "This week", monthly: "This month" };
  var UNIT = { daily: "day", weekly: "week", monthly: "month" };

  if (typeof window !== "undefined") { // the Completions tab (completions.js) uses the same dates
    window.IQDates = { civilOf: civilOf, validDate: validDate, startOf: startOf, shiftStart: shiftStart, endMs: endMs, rangeLabel: rangeLabel, resetsIn: resetsIn, OPEN_LABEL: OPEN_LABEL, UNIT: UNIT };
  }

  if (typeof document === "undefined") { // node: expose the date helpers for checks
    module.exports = { civilOf: civilOf, validDate: validDate, startOf: startOf, shiftStart: shiftStart, startMs: startMs, endMs: endMs, rangeLabel: rangeLabel, resetsIn: resetsIn };
    return;
  }

  /* ── mock data: exactly the shape of GET /leaderboard and GET /records (vps/iq-runs records.ts toEntry) ── */
  function mockEntries(n, seed, base, step) {
    seed = seed || 0;
    base = base || Date.now();
    step = step || 5 * HOUR;
    var names = ["DarkJota", "IQSupporter", "Kuudrazz", "Nyx", "Foxy", "Wren", "Taro", "Mika"];
    var out = [];
    for (var i = 0; i < n; i++) {
      var ms = 49800 + (seed % 1500) + i * 1450 + (i % 3) * 210;
      var party = [0, 1, 2, 3].map(function (k) {
        var nm = names[(i + k + seed) % names.length];
        if (i === 2 && k === 3) nm = "<img src=x onerror=alert(1)>"; // must render as text
        return { uuid: i === 4 && k === 3 ? null : "0000000" + i + "-0000-4000-8000-00000000000" + k, name: nm };
      });
      // Object keyed by phase, summing to the official time (BOSS takes the rest).
      var phasesMs = {}, used = 0;
      PHASES.forEach(function (ph, k) {
        var v = k === PHASES.length - 1 ? ms - used : 3000 + ((i * 37 + k * 211) % 3000);
        phasesMs[ph[0]] = v; used += v;
      });
      out.push({
        rank: i + 1, runId: 1000 + i, officialMs: ms, endedAt: base - (i + 1) * step,
        status: i % 4 === 3 ? "UNVERIFIED" : "VERIFIED", test: false, verifiedBy: i % 4 === 3 ? 1 : 3,
        party: party, phasesMs: phasesMs, stunner: i === 1 ? undefined : party[(i + 1) % 4],
        supplies: party.slice(0, 3).map(function (p, k) { return { uuid: k === 2 ? null : p.uuid, name: p.name, atMs: 4000 + k * 1200 }; }),
        fresh: party.slice(0, 2).map(function (p, k) { return { uuid: null, name: p.name, atMs: 9000 + k * 900, buildProgress: 61 + k * 4 }; })
      });
    }
    return out;
  }
  function mockFetch(path) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        if (path.indexOf("/records") === 0) {
          var recs = {};
          CATS.forEach(function (c, i) { var e = mockEntries(1)[0]; e.officialMs = 50900 - i * 700; e.phasesMs.BOSS -= i * 700; recs[c.id] = e; });
          recs.daily = null; // an empty category is null
          resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ generatedAt: Date.now(), records: recs }); } });
        } else {
          var p = /period=(\w+)/.exec(path), d = /date=([\d-]+)/.exec(path);
          var period = p ? p[1] : "daily", now = Date.now();
          var body = { period: period, generatedAt: now, periodStart: null, periodEnd: null, closed: false };
          var date = d && d[1];
          if (date && (!validDate(date) || (period !== "lifetime" && startMs(period, date) > now))) {
            resolve({ ok: false, status: 400, json: function () { return Promise.resolve({ error: "bad_date" }); } });
            return;
          }
          var count = 10, seed = 0, ebase = now, step = 5 * HOUR;
          if (period !== "lifetime") {
            var ref = date || civilOf(now);
            body.periodStart = startMs(period, ref);
            body.periodEnd = endMs(period, ref);
            body.closed = body.periodEnd + 10 * 60000 <= now;
            if (body.closed) {
              seed = Math.floor(toUtc(startOf(period, ref)) / DAY) % 97;
              ebase = body.periodEnd - 30 * 60000;
              step = (body.periodEnd - body.periodStart) / 14;
            } else if (period === "monthly" && !date) {
              count = 0; // keeps the empty state reachable
            }
          }
          if (count) count = /unique=0/.test(path) ? 23 : 14; // more than one page, fewer with one run per party
          var off = +((/offset=(\d+)/.exec(path) || [])[1] || 0);
          body.unique = !/unique=0/.test(path);
          body.offset = off;
          body.total = count;
          body.entries = mockEntries(count, seed, ebase, step).slice(off, off + 10);
          resolve({ ok: true, status: 200, json: function () { return Promise.resolve(body); } });
        }
      }, 250);
    });
  }
  function api(path) {
    return MOCK ? mockFetch(path) : fetch(API + path, { headers: { Accept: "application/json" } });
  }

  /* ── leaderboard page ── */
  // Same layout and colors as the in-game run hover (RunHover.text).
  function heading(text, extra) {
    var h = el("h4", null, text);
    if (extra) extra.forEach(function (n) { h.appendChild(n); });
    return h;
  }
  // One inline line, like a chat line: label, separator, value.
  function line(label, sep, value) {
    var l = el("div", "lb-line");
    l.appendChild(label);
    if (sep) l.appendChild(sep);
    if (value) l.appendChild(value);
    return l;
  }
  function dash() { return colored("-", MC.darkGray); }

  function detailBlock(e) {
    var box = el("div", "lb-detail");
    var p = e.phasesMs || {};
    box.appendChild(heading("Splits"));
    PHASES.forEach(function (ph) {
      var ms = p[ph[0]];
      var l = line(colored(ph[1], MC.darkAqua), colored(": ", MC.darkGray), typeof ms === "number" && ms > 0
        ? colored((ms / 1000).toFixed(2) + "s", tier(ms / 1000, PHASE_TH[ph[0]])) : dash());
      // The stunner: who Kuudra ate. Unknown on runs sent by older IQ versions.
      if (ph[0] === "EATEN" && e.stunner && e.stunner.name) {
        l.appendChild(colored(" (", MC.darkGray));
        l.appendChild(colored(e.stunner.name, MC.white));
        l.appendChild(colored(")", MC.darkGray));
      }
      box.appendChild(l);
    });

    var sup = (e.supplies || []).slice().sort(function (a, b) { return a.atMs - b.atMs; });
    box.appendChild(heading("Supply Times ", [colored("(", MC.darkGray), colored(String(sup.length), MC.green),
      colored("/", MC.darkGray), colored("6", MC.green), colored(")", MC.darkGray)]));
    if (!sup.length) box.appendChild(line(dash()));
    sup.forEach(function (s, i) {
      var label = el("span");
      label.appendChild(colored(s.name || "Unknown", MC.white));
      label.appendChild(colored(" (", MC.darkGray));
      label.appendChild(colored(String(i + 1), MC.gray));
      label.appendChild(colored("/", MC.darkGray));
      label.appendChild(colored("6", MC.gray));
      label.appendChild(colored(") ", MC.darkGray));
      box.appendChild(line(label, null, colored((s.atMs / 1000).toFixed(2) + "s", supplyColor(s.atMs), true)));
    });

    // Fresh times count from the start of build, like the in-game hover.
    var fresh = e.fresh || [], buildStart = typeof p.SUPPLIES === "number" ? p.SUPPLIES : 0;
    box.appendChild(heading("Fresh Times ", [colored("(", MC.darkGray), colored(String(fresh.length), MC.yellow), colored(")", MC.darkGray)]));
    if (!fresh.length) box.appendChild(line(dash()));
    fresh.forEach(function (f) {
      var sec = Math.max(0, f.atMs - buildStart) / 1000;
      box.appendChild(line(colored(f.name || "Unknown", MC.white), colored(" - ", MC.darkGray), colored(sec.toFixed(2) + "s", freshColor(sec), true)));
    });
    return box;
  }

  // Power Ranking points per place (#1 gets all, #10 a tenth); lifetime gives none.
  var PTS = { daily: 10, weekly: 100, monthly: 3000 };

  function row(e, pts) {
    var r = el("div", "lb-row");
    // div, not button: the party names inside are links
    var main = el("div", "lb-main");
    main.setAttribute("role", "button");
    main.tabIndex = 0;
    main.setAttribute("aria-expanded", "false");
    main.appendChild(el("span", "lb-rank", "#" + e.rank));
    var t = el("span", "lb-time", fmtTime(e.officialMs));
    t.style.color = tierColor(e.officialMs);
    main.appendChild(t);
    main.appendChild(partyNode(e));
    var meta = el("span", "lb-meta");
    if (e.status === "UNVERIFIED") meta.appendChild(el("span", "lb-unv", "unverified"));
    if (pts) {
      var ps = el("span", "pr-stat");
      ps.appendChild(el("b", null, "+" + pts.toLocaleString("en-US")));
      ps.appendChild(document.createTextNode(" pts at the end"));
      meta.appendChild(ps);
    }
    meta.appendChild(el("span", "lb-ago", rel(e.endedAt)));
    main.appendChild(meta);
    r.appendChild(main);
    r.appendChild(detailBlock(e));
    function toggle() {
      var open = r.classList.toggle("open");
      main.setAttribute("aria-expanded", open ? "true" : "false");
    }
    main.addEventListener("click", toggle);
    main.addEventListener("keydown", function (ev) {
      if (ev.target !== main) return;
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(); }
    });
    return r;
  }

  function initPage() {
    var host = document.getElementById("lbBody");
    if (!host) return;
    var tabs = document.querySelectorAll("#lbTabs .feat-tab");
    var foot = document.getElementById("lbFoot");
    var hist = document.getElementById("lbHist");
    var prevBtn = document.getElementById("lbPrev");
    var nextBtn = document.getElementById("lbNext");
    var when = document.getElementById("lbWhen");
    var period = "daily";
    var date = null; // civil date inside the wanted period; null = current period
    var closedNote = ""; // from the last response
    var unique = true; // one run per party (what Power Ranking scores); off = every run
    var page = 0; // 10 runs a page
    var uniqueBox = document.getElementById("lbUnique");
    var pager = document.getElementById("lbPager"), pgInfo = document.getElementById("lbPgInfo");
    var pgPrev = document.getElementById("lbPgPrev"), pgNext = document.getElementById("lbPgNext");
    var seq = 0;
    var view = "runs"; // "runs" or "power" (Power Ranking, run by power-ranking.js)
    var viewTabs = document.querySelectorAll("#lbViews .lb-view");
    var panels = { runs: document.getElementById("viewRuns"), power: document.getElementById("viewPower"), completions: document.getElementById("viewCompletions"), stats: document.getElementById("viewStats") };
    var titleEl = document.getElementById("lbTitle"), subEl = document.getElementById("lbSub");
    var VIEW_TEXT = {
      runs: ["Fastest Infernal Kuudra Run", "Top 10 Infernal runs done with IQ Addons. Click a run to see its splits, supply times and fresh times.", "Kuudra Leaderboard - IQ Addons"],
      power: ["Power Ranking", "Points from every Daily, Weekly and Monthly top 10, all added up. The more often you finish near the top, the higher you go.", "Power Ranking - IQ Addons"],
      completions: ["Most Infernal Completions", "Every Infernal you complete with IQ counts, no matter the time. The top 10 of each Daily, Weekly and Monthly get Power Ranking points too.", "Completions - IQ Addons"],
      stats: ["Stats Leaderboard", "Everyone who plays with IQ, all time. Averages from every Infernal you finish, fast or slow.", "Stats - IQ Addons"]
    };

    function showView(v) {
      if (!panels[v]) v = "runs";
      view = v;
      viewTabs.forEach(function (t) { t.setAttribute("aria-selected", t.dataset.view === v ? "true" : "false"); });
      Object.keys(panels).forEach(function (k) { if (panels[k]) panels[k].hidden = k !== v; });
      if (titleEl) titleEl.textContent = VIEW_TEXT[v][0];
      if (subEl) subEl.textContent = VIEW_TEXT[v][1];
      document.title = VIEW_TEXT[v][2];
      if (v === "runs") syncUrl();
      else if (v === "power" && window.IQPower) window.IQPower.show(); // not loaded yet on first paint: it starts itself when visible
      else if (v === "completions" && window.IQCompletions) window.IQCompletions.show();
      else if (v === "stats" && window.IQStats) window.IQStats.show();
    }
    document.querySelectorAll("[data-goto]").forEach(function (b) {
      b.addEventListener("click", function () {
        var tab = document.querySelector('#lbViews .lb-view[data-view="' + b.dataset.goto + '"]');
        if (tab) { tab.click(); window.scrollTo({ top: 0, behavior: "smooth" }); }
      });
    });
    viewTabs.forEach(function (t) {
      t.addEventListener("click", function () {
        if (t.dataset.view === view) return;
        showView(t.dataset.view);
        if (view === "runs") load(false); // it does not refresh while hidden
      });
    });

    function state(msg) {
      host.replaceChildren(el("div", "lb-state", msg));
      foot.textContent = "";
    }

    function today() { return civilOf(Date.now()); }
    function isCurrent() { return !date || startOf(period, date) === startOf(period, today()); }

    // Keep the date only while it is valid, not in the future, and not already the open period.
    function normalizeDate() {
      if (period === "lifetime" || !date || !validDate(date) || date > today() || startOf(period, date) === startOf(period, today())) date = null;
    }

    function syncUrl() {
      if (view !== "runs") return; // the Power Ranking writes its own params
      var q = new URLSearchParams();
      q.set("period", period);
      if (period !== "lifetime" && date) q.set("date", date);
      if (!unique) q.set("all", "1");
      if (page > 0) q.set("page", String(page + 1));
      if (MOCK) q.set("mock", "1");
      try { history.replaceState(null, "", "?" + q.toString()); } catch (err) { /* file:// etc. */ }
    }

    function renderBar() {
      tabs.forEach(function (t) {
        var on = t.dataset.period === period;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
      });
      if (period === "lifetime") { hist.hidden = true; return; }
      hist.hidden = false;
      var ref = date || today(), cur = isCurrent();
      prevBtn.setAttribute("aria-label", "Previous " + UNIT[period]);
      nextBtn.setAttribute("aria-label", "Next " + UNIT[period]);
      nextBtn.disabled = cur;
      var small = el("small", null);
      var nodes = [];
      if (cur) {
        nodes.push(document.createTextNode(OPEN_LABEL[period]));
        small.textContent = rangeLabel(period, ref) + " - resets in " + resetsIn(endMs(period, ref) - Date.now());
      } else {
        nodes.push(document.createTextNode(rangeLabel(period, ref)));
        small.textContent = closedNote;
      }
      nodes.push(small);
      when.replaceChildren.apply(when, nodes);
    }

    function go(newDate) {
      date = newDate;
      page = 0;
      normalizeDate();
      closedNote = "";
      renderBar();
      syncUrl();
      load(true);
    }

    function step(dir) {
      var s = shiftStart(period, startOf(period, date || today()), dir);
      go(s);
    }

    function load(initial) {
      var mine = ++seq;
      if (initial) state("Loading…");
      var qs = "/leaderboard?period=" + period + "&limit=10" + (period !== "lifetime" && date ? "&date=" + date : "") +
        "&unique=" + (unique ? "1" : "0") + (page > 0 ? "&offset=" + page * 10 : "");
      api(qs).then(function (res) {
        if (mine !== seq) return null;
        if (res.status === 503) { state("The leaderboard opens soon."); return null; }
        if (res.status === 400) { state("That date isn't available."); return null; }
        if (!res.ok) throw new Error("http " + res.status);
        return res.json();
      }).then(function (data) {
        if (!data || mine !== seq) return;
        // An older backend ignores `date` and answers with the current period; never show that under a past date.
        if (period !== "lifetime" && date && !data.periodStart) { state("That date isn't available."); return; }
        closedNote = period === "lifetime" || isCurrent() ? "" : (data.closed ? "Final results" : "Results may still change");
        renderBar();
        var entries = (data.entries || []).slice(0, 10);
        if (!entries.length && page > 0) { page = 0; syncUrl(); load(true); return; } // the list got shorter
        renderPager(typeof data.total === "number" ? data.total : null);
        if (!entries.length) { state(isCurrent() ? "No runs yet - be the first!" : "No runs recorded in this period."); return; }
        var table = el("div", "lb-table");
        // keep expanded rows open across refreshes
        var openIds = {};
        host.querySelectorAll(".lb-row.open").forEach(function (n) { openIds[n.dataset.run] = 1; });
        // Points go to each party's best run only. One run per party: the rank is the place.
        // Every run: only the first page can tell, where the first row of a party takes the next place.
        var seenParty = {}, place = 0;
        entries.forEach(function (e) {
          var key = (e.party || []).map(function (p) { return (p.uuid || "").toLowerCase(); }).sort().join(",");
          var pts = 0;
          if (PTS[period]) {
            if (unique) { if (e.rank <= 10) pts = PTS[period] * (11 - e.rank) / 10; }
            else if (page === 0 && !seenParty[key]) { seenParty[key] = 1; place++; if (place <= 10) pts = PTS[period] * (11 - place) / 10; }
          }
          var r = row(e, pts);
          r.dataset.run = e.runId;
          if (openIds[e.runId]) { r.classList.add("open"); r.querySelector(".lb-main").setAttribute("aria-expanded", "true"); }
          table.appendChild(r);
        });
        host.replaceChildren(table);
        foot.textContent = isCurrent() ? "Updates every minute - click a run for splits" : "Use the arrows to browse other days, weeks and months";
      }).catch(function () {
        if (mine !== seq) return;
        if (initial || !host.querySelector(".lb-table")) state("Couldn't load the leaderboard. Retrying soon…");
      });
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        period = tab.dataset.period;
        go(date); // keeps the date when it is not in the future; the server picks the period containing it
      });
    });
    function renderPager(total) {
      var pages = total === null ? 1 : Math.max(1, Math.ceil(total / 10));
      pager.hidden = pages < 2;
      if (pages < 2) return;
      pgInfo.textContent = "Page " + (page + 1) + " of " + pages;
      pgPrev.disabled = page === 0;
      pgNext.disabled = page + 1 >= pages;
    }
    function turn(dir) {
      page = Math.max(0, page + dir);
      syncUrl();
      load(true);
      var top = host.getBoundingClientRect().top + window.scrollY - 140;
      if (window.scrollY > top) window.scrollTo({ top: top, behavior: "smooth" });
    }
    pgPrev.addEventListener("click", function () { if (!pgPrev.disabled) turn(-1); });
    pgNext.addEventListener("click", function () { if (!pgNext.disabled) turn(1); });
    uniqueBox.addEventListener("change", function () {
      unique = uniqueBox.checked;
      page = 0;
      syncUrl();
      load(true);
    });

    prevBtn.addEventListener("click", function () { step(-1); });
    nextBtn.addEventListener("click", function () { if (!nextBtn.disabled) step(1); });

    var qp = new URLSearchParams(location.search);
    if (CATS.some(function (c) { return c.id === qp.get("period"); })) period = qp.get("period");
    date = qp.get("date");
    unique = qp.get("all") !== "1";
    uniqueBox.checked = unique;
    page = Math.max(0, (parseInt(qp.get("page"), 10) || 1) - 1);
    normalizeDate();
    renderBar();
    showView(["power", "completions", "stats"].indexOf(qp.get("view")) >= 0 ? qp.get("view") : "runs");
    load(true);
    setInterval(function () { if (!document.hidden && view === "runs") load(false); }, 60000);
  }

  /* ── home: record holders ── */
  function initRecords() {
    var sec = document.getElementById("records");
    var grid = document.getElementById("recGrid");
    if (!sec || !grid) return;
    api("/records").then(function (res) {
      if (!res.ok) return null; // 503 or anything else: stay hidden
      return res.json();
    }).then(function (data) {
      if (!data || !data.records) return;
      var any = false;
      grid.replaceChildren();
      CATS.forEach(function (c) {
        var e = data.records[c.id];
        var card = el("a", "card rec-card");
        card.href = "leaderboard.html";
        var cat = el("div", "rec-cat", c.label);
        cat.style.color = c.color;
        card.appendChild(cat);
        if (e) {
          any = true;
          var t = el("div", "rec-time", fmtTime(e.officialMs));
          t.style.color = tierColor(e.officialMs);
          card.appendChild(t);
          card.appendChild(el("div", "rec-party", partyNames(e)));
        } else {
          card.appendChild(el("div", "rec-time", "N/A"));
          card.appendChild(el("div", "rec-party", "No run yet"));
        }
        grid.appendChild(card);
      });
      if (any) sec.hidden = false;
    }).catch(function () { /* stay hidden */ });
  }

  initPage();
  initRecords();
})();
