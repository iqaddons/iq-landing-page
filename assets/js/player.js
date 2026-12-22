/* Player profile page. No dependencies.
   All API strings go through textContent. Add ?mock=1 for sample data, ?mock=1&empty=1 for the 404 path. */
(function () {
  "use strict";

  var API = (typeof window !== "undefined" && window.IQ_API) || "https://license.kuudra.net/api/v1/runs";
  var QP = new URLSearchParams(location.search);
  var MOCK = QP.get("mock") === "1";
  var MOCK_EMPTY = MOCK && QP.get("empty") === "1";
  var CATS = [
    { id: "daily", label: "Daily" },
    { id: "weekly", label: "Weekly" },
    { id: "monthly", label: "Monthly" },
    { id: "lifetime", label: "Lifetime" }
  ];
  var STEVE = "https://mc-heads.net/avatar/MHF_Steve/128";
  var UUID_RE = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function norm(u) { return String(u || "").replace(/-/g, "").toLowerCase(); }
  function fmtNum(n) { return Number(n || 0).toLocaleString("en-US"); }
  function fmtTime(ms) { return (ms / 1000).toFixed(2) + "s"; }
  function mockQuery() { return MOCK ? "&mock=1" : ""; }

  /* Hypixel civil dates (UTC-4, no DST), same approach as leaderboard.js */
  var HOUR = 3600000, DAY = 24 * HOUR, OFF = 4 * HOUR;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function fromUtc(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate()); }
  function toUtc(s) { var p = s.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function civilOf(ms) { return fromUtc(ms - OFF); }
  function dayLabel(s, year) {
    var p = s.split("-");
    return MONTHS[+p[1] - 1].slice(0, 3) + " " + (+p[2]) + (year ? ", " + p[0] : "");
  }
  function rangeLabel(period, s) {
    if (period === "daily") return dayLabel(s, true);
    if (period === "monthly") return MONTHS[+s.slice(5, 7) - 1] + " " + s.slice(0, 4);
    var b = fromUtc(toUtc(s) + 6 * DAY), span = s.slice(0, 4) !== b.slice(0, 4);
    return dayLabel(s, span) + " - " + dayLabel(b, span);
  }

  /* mock data: same shape as GET /player and GET /records */
  var MOCK_UUID = "11111111-2222-4333-8444-555555555555";
  function mu(i) { return ("0000000" + i.toString(16)).slice(-8) + "-0000-4000-8000-000000000000"; }
  function dayMs(y, m, d) { return Date.UTC(y, m - 1, d) + OFF; }
  function mockPlayer(uuid) {
    var bubes = { uuid: mu(1), name: "Bubes" }, celone = { uuid: mu(2), name: "Celone" }, waru = { uuid: mu(3), name: "waru_y" };
    var bnrs = { uuid: mu(4), name: "bnrs" }, xar = { uuid: mu(5), name: "Xarxov" }, harry = { uuid: mu(6), name: "harrryyyyyy1" };
    return {
      uuid: uuid, name: "YourAverageNon", rank: 1, points: 3210, wins: 4, top10: 12, bestMs: 56430,
      firstRunAt: dayMs(2026, 11, 12) + 5 * HOUR,
      pointsByCategory: { daily: 180, weekly: 630, monthly: 2400 },
      finishes: [
        { category: "daily", periodStart: dayMs(2026, 12, 5), place: 1, ms: 56430, runId: "r1", points: 10, members: [{ uuid: uuid, name: "YourAverageNon" }, bubes, celone, waru] },
        { category: "daily", periodStart: dayMs(2026, 12, 5), place: 4, ms: 57250, runId: "r2", points: 7, members: [{ uuid: uuid, name: "YourAverageNon" }, bnrs, bubes, xar] },
        { category: "daily", periodStart: dayMs(2026, 12, 4), place: 2, ms: 56930, runId: "r3", points: 9, members: [{ uuid: uuid, name: "YourAverageNon" }, harry, bubes, celone] },
        { category: "weekly", periodStart: dayMs(2026, 11, 23), place: 1, ms: 57400, runId: "r4", points: 100, members: [{ uuid: uuid, name: "YourAverageNon" }, bubes, celone, waru] },
        { category: "monthly", periodStart: dayMs(2026, 11, 1), place: 3, ms: 56930, runId: "r5", points: 2400, members: [{ uuid: uuid, name: "YourAverageNon" }, harry, bubes, celone] },
        { kind: "completions", category: "daily", periodStart: dayMs(2026, 12, 5), place: 2, ms: 0, count: 38, runId: 0, points: 9, members: [{ uuid: uuid, name: "YourAverageNon" }] }
      ],
      partners: [
        { uuid: mu(1), name: "Bubes", runs: 11 }, { uuid: mu(2), name: "Celone", runs: 9 },
        { uuid: mu(3), name: "waru_y", runs: 6 }, { uuid: mu(9), name: "<img src=x onerror=alert(1)>", runs: 2 }
      ],
      stats: {
        minRuns: 20, totalRuns: 412,
        run: { value: 61200, n: 412, rank: 4 }, pull: { value: 4310, n: 37, rank: null }, supply: null,
        place: { value: 1620, n: 150, rank: 2 }, eaten: { value: 4400, n: 37, rank: 3 }, second: { value: 20400, n: 1, rank: 2 }, rpd: { value: 8.5, n: 412, rank: 7 },
        top10: { value: 12, n: 12, rank: 5 }, streak: { value: 5, n: 2, rank: 1 }
      }
    };
  }
  function mockFetch(path) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var res = function (status, body) { resolve({ ok: status >= 200 && status < 300, status: status, json: function () { return Promise.resolve(body); } }); };
        if (path.indexOf("/records") === 0) {
          var uuid = (QP.get("uuid") || MOCK_UUID);
          var recs = {};
          CATS.forEach(function (c, i) {
            recs[c.id] = { officialMs: 50900 - i * 700, party: c.id === "daily"
              ? [{ uuid: uuid, name: "YourAverageNon" }, { uuid: mu(1), name: "Bubes" }]
              : [{ uuid: mu(20 + i), name: "Other" + i }] };
          });
          return res(200, { generatedAt: Date.now(), records: recs });
        }
        if (MOCK_EMPTY) return res(404, { error: "not found" });
        var m = /uuid=([^&]+)/.exec(path);
        res(200, mockPlayer(m ? decodeURIComponent(m[1]) : MOCK_UUID));
      }, 250);
    });
  }
  function api(path, signal) {
    return MOCK ? mockFetch(path) : fetch(API + path, { headers: { Accept: "application/json" }, signal: signal });
  }

  function profileLink(uuid, name) {
    if (typeof uuid !== "string" || !uuid) return document.createTextNode(name);
    var a = el("a", null, name);
    a.href = "player.html?uuid=" + encodeURIComponent(uuid) + mockQuery();
    a.addEventListener("click", function (ev) { ev.stopPropagation(); });
    a.addEventListener("keydown", function (ev) { ev.stopPropagation(); });
    return a;
  }

  function avatar(uuid) {
    var img = el("img", "pf-ava");
    img.width = 72; img.height = 72; img.alt = "";
    var fell = false;
    img.addEventListener("error", function () {
      if (fell) return;
      fell = true;
      img.src = STEVE;
    });
    img.src = "https://mc-heads.net/avatar/" + String(uuid).replace(/-/g, "") + "/128";
    return img;
  }

  function stateBox(msg, withLink) {
    var box = el("div", "lb-state pf-empty");
    box.appendChild(el("div", null, msg));
    if (withLink) {
      var p = el("p");
      var a = el("a", null, "Back to Fastest Runs");
      a.href = "leaderboard.html" + (MOCK ? "?mock=1" : "");
      p.appendChild(a);
      box.appendChild(p);
    }
    return box;
  }

  function statCard(value, label, cls) {
    var c = el("div", "card" + (cls ? " " + cls : ""));
    c.appendChild(el("b", null, value));
    c.appendChild(el("span", null, label));
    return c;
  }

  function finishRow(f, uuid) {
    var civil = civilOf(f.periodStart);
    var completions = f.kind === "completions";
    var href = "leaderboard.html?" + (completions ? "view=completions&" : "") + "period=" + encodeURIComponent(f.category) + "&date=" + civil + mockQuery();
    var cat = CATS.filter(function (c) { return c.id === f.category; })[0];
    var row = el("div", "lb-row hist-row");
    var h = el("div", "hist");
    h.appendChild(el("span", "cat", cat ? cat.label : f.category));
    var per = el("span", "per");
    var pa = el("a", null, rangeLabel(f.category, civil));
    pa.href = href;
    per.appendChild(pa);
    h.appendChild(per);
    h.appendChild(el("span", "pl" + (f.place === 1 ? " g" : ""), "#" + f.place));
    h.appendChild(el("span", "t", completions ? fmtNum(f.count) + (f.count === 1 ? " run" : " runs") : fmtTime(f.ms)));
    var others = completions ? [] : (f.members || []).filter(function (m) { return norm(m.uuid) !== norm(uuid); });
    var party = el("span", "pa");
    if (completions) {
      party.appendChild(document.createTextNode("Most completions"));
    } else if (others.length) {
      party.appendChild(document.createTextNode("with "));
      others.forEach(function (m, i) {
        if (i) party.appendChild(document.createTextNode(", "));
        party.appendChild(profileLink(m.uuid, m.name || "Unknown"));
      });
    }
    h.appendChild(party);
    h.appendChild(el("span", "p", "+" + fmtNum(f.points)));
    row.appendChild(h);
    row.addEventListener("click", function () { location.href = href; });
    return row;
  }

  function render(root, p, held, pageUuid) {
    document.title = (p.name || "Player") + " - IQ Addons";
    root.replaceChildren();

    var head = el("div", "pf-head");
    head.appendChild(avatar(pageUuid));
    var info = el("div");
    info.appendChild(el("h1", "pf-name", p.name || "?"));
    var first = p.firstRunAt ? " - first run " + dayLabel(civilOf(p.firstRunAt), true) : "";
    info.appendChild(el("div", "pf-sub", (typeof p.rank === "number" ? "#" + p.rank + " in the Power Ranking" : "Unranked") + first));
    if (held.length) {
      var tags = el("div", "pf-tags");
      held.forEach(function (c) { tags.appendChild(el("span", "pf-tag", "⚡ Current " + c.label + " WR Holder")); });
      info.appendChild(tags);
    }
    head.appendChild(info);
    root.appendChild(head);

    var stats = el("div", "pf-stats");
    stats.appendChild(statCard(fmtNum(p.points), "Points", "pts"));
    stats.appendChild(statCard(fmtNum(p.wins), "Wins (#1 finishes)"));
    stats.appendChild(statCard(fmtNum(p.top10), "Top 10 finishes"));
    stats.appendChild(statCard(p.bestMs ? fmtTime(p.bestMs) : "-", "Personal best"));
    root.appendChild(stats);

    var split = el("div", "pf-split");
    var left = el("div");
    left.appendChild(el("h3", "pf-h", "Finishes"));
    var filters = el("div", "feat-filters");
    filters.setAttribute("role", "tablist");
    filters.setAttribute("aria-label", "Finish category");
    filters.style.marginBottom = "12px";
    var table = el("div", "lb-table");
    var finishes = p.finishes || [];
    var tabs = [];
    var filter = "all";

    function draw() {
      tabs.forEach(function (t) {
        var on = t.dataset.f === filter;
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      var list = finishes.filter(function (f) { return filter === "all" || f.category === filter; });
      if (!list.length) { table.replaceChildren(el("div", "lb-state", "No finishes in this category yet.")); return; }
      table.replaceChildren.apply(table, list.map(function (f) { return finishRow(f, pageUuid); }));
    }
    [["all", "All"], ["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]].forEach(function (d) {
      var b = el("button", "feat-tab", d[1]);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.dataset.f = d[0];
      b.addEventListener("click", function () { filter = d[0]; draw(); });
      tabs.push(b);
      filters.appendChild(b);
    });
    left.appendChild(filters);
    left.appendChild(table);
    left.appendChild(el("div", "lb-foot", "Click a finish to open that day, week or month on the leaderboard."));
    split.appendChild(left);

    var side = el("div", "side");
    side.appendChild(statsCard(p.stats));
    var c1 = el("div", "card");
    c1.appendChild(el("h3", "pf-h", "Points by category"));
    var ul = el("ul");
    var pc = p.pointsByCategory || {};
    [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]].forEach(function (d) {
      var li = el("li");
      li.appendChild(document.createTextNode(d[1] + " "));
      li.appendChild(el("b", null, fmtNum(pc[d[0]])));
      ul.appendChild(li);
    });
    c1.appendChild(ul);
    side.appendChild(c1);

    var c2 = el("div", "card");
    c2.appendChild(el("h3", "pf-h", "Plays most with"));
    var partners = p.partners || [];
    if (partners.length) {
      var ul2 = el("ul");
      partners.forEach(function (q) {
        var li = el("li");
        li.appendChild(profileLink(q.uuid, q.name || "?"));
        li.appendChild(el("span", null, q.runs + (q.runs === 1 ? " run" : " runs")));
        ul2.appendChild(li);
      });
      c2.appendChild(ul2);
    } else {
      c2.appendChild(el("div", "lb-foot", "No regular teammates yet."));
    }
    side.appendChild(c2);
    split.appendChild(side);
    root.appendChild(split);
    draw();
  }

  var STAT_ROWS = [
    ["run", "Avg Run Time", ["run", "runs"]],
    ["pull", "Avg Pull Time", ["pull", "pulls"]],
    ["supply", "Avg Supply Pickup", ["run", "runs"]],
    ["place", "Avg Supply Placement", ["placement", "placements"]],
    ["eaten", "Avg Eaten", ["stun", "stuns"]],
    ["second", "Personal Best Second Supply", null],
    ["top10", "Top Leaderboards", null],
    ["streak", "Leaderboard Streak", null]
  ];
  function plural(n, w) { return fmtNum(n) + " " + (Number(n) === 1 ? w[0] : w[1]); }

  /** Player stats card: total runs, the averages with how many samples each one has, top 10s and streak. */
  function statsCard(s) {
    var card = el("div", "card");
    card.appendChild(el("h3", "pf-h", "Stats"));
    if (!s) { card.appendChild(el("div", "lb-foot", "No stats yet.")); return card; }
    var fromParty = s.source === "party";
    if (fromParty) card.appendChild(el("div", "lb-foot", "No IQ, party stats don't count on leaderboards"));
    var ul = el("ul");
    function item(label, detail, value) {
      var li = el("li");
      var left = el("span", null, label);
      if (detail) left.appendChild(el("small", "pf-stat-sub", detail));
      li.appendChild(left);
      li.appendChild(value == null ? el("span", null, "no data yet") : el("b", null, value));
      ul.appendChild(li);
      return li;
    }
    item("Total Runs", s.rpd ? s.rpd.value + " a day" : "", fmtNum(s.totalRuns));
    STAT_ROWS.forEach(function (d) {
      var v = s[d[0]];
      if (!v) { item(d[1], fromParty && d[0] === "place" ? "needs IQ" : "", null); return; }
      var shown = d[2] || d[0] === "second" ? (v.value / 1000).toFixed(2) + "s"
        : d[0] === "top10" ? plural(v.value, ["time", "times"]) : plural(v.value, ["day", "days"]);
      var detail = d[2] ? plural(v.n, d[2]) : d[0] === "streak" && v.n > 0 ? "now " + v.n : "";
      if (v.rank) detail += (detail ? " - " : "") + "#" + v.rank;
      var li = item(d[1], detail, shown);
      if (d[2]) li.title = "Average of " + plural(v.n, d[2]) + " tracked by IQ. The best and worst 10% are left out.";
    });
    card.appendChild(ul);
    var more = el("a", null, "See the rankings");
    more.href = "leaderboard.html?view=stats" + (MOCK ? "&mock=1" : "");
    var f = el("div", "lb-foot");
    f.appendChild(more);
    card.appendChild(f);
    return card;
  }

  function init() {
    var root = document.getElementById("pfRoot");
    if (!root) return;
    var uuid = QP.get("uuid");
    if (!uuid || !UUID_RE.test(uuid)) { root.replaceChildren(stateBox("No runs yet", true)); return; }
    uuid = uuid.toLowerCase();

    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    var recordsP = api("/records", ctl ? ctl.signal : undefined).then(function (res) {
      return res.ok ? res.json() : null;
    }).then(function (d) { return d && d.records ? d.records : null; }).catch(function () { return null; }).then(function (v) { clearTimeout(timer); return v; });

    api("/player?uuid=" + encodeURIComponent(uuid)).then(function (res) {
      if (res.status === 404 || res.status === 400) { root.replaceChildren(stateBox("No runs yet", true)); return null; }
      if (res.status === 503) { root.replaceChildren(stateBox("Player profiles open soon.", false)); return null; }
      if (!res.ok) throw new Error("http " + res.status);
      return res.json().then(function (p) {
        return recordsP.then(function (recs) {
          var held = [];
          if (recs) {
            var want = norm(uuid);
            CATS.forEach(function (c) {
              var r = recs[c.id];
              if (r && (r.party || []).some(function (m) { return m && typeof m.uuid === "string" && norm(m.uuid) === want; })) held.push(c);
            });
          }
          render(root, p, held, uuid);
        });
      });
    }).catch(function () {
      root.replaceChildren(stateBox("Couldn't load this profile. Try again in a moment.", false));
    });
  }

  if (typeof document !== "undefined") init();
})();
