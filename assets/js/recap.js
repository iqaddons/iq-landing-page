/* Recap page: what everyone did together in a month or week (GET /recap). Same numbers as the Discord post and
   /iq recap in game. All API strings go through textContent. Add ?mock=1 for sample data. */
(function () {
  "use strict";

  var API = (typeof window !== "undefined" && window.IQ_API) || "https://license.kuudra.net/api/v1/runs";
  var QP = new URLSearchParams(location.search), MOCK = QP.get("mock") === "1";
  var DAY = 24 * 3600000, OFF = 4 * 3600000; // Hypixel days: UTC-4, no DST
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var STATS = [["run", "Run Time"], ["second", "Second Supply"], ["pull", "Pull"], ["eaten", "Eaten"]];
  /* Minecraft color codes of the ranks */
  var RANK = { "0": "#555555", "1": "#5555FF", "2": "#00AA00", "3": "#00AAAA", "4": "#AA0000", "5": "#AA00AA", "6": "#FFAA00", "7": "#AAAAAA", "8": "#555555", "9": "#5555FF", a: "#55FF55", b: "#55FFFF", c: "#FF5555", d: "#FF55FF", e: "#FFFF55", f: "#FFFFFF" };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function secs(ms) { return (ms / 1000).toFixed(2) + "s"; }
  function runs(n) { return num(n) + (n === 1 ? " run" : " runs"); }
  function civil(ms) { return new Date(ms - OFF); }
  function day(ms, year) { var d = civil(ms); return MONTHS[d.getUTCMonth()].slice(0, 3) + " " + d.getUTCDate() + (year ? ", " + d.getUTCFullYear() : ""); }
  function dates(period, start, end) {
    if (period === "monthly") return MONTHS[civil(start).getUTCMonth()] + " " + civil(start).getUTCFullYear();
    return day(start, civil(start).getUTCFullYear() !== civil(end - 1).getUTCFullYear()) + " to " + day(end - 1, true);
  }

  function person(p) {
    var name = p.name || "Unknown", e = el(p.uuid ? "a" : "span", null, name);
    if (p.uuid) e.href = "player.html?uuid=" + encodeURIComponent(p.uuid);
    if (RANK[p.color]) e.style.color = RANK[p.color];
    return e;
  }
  function people(list, note) {
    var s = el("span");
    list.forEach(function (p, i) { if (i) s.appendChild(document.createTextNode(", ")); s.appendChild(person(p)); });
    if (note) s.appendChild(el("small", null, " (" + note + ")"));
    return s;
  }

  function row(box, label, value, extra) {
    var r = el("div", "rc-row");
    r.appendChild(el("span", null, label));
    if (extra && typeof extra === "string") r.appendChild(el("small", null, extra));
    r.appendChild(el("b", null, value));
    if (extra && typeof extra !== "string") r.appendChild(extra);
    box.appendChild(r);
  }
  function bestRows(box, title, note, by, stats, everyone) {
    stats = stats.filter(function (s) { return (by[s[0]] || []).length; });
    if (!stats.length) return;
    var h = el("h2", null, title);
    if (note) h.appendChild(el("small", null, note));
    box.appendChild(h);
    stats.forEach(function (s) {
      var r = el("div", "rc-best");
      var label = el("span", null, s[1]);
      if (everyone && everyone[s[0]] != null) label.appendChild(el("small", null, "everyone " + secs(everyone[s[0]])));
      r.appendChild(label);
      by[s[0]].forEach(function (x) {
        var c = el("div");
        c.appendChild(el("b", null, secs(x.ms)));
        var who = el("span", "who");
        who.appendChild(person(x));
        c.appendChild(who);
        r.appendChild(c);
      });
      box.appendChild(r);
    });
  }

  function count(n, one, many) { return num(n) + " " + (n === 1 ? one : many); }

  /** Runs of each day as bars; days before the full tracking are left out. */
  function chart(r) {
    var by = {}, from = Math.max(r.start, r.fullFrom || 0), to = Math.min(r.end, Date.now() > r.start ? Math.max(Date.now(), r.start + DAY) : r.end), box = el("section", "rc-wide"), bars = el("div", "rc-days"), max = 1;
    r.days.forEach(function (d) { by[d.day] = d.runs; max = Math.max(max, d.runs); });
    if (r.days.length < 2) return null;
    box.appendChild(el("h2", null, "Runs per Day"));
    for (var t = from; t < to; t += DAY) {
      var n = by[civil(t).toISOString().slice(0, 10)] || 0, c = el("div", "rc-day"), bar = el("i");
      c.title = day(t, true) + ": " + runs(n);
      bar.style.height = Math.round(n / max * 100) + "%";
      c.appendChild(el("b", null, n >= 10000 ? Math.round(n / 1000) + "k" : num(n)));
      c.appendChild(bar);
      c.appendChild(el("span", null, String(civil(t).getUTCDate())));
      bars.appendChild(c);
    }
    box.appendChild(bars);
    return box;
  }

  /** What is missing from a period that was not tracked from its start. */
  function partial(period, r) {
    var out = [];
    if (r.launchedAt) out.push("Not a full " + (period === "weekly" ? "week" : "month") + ": tracking opened to everyone on " + day(r.launchedAt) + ".");
    if (r.fullFrom != null && r.fullFrom < r.end) out.push("Averages, parties, time and busiest times are only complete from " + day(r.fullFrom) + " on.");
    return out.join(" ");
  }

  function render(r) {
    var root = el("div", "rc"), left = el("section"), right = el("section"), wide = el("section", "rc-wide");
    left.appendChild(el("h2", null, "Everyone"));
    row(left, "Total Runs", num(r.runs));
    row(left, "Sub 60 Runs", num(r.sub60), r.sub60Players ? "by " + count(r.sub60Players, "player", "players") : null);
    row(left, "Sub 55 Runs", num(r.sub55));
    row(left, "Players", num(r.players), r.newPlayers ? num(r.newPlayers) + " new to IQ" : null);
    row(left, "Players with 100+ Runs", num(r.activePlayers));
    row(left, "Parties", num(r.parties));
    if (r.playedMs >= 3600000) row(left, "Time in Kuudra", count(Math.round(r.playedMs / 3600000), "hour", "hours"));
    if (r.records) row(left, "Lifetime Record Beaten", count(r.records, "time", "times"));
    if (r.busiestDay) row(left, "Busiest Day", runs(r.busiestDay.runs), day(Date.parse(r.busiestDay.day + "T12:00:00Z")));
    if (r.busiestHour) {
      row(left, "Busiest Hour", runs(r.busiestHour.runs), new Date(r.busiestHour.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric" }));
      left.lastChild.title = count(r.busiestHour.players, "player", "players") + " in that hour, shown in your time zone";
    }

    bestRows(right, "Best Averages", "at least " + r.minCount + " runs", r.bestAverage, STATS, r.averages);
    bestRows(right, "Best Times", null, r.best, STATS.slice(1));

    wide.appendChild(el("h2", null, "Players and Parties"));
    if (r.bestParty) row(wide, "Best Party Average", secs(r.bestParty.ms), people(r.bestParty.members, runs(r.bestParty.runs)));
    if (r.topParty) row(wide, "Most Active Party", runs(r.topParty.runs), people(r.topParty.members));
    if (r.mostSub60) row(wide, "Most Sub 60 Runs", runs(r.mostSub60.runs), people([r.mostSub60]));
    if (r.mostMates) row(wide, "Most Teammates", count(r.mostMates.players, "player", "players"), people([r.mostMates]));
    if (r.mostRuns) row(wide, "Most Completions", runs(r.mostRuns.runs), people([r.mostRuns]));
    if (r.fastest) row(wide, "Fastest Run", secs(r.fastest.ms), people(r.fastest.members));

    root.appendChild(left);
    root.appendChild(right);
    var days = chart(r);
    if (days) root.appendChild(days);
    if (wide.childNodes.length > 1) root.appendChild(wide);
    return root;
  }

  function mock(period, start) {
    var DEC = Date.UTC(2026, 11, 1) + OFF, WEEK = Date.UTC(2026, 11, 21) + OFF;
    var names = ["Bubes", "Celone", "waru_y", "DarkJota", "<img src=x onerror=alert(1)>", "Nyx"];
    function p(i, more) { var o = { uuid: ("0000000" + i).slice(-8) + "-0000-4000-8000-000000000000", name: names[i], color: "b6abf6"[i] }; for (var k in more) o[k] = more[k]; return o; }
    function top(ms, step) { return [0, 1, 2].map(function (i) { return p((i + step) % 6, { ms: ms + i * step * 37, n: 90 }); }); }
    var w = period === "weekly", first = w ? WEEK : DEC, starts = w ? [WEEK + 7 * DAY, WEEK] : [Date.UTC(2027, 0, 1) + OFF, DEC];
    start = start || first;
    return {
      period: period, current: start !== first, start: start, end: w ? start + 7 * DAY : Date.UTC(2026, start === DEC ? 12 : 13, 1) + OFF, starts: starts,
      recap: start !== first ? null : {
        start: first, end: starts[0], runs: w ? 21480 : 84310, sub60: w ? 1204 : 3890, players: w ? 1130 : 2465, newPlayers: w ? 88 : 640, parties: w ? 3120 : 9875,
        averages: { run: 68420, second: 23110, pull: 2480, eaten: 4890 }, minCount: w ? 20 : 50, busiestDay: { day: "2026-12-27", runs: 6365 },
        best: { second: top(18980, 1), pull: top(1510, 2), eaten: top(3700, 3) }, bestAverage: { run: top(56120, 4), second: top(20640, 1), pull: top(1890, 2), eaten: top(4120, 3) },
        sub55: w ? 31 : 96, sub60Players: w ? 148 : 312, activePlayers: w ? 41 : 236, playedMs: (w ? 408 : 1130) * 3600000, records: w ? 1 : 7, partyMin: w ? 10 : 25, launchedAt: w ? null : Date.UTC(2026, 11, 12, 18, 27),
        days: [5210, 5630, 4980, 3120, 5890, 6365, 6010].map(function (n, i) { return { day: "2026-12-" + (i + 22), runs: n }; }).slice(0, w ? 6 : 7), busiestHour: { at: Date.UTC(2026, 11, 27, 20), runs: 471, players: 388 },
        bestParty: { ms: 55340, runs: 64, members: [p(0), p(1), p(3), p(5)] }, mostSub60: p(0, { runs: 143 }), mostMates: p(3, { players: 187 }),
        topParty: { runs: 212, members: [p(0), p(1), p(2), p(4)] }, fastest: { runId: 1, ms: 50900, members: [p(0), p(1), p(2), p(3)] }, mostRuns: p(5, { runs: 812 }), fullFrom: Date.UTC(2026, 11, 22) + OFF
      }
    };
  }
  function load(period, start) {
    if (MOCK) return Promise.resolve(mock(period, start));
    return fetch(API + "/recap?period=" + period + (start ? "&start=" + start : ""), { headers: { Accept: "application/json" } })
      .then(function (r) { if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  var body = document.getElementById("rcBody"), when = document.getElementById("rcWhen"), title = document.getElementById("rcTitle"), note = document.getElementById("rcNote");
  var prev = document.getElementById("rcPrev"), next = document.getElementById("rcNext"), tabs = Array.prototype.slice.call(document.querySelectorAll("#rcTabs .feat-tab"));
  var period = QP.get("period") === "weekly" ? "weekly" : "monthly", start = /^\d{12,14}$/.test(QP.get("start") || "") ? Number(QP.get("start")) : null, starts = [], seq = 0;

  function state(text) { body.replaceChildren(el("div", "lb-state", text)); }
  function show() {
    var my = ++seq;
    prev.disabled = next.disabled = true;
    tabs.forEach(function (t) { var on = t.dataset.period === period; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
    title.textContent = (period === "weekly" ? "Weekly" : "Monthly") + " Infernal Recap";
    if (!MOCK) { try { history.replaceState(null, "", "?period=" + period + (start ? "&start=" + start : "")); } catch (err) { /* file:// etc. */ } }
    load(period, start).then(function (d) {
      if (my !== seq) return;
      if (!d) {
        if (start) { start = null; show(); } else state("No recap yet.");
        return;
      }
      starts = d.starts; start = d.start;
      when.textContent = dates(period, d.start, d.end);
      if (d.current) when.appendChild(el("small", null, "still going"));
      var i = starts.indexOf(d.start);
      prev.disabled = i < 0 || i === starts.length - 1;
      next.disabled = i <= 0;
      note.textContent = d.recap ? partial(period, d.recap) : "";
      note.hidden = !note.textContent;
      if (d.recap) body.replaceChildren(render(d.recap)); else state("No runs yet.");
    }).catch(function () { if (my === seq) state("Couldn't load the recap. Try again in a bit."); });
  }
  function move(by) { var i = starts.indexOf(start); if (i >= 0 && starts[i + by] != null) { start = starts[i + by]; show(); } }
  prev.addEventListener("click", function () { move(1); });
  next.addEventListener("click", function () { move(-1); });
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { if (t.dataset.period !== period) { period = t.dataset.period; start = null; show(); } });
    t.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
      var o = tabs[(i + 1) % tabs.length]; o.focus(); o.click();
    });
  });
  show();
})();
