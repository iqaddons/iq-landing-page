/* Recap page: what everyone did together in a month (GET /recap), in the blocks of the player page. Same numbers as
   the Discord message and /iq recap in game. All API strings go through textContent. Add ?mock=1 for sample data. */
(function () {
  "use strict";

  var API = (typeof window !== "undefined" && window.IQ_API) || "https://license.kuudra.net/api/v1/runs";
  var QP = new URLSearchParams(location.search), MOCK = QP.get("mock") === "1";
  var DAY = 24 * 3600000, OFF = 4 * 3600000; // Hypixel days: UTC-4, no DST
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var NS = "http://www.w3.org/2000/svg";
  /* The colors the game gives each time, same as the player page: [up to this many seconds, color] */
  var TIERS = {
    run: [[49.99, "#FFFFFF"], [52.49, "#AA00AA"], [59.49, "#5555FF"], [65, "#55FF55"], [70, "#FFAA00"], [80, "#FF5555"], [Infinity, "#AA0000"]],
    second: [[18.699, "#FFFFFF"], [19.999, "#AA00AA"], [22.599, "#5555FF"], [24.999, "#55FF55"], [27.999, "#00AA00"], [31.999, "#FFFF55"], [Infinity, "#FF5555"]],
    pull: [[1.7, "#FFFFFF"], [2, "#AA00AA"], [2.3, "#5555FF"], [2.8, "#55FF55"], [3.3, "#FFAA00"], [4, "#FF5555"], [Infinity, "#AA0000"]],
    eaten: [[4, "#FFFFFF"], [4.4, "#AA00AA"], [5, "#5555FF"], [5.5, "#55FF55"], [6, "#FFAA00"], [7, "#FF5555"], [Infinity, "#AA0000"]]
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function svg(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function count(n, one, many) { return num(n) + " " + (n === 1 ? one : many); }
  function runs(n) { return count(n, "run", "runs"); }
  function secs(ms) { return (ms / 1000).toFixed(2) + "s"; }
  function civil(ms) { return new Date(ms - OFF); }
  function day(ms, year) { var d = civil(ms); return MONTHS[d.getUTCMonth()].slice(0, 3) + " " + d.getUTCDate() + (year ? ", " + d.getUTCFullYear() : ""); }
  function monthName(ms) { return MONTHS[civil(ms).getUTCMonth()] + " " + civil(ms).getUTCFullYear(); }

  function person(p) {
    var e = el(p.uuid ? "a" : "span", null, p.name || "Unknown");
    if (p.uuid) e.href = "player.html?uuid=" + encodeURIComponent(p.uuid);
    return e;
  }
  function time(stat, ms) {
    var b = el("b", null, secs(ms));
    b.style.color = TIERS[stat].filter(function (t) { return ms / 1000 <= t[0]; })[0][1];
    return b;
  }

  /** A block with a title and rows; add(label, value, detail) and names(people) fill it. */
  function card(title, note) {
    var box = el("section"), list = el("ul"), h = el("h2", null, title);
    if (note) h.appendChild(el("small", null, note));
    box.appendChild(h);
    box.appendChild(list);
    return {
      box: box,
      add: function (label, value, detail) {
        var li = el("li"), l = typeof label === "string" ? el("span", null, label) : label;
        if (detail) l.appendChild(el("small", null, detail));
        li.appendChild(l);
        li.appendChild(typeof value === "string" ? el("b", null, value) : value);
        list.appendChild(li);
      },
      names: function (people) {
        var li = el("li", "names"), s = el("span");
        people.forEach(function (p, i) { if (i) s.appendChild(document.createTextNode(", ")); s.appendChild(person(p)); });
        li.appendChild(s);
        list.appendChild(li);
      }
    };
  }

  /** Runs of each day, drawn like the chart of the player page. */
  function chart(r, end) {
    var box = el("div", "pb-top rc-chart"), legend = el("div", "pb-legend"), plot = el("div", "pb-plot"), by = {}, days = [];
    r.days.forEach(function (d) { by[d.day] = d.runs; });
    for (var t = Math.max(r.from, r.fullFrom || 0); t < end; t += DAY) days.push({ at: t, runs: by[civil(t).toISOString().slice(0, 10)] || 0 });
    box.appendChild(legend);
    box.appendChild(plot);

    function pick(d) {
      legend.replaceChildren(el("span", null, day(d.at, true)), el("span", "key", runs(d.runs)));
    }
    function draw() {
      var W = plot.clientWidth, H = plot.clientHeight, L = 2, R = 14, T = 24, B = 26;
      if (!W || !days.length) return;
      var peak = days.reduce(function (a, d) { return d.runs > a.runs ? d : a; });
      var mag = Math.pow(10, Math.floor(Math.log(Math.max(peak.runs, 1)) / Math.LN10));
      var step = [0.2, 0.25, 0.5, 1, 2, 2.5].map(function (m) { return m * mag; }).filter(function (s) { return s >= 1 && peak.runs / s <= 5; })[0] || mag;
      var top = Math.ceil(peak.runs / step) * step || 1;
      var x = function (i) { return L + 46 + (days.length === 1 ? 0.5 : i / (days.length - 1)) * (W - L - R - 56); };
      var y = function (n) { return T + (1 - n / top) * (H - T - B); };
      var s = svg("svg", { width: W, height: H, role: "img", "aria-label": "Runs per day" });
      for (var g = 0; g <= top + 0.001; g += step) {
        s.appendChild(svg("line", { "class": "hx-grid", x1: L, x2: W - R, y1: y(g), y2: y(g) }));
        if (g) s.appendChild(svg("text", { "class": "hx-tick", x: L, y: y(g) - 5 }, num(g)));
      }
      var line = days.map(function (d, i) { return x(i) + "," + y(d.runs); }).join(" L");
      s.appendChild(svg("path", { "class": "hx-area", d: "M" + x(0) + "," + y(0) + " L" + line + " L" + x(days.length - 1) + "," + y(0) + "Z" }));
      s.appendChild(svg("path", { "class": "hx-line", d: "M" + line }));
      var every = Math.max(1, Math.ceil(days.length / Math.max(2, Math.floor(W / 90))));
      days.forEach(function (d, i) {
        var last = i === days.length - 1;
        if (last ? days.length > 1 && i % every && i % every < every / 2 : i % every) return;
        s.appendChild(svg("text", { "class": "hx-tick", x: x(i), y: H - 6, "text-anchor": i === 0 ? "start" : last ? "end" : "middle" }, day(d.at)));
      });
      var cursor = svg("line", { "class": "hx-cursor", y1: T, y2: y(0) }), dot = svg("circle", { "class": "hx-dot", r: 5 });
      s.appendChild(cursor);
      s.appendChild(dot);
      function at(i) {
        cursor.setAttribute("x1", x(i)); cursor.setAttribute("x2", x(i));
        dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(days[i].runs));
        pick(days[i]);
      }
      s.addEventListener("pointermove", function (ev) {
        var px = ev.clientX - s.getBoundingClientRect().left, best = 0;
        days.forEach(function (_, i) { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
        at(best);
      });
      s.addEventListener("pointerleave", function () { at(days.indexOf(peak)); });
      at(days.indexOf(peak));
      plot.replaceChildren(s);
    }
    if (window.ResizeObserver) new ResizeObserver(draw).observe(plot); else setTimeout(draw, 0);
    return box;
  }

  function top3(title, stat, list) {
    var box = el("div"), ul = el("ul");
    box.appendChild(el("h3", null, title));
    list.forEach(function (x, i) {
      var li = el("li");
      li.appendChild(el("i", i ? null : "g", "#" + (i + 1)));
      li.appendChild(person(x));
      li.appendChild(time(stat, x.ms));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    return box;
  }
  /** One stat: the 3 best averages and the 3 best times side by side. */
  function statCard(r, stat, title) {
    var average = r.bestAverage[stat] || [], best = r.best[stat] || [];
    if (!average.length && !best.length) return null;
    var c = card(title, r.averages[stat] == null ? null : "everyone averages " + secs(r.averages[stat])), grid = el("div", "rc-top" + (average.length && best.length ? "" : " one"));
    if (average.length) grid.appendChild(top3("Best average", stat, average));
    if (best.length) grid.appendChild(top3("Best time", stat, best));
    c.box.replaceChild(grid, c.box.lastChild);
    return c.box;
  }

  function side(r) {
    var box = el("div", "pb-side pb-cards rc-side"), c = card("Everyone");
    c.add("Total Runs", num(r.runs));
    c.add("Players", num(r.players));
    c.add("Players with 100+ Runs", num(r.activePlayers));
    c.add("Parties", num(r.parties));
    c.add("Time in Kuudra", count(Math.round(r.playedMs / 3600000), "hour", "hours"));
    if (r.busiestDay) c.add("Busiest Day", runs(r.busiestDay.runs), day(Date.parse(r.busiestDay.day + "T12:00:00Z")));
    if (r.busiestHour) c.add("Busiest Hour", runs(r.busiestHour.runs), new Date(r.busiestHour.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric" }));
    box.appendChild(c.box);

    c = card("Sub 60");
    c.add("Sub 60 Runs", num(r.sub60));
    c.add("Sub 55 Runs", num(r.sub55));
    c.add("Players with a Sub 60", num(r.sub60Players));
    if (r.records) c.add("Lifetime Record Beaten", count(r.records, "time", "times"));
    box.appendChild(c.box);

    c = card("Players");
    if (r.mostRuns) c.add(person(r.mostRuns), num(r.mostRuns.runs), "most completions");
    if (r.mostSub60) c.add(person(r.mostSub60), num(r.mostSub60.runs), "most sub 60 runs");
    if (r.mostMates) c.add(person(r.mostMates), num(r.mostMates.players), "most teammates");
    if (r.mostRuns || r.mostSub60 || r.mostMates) box.appendChild(c.box);

    c = card("Parties");
    if (r.bestParty) { c.add("Best Average", time("run", r.bestParty.ms), runs(r.bestParty.runs)); c.names(r.bestParty.members); }
    if (r.topParty) { c.add("Most Active", runs(r.topParty.runs)); c.names(r.topParty.members); }
    if (r.fastest) { c.add("Fastest Run", time("run", r.fastest.ms)); c.names(r.fastest.members); }
    if (r.bestParty || r.topParty || r.fastest) box.appendChild(c.box);
    return box;
  }

  function render(d) {
    var r = d.recap, page = el("div", "pb"), head = el("div", "pb-head rc-head"), info = el("div"), line = el("p"), logo = el("img", "rc-logo");
    var now = MOCK ? Date.UTC(2026, 11, 28, 20) : Date.now(), end = d.current ? Math.min(now, d.end) : d.end;
    logo.src = "assets/img/logo.png";
    logo.alt = "";
    head.appendChild(logo);
    info.appendChild(el("h1", null, "Monthly Recap"));
    line.appendChild(el("span", null, r ? day(r.from) + " to " + day(d.current ? now : d.end - 1, true) + (d.current ? " (today)" : "") : monthName(d.start)));
    info.appendChild(line);
    info.appendChild(el("p", "rc-note", "Only Infernal (Tier 5) Kuudra runs are tracked"));
    head.appendChild(info);
    var pick = el("select", "rc-month");
    pick.setAttribute("aria-label", "Month");
    d.months.forEach(function (m) {
      var o = el("option", null, monthName(m));
      o.value = m;
      o.selected = m === d.start;
      pick.appendChild(o);
    });
    pick.addEventListener("change", function () { show(Number(pick.value)); });
    head.appendChild(pick);
    page.appendChild(head);
    if (!r) {
      var none = el("div", "lb-state", "No runs yet.");
      none.style.gridColumn = "1 / -1";
      page.appendChild(none);
      return page;
    }
    var main = el("div", "pb-main"), stats = el("div", "pb-cards rc-stats");
    main.appendChild(chart(r, end));
    [["run", "Run Time"], ["second", "Second Supply"], ["pull", "Pull"], ["eaten", "Eaten"]].forEach(function (s) {
      var c = statCard(r, s[0], s[1]);
      if (c) stats.appendChild(c);
    });
    main.appendChild(stats);
    page.appendChild(main);
    page.appendChild(side(r));
    page.appendChild(el("p", "rc-foot", "Best averages need at least " + r.minCount + " runs." + (r.fullFrom != null && r.fullFrom < r.end
      ? " Averages, parties, time in Kuudra and runs per day count from " + day(r.fullFrom, true) + "." : "")));
    return page;
  }

  function mock(start) {
    var DEC = Date.UTC(2026, 11, 1) + OFF, NOV = Date.UTC(2026, 10, 1) + OFF;
    var names = ["Bubes", "Celone", "waru_y", "DarkJota", "<img src=x onerror=alert(1)>", "Nyx"];
    function p(i, more) { var o = { uuid: ("0000000" + i).slice(-8) + "-0000-4000-8000-000000000000", name: names[i] }; for (var k in more) o[k] = more[k]; return o; }
    function top(ms, step) { return [0, 1, 2].map(function (i) { return p((i + step) % 6, { ms: ms + i * step * 37, n: 90 }); }); }
    var old = start === NOV, first = old ? NOV : DEC, days = [];
    for (var i = 0; i < (old ? 30 : 17); i++) days.push({ day: civil(first + (old ? i : i + 11) * DAY).toISOString().slice(0, 10), runs: 3000 + (i * 7919) % 3400 });
    return {
      start: first, end: old ? DEC : Date.UTC(2027, 0, 1) + OFF, current: !old, months: [DEC, NOV],
      recap: {
        start: first, end: old ? DEC : Date.UTC(2027, 0, 1) + OFF, from: old ? NOV : DEC + 11 * DAY, fullFrom: null, minCount: 50, partyMin: 25, days: days,
        runs: 84310, sub60: 3890, sub55: 96, sub60Players: 312, records: 7, players: 2465, activePlayers: 236, parties: 9875, playedMs: 1130 * 3600000,
        averages: { run: 68420, second: 23110, pull: 2480, eaten: 4890 }, busiestDay: { day: "2026-12-27", runs: 6365 }, busiestHour: { at: Date.UTC(2026, 11, 27, 20), runs: 471, players: 388 },
        best: { second: top(18980, 1), pull: top(1510, 2), eaten: top(3700, 3) }, bestAverage: { run: top(56120, 4), second: top(20640, 1), pull: top(1890, 2), eaten: top(4120, 3) },
        bestParty: { ms: 55340, runs: 64, members: [p(0), p(1), p(3), p(5)] }, topParty: { runs: 212, members: [p(0), p(1), p(2), p(4)] },
        fastest: { runId: 1, ms: 50900, members: [p(0), p(1), p(2), p(3)] }, mostRuns: p(5, { runs: 812 }), mostSub60: p(0, { runs: 143 }), mostMates: p(3, { players: 187 })
      }
    };
  }
  function load(start) {
    if (MOCK) return Promise.resolve(mock(start));
    return fetch(API + "/recap" + (start ? "?start=" + start : ""), { headers: { Accept: "application/json" } })
      .then(function (r) { if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  var root = document.getElementById("pfRoot"), seq = 0;
  function show(start) {
    var my = ++seq;
    load(start).then(function (d) {
      if (my !== seq) return;
      if (!d) { if (start) show(null); return; }
      if (!MOCK) { try { history.replaceState(null, "", d.current ? location.pathname : "?start=" + d.start); } catch (err) { /* file:// etc. */ } }
      root.replaceChildren(render(d));
    }).catch(function () { if (my === seq) root.replaceChildren(el("div", "lb-state", "Couldn't load the recap. Try again in a moment.")); });
  }
  show(/^\d{12,14}$/.test(QP.get("start") || "") ? Number(QP.get("start")) : null);
})();
