/* Right side of the player page: one chart with a stat picker, the list of days, weeks or months (and the top 10
   finishes), and the details of the row picked. No dependencies. Every API string goes through textContent. */
(function () {
  "use strict";
  var HOUR = 3600000, DAY = 24 * HOUR, OFF = 4 * HOUR; // Hypixel days: UTC-4, no DST
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var PERIODS = [
    { id: "daily", label: "Daily", limit: 30, unit: "day", now: "Today" },
    { id: "weekly", label: "Weekly", limit: 26, unit: "week", now: "This week" },
    { id: "monthly", label: "Monthly", limit: 24, unit: "month", now: "This month" }
  ];
  var STATS = [
    { id: "runs", label: "Completions" },
    { id: "run", label: "Run Time", avg: "avgMs", best: "bestMs" },
    { id: "pull", label: "Pull", avg: "pullAvg", best: "pullMs" },
    { id: "second", label: "Second Supply", avg: "secondAvg", best: "secondMs" },
    { id: "eaten", label: "Eaten", avg: "eatenAvg", best: "eatenMs" }
  ];
  var NS = "http://www.w3.org/2000/svg";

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
  var C = { text: "#e9e7f5", muted: "#b8b2d3", dim: "#8d87a8", good: "#3cffb0" };
  function c(text, color) {
    var s = el("span", null, text);
    s.style.color = color;
    return s;
  }
  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function secs(ms) { return ms == null ? "-" : (ms / 1000).toFixed(2) + "s"; }
  function civil(ms) { return new Date(ms - OFF); }
  function day(ms, year) { var d = civil(ms); return MONTHS[d.getUTCMonth()] + " " + d.getUTCDate() + (year ? ", " + d.getUTCFullYear() : ""); }
  function title(period, p) {
    if (period === "daily") return day(p.start, true);
    if (period === "monthly") return MONTHS[civil(p.start).getUTCMonth()] + " " + civil(p.start).getUTCFullYear();
    return day(p.start) + " to " + day(p.end - 1, true);
  }
  function tick(period, p) { return period === "monthly" ? MONTHS[civil(p.start).getUTCMonth()] : day(p.start); }
  function next(period, start) {
    if (period !== "monthly") return start + (period === "daily" ? 1 : 7) * DAY;
    var d = civil(start);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) + OFF;
  }
  /** Oldest first, with the periods without runs in between, at most limit. */
  function timeline(period, list, limit) {
    var by = {}, out = [];
    list.forEach(function (p) { by[p.start] = p; });
    if (!list.length) return out;
    var first = Math.min.apply(null, list.map(function (p) { return p.start; })), last = Math.max.apply(null, list.map(function (p) { return p.start; }));
    for (var s = first; s <= last; s = next(period, s)) out.push(by[s] || { start: s, end: next(period, s), runs: 0, empty: true });
    return out.slice(-limit);
  }
  /** Clean axis steps: about four lines between lo and hi. */
  function steps(lo, hi) {
    var raw = (hi - lo || Math.max(hi * 0.1, 1)) / 4, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var step = [1, 2, 5, 10].map(function (m) { return m * mag; }).filter(function (s) { return s >= raw * 0.999; })[0];
    var out = [], v = Math.floor(lo / step + 1e-9) * step;
    for (;; v += step) { out.push(+v.toFixed(4)); if (v >= hi - 1e-9) break; }
    if (out.length < 2) out.push(+(v + step).toFixed(4));
    return out;
  }

  /** ui: api(path), link(person). finishes: the rows of the top 10 finishes, ready to show. */
  function mount(root, uuid, finishes, ui) {
    var period = PERIODS[0], stat = STATS[0], view = "history", cache = {}, list = [], picked = null, token = 0, moveTo = null, noHistory = false;

    function tabs(label, items, on) {
      var bar = el("div", "feat-filters");
      bar.setAttribute("role", "tablist");
      bar.setAttribute("aria-label", label);
      items.forEach(function (it) {
        var b = el("button", "feat-tab", it.label);
        b.type = "button";
        b.setAttribute("role", "tab");
        b.dataset.id = it.id;
        b.addEventListener("click", function () { on(it); });
        bar.appendChild(b);
      });
      bar.pick = function (id) { Array.prototype.forEach.call(bar.children, function (b) { b.setAttribute("aria-selected", b.dataset.id === id ? "true" : "false"); }); };
      return bar;
    }
    var statTabs = tabs("Chart stat", STATS, function (s) { stat = s; draw(); });
    var periodTabs = tabs("Period", PERIODS, function (p) { view = "history"; open(p); });
    var viewTabs = tabs("List", [{ id: "history", label: "History" }, { id: "finishes", label: "Finishes" }], function (v) { view = v.id; fill(); });
    var bar = el("div", "pb-bar"), legend = el("div", "pb-legend"), plot = el("div", "pb-plot"), top = el("div", "pb-top");
    bar.appendChild(statTabs); bar.appendChild(periodTabs);
    top.appendChild(bar); top.appendChild(legend); top.appendChild(plot);
    var low = el("div", "pb-low"), left = el("div", "pb-left"), head = el("div", "pb-bar"), rows = el("div", "pb-rows"), detail = el("div", "pb-detail pb-cards");
    head.appendChild(viewTabs);
    left.appendChild(head); left.appendChild(rows);
    low.appendChild(left); low.appendChild(detail);
    detail.setAttribute("aria-live", "polite");

    function label(p) { return title(period.id, p); }
    function time(ms, color) { return ms > 0 ? c(secs(ms), color) : c("-", C.dim); }

    function legendOf(p) {
      legend.replaceChildren(c(label(p), C.text));
      if (stat.id === "runs") { legend.appendChild(c(num(p.runs) + (p.runs === 1 ? " run" : " runs"), C.muted)); return; }
      [["avg", "Average ", stat.avg], ["best", "Best ", stat.best]].forEach(function (d) {
        var s = el("span", "key " + d[0], d[1]);
        s.appendChild(c(p[d[2]] > 0 ? secs(p[d[2]]) : "-", C.text));
        legend.appendChild(s);
      });
    }

    function draw() {
      statTabs.pick(stat.id);
      if (!list.length || !plot.clientWidth) return;
      var W = plot.clientWidth, H = plot.clientHeight, T = 14, B = 20, X = 12, runs = stat.id === "runs";
      var series = runs ? [{ cls: "avg", get: function (p) { return p.runs; } }]
        : [{ cls: "avg", get: function (p) { return p[stat.avg] > 0 ? p[stat.avg] / 1000 : null; } }, { cls: "best", get: function (p) { return p[stat.best] > 0 ? p[stat.best] / 1000 : null; } }];
      var all = [];
      series.forEach(function (s) { list.forEach(function (p) { var v = s.get(p); if (v != null) all.push(v); }); });
      if (!all.length) { moveTo = null; plot.replaceChildren(el("p", "pb-none", "No data yet")); legendOf(current()); return; }
      var ys = steps(runs ? 0 : Math.min.apply(null, all), Math.max.apply(null, all)), y0 = ys[0], y1 = ys[ys.length - 1];
      var x = function (i) { return list.length === 1 ? W / 2 : X + (W - 2 * X) * i / (list.length - 1); };
      var y = function (v) { return T + (H - T - B) * (1 - (v - y0) / (y1 - y0)); };
      var root = svg("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": stat.label + " per " + period.unit });
      ys.forEach(function (v, i) {
        root.appendChild(svg("line", { x1: 0, x2: W, y1: y(v), y2: y(v), "class": "hx-grid" }));
        if (i) root.appendChild(svg("text", { x: 2, y: y(v) - 4, "class": "hx-tick" }, num(v) + (runs ? "" : "s")));
      });
      var cursor = svg("line", { y1: T, y2: H - B, "class": "hx-cursor" });
      root.appendChild(cursor);
      series.forEach(function (s, n) {
        // Goes over the periods without a value, so a day off does not cut the line.
        var pts = [];
        list.forEach(function (p, i) { var v = s.get(p); if (v != null) pts.push(x(i) + "," + y(v)); });
        if (!pts.length) return;
        if (!n && pts.length > 1) root.appendChild(svg("path", { d: "M" + pts[0].split(",")[0] + "," + y(y0) + "L" + pts.join("L") + "V" + y(y0) + "Z", "class": "hx-area" }));
        root.appendChild(svg("path", { d: "M" + pts.join("L"), "class": "hx-line " + s.cls }));
      });
      // Dashed line on the record of the chart, like the best run ever shown here.
      var top1 = runs ? Math.max.apply(null, all) : Math.min.apply(null, all.filter(function (v) { return v > 0; }));
      root.appendChild(svg("line", { x1: 0, x2: W, y1: y(top1), y2: y(top1), "class": "hx-peak" + (runs ? "" : " best") }));
      root.appendChild(svg("text", { x: W - 2, y: y(top1) + (runs ? -4 : 13), "text-anchor": "end", "class": "hx-peak-label" + (runs ? "" : " best") }, runs ? num(top1) + " most in a " + period.unit : top1.toFixed(2) + "s best"));
      var dots = series.map(function (s) { var d = svg("circle", { r: 4, "class": "hx-dot " + s.cls }); root.appendChild(d); return d; });
      [0, Math.round((list.length - 1) / 3), Math.round((list.length - 1) * 2 / 3), list.length - 1].filter(function (v, i, a) { return a.indexOf(v) === i; }).forEach(function (i) {
        root.appendChild(svg("text", { x: list.length === 1 ? x(i) : i === 0 ? 2 : i === list.length - 1 ? W - 2 : x(i), y: H - 4, "text-anchor": list.length === 1 ? "middle" : i === 0 ? "start" : i === list.length - 1 ? "end" : "middle", "class": "hx-tick" }, tick(period.id, list[i])));
      });
      moveTo = function (i) {
        cursor.setAttribute("x1", x(i)); cursor.setAttribute("x2", x(i));
        series.forEach(function (s, n) {
          var v = s.get(list[i]);
          dots[n].style.display = v == null ? "none" : "";
          if (v != null) { dots[n].setAttribute("cx", x(i)); dots[n].setAttribute("cy", y(v)); }
        });
        legendOf(list[i]);
      };
      var at = function (ev) {
        var r = root.getBoundingClientRect(), i = Math.round((ev.clientX - r.left - X) / (W - 2 * X) * (list.length - 1));
        return Math.max(0, Math.min(list.length - 1, i || 0));
      };
      root.addEventListener("pointermove", function (ev) { moveTo(at(ev)); });
      root.addEventListener("pointerleave", function () { moveTo(list.indexOf(current())); });
      root.addEventListener("click", function (ev) { view = "history"; picked = list[at(ev)]; fill(true); });
      plot.replaceChildren(root);
      moveTo(list.indexOf(current()));
    }
    function current() { return picked && list.indexOf(picked) >= 0 ? picked : list[list.length - 1]; }

    function people(items, counted, last) {
      var s = el("span");
      items.forEach(function (m, i) {
        if (i) s.appendChild(c(i === items.length - 1 ? last : ", ", C.muted));
        s.appendChild(ui.link(m));
        if (counted) s.appendChild(c(" (" + num(m.runs) + ")", C.dim));
      });
      return s;
    }
    /** What the details hover of /iq history shows in game, in the same groups as the right column. */
    function details(p) {
      var head = el("h3", null, label(p)), box = [head], list;
      if (p.live) head.appendChild(c(" so far", C.dim));
      function group(name) {
        var g = el("section");
        list = el("ul");
        g.appendChild(el("h2", null, name));
        g.appendChild(list);
        box.push(g);
      }
      function row(name) {
        var li = el("li"), left = el("span"), value = el("b");
        left.appendChild(typeof name === "string" ? document.createTextNode(name) : name);
        for (var i = 1; i < arguments.length; i++) value.appendChild(arguments[i]);
        li.appendChild(left);
        li.appendChild(value);
        list.appendChild(li);
      }
      function both(name, best, avg, count, unit) {
        var left = el("span", null, name);
        if (avg && count) left.appendChild(el("small", null, num(count) + " " + unit[count === 1 ? 0 : 1]));
        row(left, time(best, C.good), c(" / ", C.dim), time(avg, C.text));
      }
      group("Runs");
      row("Total Runs", c(num(p.runs), C.text));
      if (p.empty) return box;
      row("Average Run Time", time(p.avgMs, C.text));
      row("Best Run", time(p.bestMs, C.good));
      group("Best / Average");
      both("Second Supply", p.secondMs, p.secondAvg, p.secondCount, ["supply", "supplies"]);
      both("Pull", p.pullMs, p.pullAvg, p.pullCount, ["pull", "pulls"]);
      both("Eaten", p.eatenMs, p.eatenAvg, p.eatenCount, ["stun", "stuns"]);
      var best = p.party && p.party.length, mates = p.mates.length;
      if (best || mates) group("Parties");
      if (mates) row("Played with", c(num(p.players) + (p.players === 1 ? " player" : " players"), C.text), c(" in ", C.dim), c(num(p.parties) + (p.parties === 1 ? " party" : " parties"), C.text));
      /* Names need the whole width: the label sits above them. */
      function names(name, note, value) {
        var li = el("li", "names"), left = el("span", null, name);
        if (note) left.appendChild(el("small", null, note));
        li.appendChild(left);
        li.appendChild(value);
        list.appendChild(li);
      }
      if (best) names("Best Party", p.partyAvg > 0 ? "avg " + secs(p.partyAvg) : null, people(p.party, false, ", "));
      if (mates) names("Most runs with", null, people(p.mates, true, ", "));
      if (!p.counted) box.push(el("p", null, "Averages and players were not tracked yet"));
      else if (p.counted < p.runs * 0.9) box.push(el("p", null, "Averages and players come from " + num(p.counted) + " of these runs"));
      return box;
    }

    /** The list and the details of the picked row. scroll: bring that row into view inside the list. */
    function fill(scroll) {
      viewTabs.pick(view);
      periodTabs.pick(period.id);
      rows.replaceChildren();
      low.className = "pb-low " + view;
      detail.hidden = view === "finishes" || !list.length;
      if (view === "finishes") {
        if (!finishes.length) rows.appendChild(el("p", "pb-none", "No top 10 finishes yet"));
        finishes.forEach(function (f) { rows.appendChild(f); });
        return;
      }
      if (!list.length) { rows.appendChild(el("p", "pb-none", "No runs yet")); return; }
      var cur = current(), mine, h = el("div", "history cols");
      ["Date", "Runs", "Avg", "Best"].forEach(function (t) { h.appendChild(el("span", null, t)); });
      rows.appendChild(h);
      list.slice().reverse().forEach(function (p) {
        if (p.empty && p !== cur) return;
        var b = el("button", "pb-row history");
        b.type = "button";
        [c(label(p), C.text), c(num(p.runs), C.text), time(p.avgMs, C.text), time(p.bestMs, C.good)].forEach(function (n) { b.appendChild(n); });
        b.addEventListener("click", function () { picked = p; fill(); });
        if (p === cur) { b.setAttribute("aria-current", "true"); mine = b; }
        rows.appendChild(b);
      });
      detail.replaceChildren.apply(detail, details(cur));
      if (moveTo) moveTo(list.indexOf(cur));
      if (scroll && mine) rows.scrollTop = mine.offsetTop - rows.clientHeight / 2;
    }

    function layout(data) {
      var all = data.entries.slice();
      if (data.current) { data.current.live = true; all.unshift(data.current); }
      list = timeline(period.id, all, period.limit);
      picked = null;
      top.hidden = !list.length;
      draw();
      fill();
    }
    /** The server does not have the history: only the finishes stay. */
    function without() {
      noHistory = true;
      view = "finishes";
      top.hidden = true;
      viewTabs.firstChild.hidden = true;
      fill();
    }

    function open(p) {
      period = p;
      periodTabs.pick(p.id);
      if (cache[p.id]) { layout(cache[p.id]); return; }
      var mine = ++token;
      ui.api("/history?uuid=" + encodeURIComponent(uuid) + "&period=" + p.id + "&limit=" + p.limit).then(function (res) {
        if (res.status === 404) { without(); return null; }
        if (!res.ok) throw new Error("http " + res.status);
        return res.json();
      }).then(function (d) {
        if (!d) return;
        cache[p.id] = d;
        if (mine === token) layout(d);
      }).catch(function () {
        if (mine !== token || noHistory) return;
        /* Nothing loaded yet: an unknown route has no CORS headers, so its 404 also lands here. */
        if (!Object.keys(cache).length) { without(); return; }
        list = []; moveTo = null;
        plot.replaceChildren(el("p", "pb-none", "Couldn't load the history. Try again in a moment."));
        legend.replaceChildren(); detail.replaceChildren(); rows.replaceChildren();
      });
    }

    root.replaceChildren(top, low);
    statTabs.pick(stat.id);
    viewTabs.pick(view);
    open(period);
    var wait;
    window.addEventListener("resize", function () { clearTimeout(wait); wait = setTimeout(draw, 120); });
  }

  window.IQHistory = { mount: mount };
})();
