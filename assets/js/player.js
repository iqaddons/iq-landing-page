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
  var NAME_RE = /^[A-Za-z0-9_]{2,16}$/;
  var UUID_RE = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

  var SEARCH = document.getElementById("playerSearch"); // player-search.js runs it
  function searchBox() { SEARCH.hidden = false; return SEARCH; }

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
      uuid: uuid, name: "YourAverageNon", color: "b", rank: 1, points: 3210, wins: 4, top10: 12, bestMs: 56430,
      views: 1284, firstRunAt: dayMs(2026, 11, 12) + 5 * HOUR,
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
        { uuid: mu(3), name: "waru_y", runs: 6 }, { uuid: mu(4), name: "bnrs", runs: 4 }, { uuid: mu(9), name: "<img src=x onerror=alert(1)>", runs: 2 }
      ],
      stats: {
        minRuns: 20, totalRuns: 412,
        run: { value: 61200, n: 412, rank: 4 }, pull: { value: 4310, n: 37, rank: null }, supply: null,
        place: { value: 1620, n: 150, rank: 2 }, eaten: { value: 4400, n: 37, rank: 3 }, second: { value: 20400, n: 37, rank: 2 }, rpd: { value: 8.5, n: 412, rank: 7 },
        top10: { value: 12, n: 12, rank: 5 }
      }
    };
  }
  function mockHistory(path) {
    var period = /period=(\w+)/.exec(path)[1], days = period === "daily" ? 1 : period === "weekly" ? 7 : 30;
    var names = ["Bubes", "Celone", "waru_y"].map(function (n, i) { return { uuid: mu(i + 1), name: n, color: "ba6"[i], runs: 40 - i * 13 }; });
    var one = function (i) {
      var w = Math.sin(i * 1.7) * 0.5 + Math.sin(i * 0.6) * 0.5, start = period === "monthly" ? Date.UTC(2026, 11 - i, 1) + OFF : dayMs(2026, 12, period === "weekly" ? 21 : 23) - i * days * DAY, old = i > 22;
      return {
        start: start, end: period === "monthly" ? Date.UTC(2026, 12 - i, 1) + OFF : start + days * DAY, runs: Math.round((34 + w * 26) * days), counted: old ? 0 : Math.round((34 + w * 26) * days),
        avgMs: old ? null : 61000 + i * 260 + Math.round(w * 1500), bestMs: 51800 + i * 170 + Math.round(w * 900), secondMs: 20400 + i * 20, secondAvg: old ? null : 22800,
        pullMs: 1720 + i * 5, pullAvg: old ? null : 2060 + i * 9 + Math.round(w * 90), eatenMs: i % 3 ? 4350 : null, eatenAvg: old || !(i % 3) ? null : 4600,
        party: [{ uuid: MOCK_UUID, name: "YourAverageNon" }].concat(names), partyAvg: old ? null : 56900, players: old ? 0 : 25, parties: old ? 0 : 7, mates: old ? [] : names,
        secondCount: old ? 0 : 12 * days, pullCount: old ? 0 : 31 * days, eatenCount: old || !(i % 3) ? 0 : 1
      };
    };
    var entries = [];
    for (var i = 1; i < (period === "daily" ? 29 : 6); i++) if (i !== 9) entries.push(one(i));
    return { period: period, total: entries.length, offset: 0, current: one(0), entries: entries };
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
        if (path.indexOf("/history") === 0) return MOCK_EMPTY ? res(404, { error: "not found" }) : res(200, mockHistory(path));
        if (MOCK_EMPTY) return res(404, { error: "not found" });
        var m = /uuid=([^&]+)/.exec(path);
        var player = mockPlayer(m ? decodeURIComponent(m[1]) : MOCK_UUID);
        if (QP.get("noiq") === "1") { player.stats.source = "party"; player.stats.place = null; }
        res(200, player);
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
    img.width = 64; img.height = 64; img.alt = "";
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
      box.appendChild(searchBox());
    }
    return box;
  }

  function person(m) { return profileLink(m.uuid, m.name || "Unknown"); }

  function finishRow(f, uuid) {
    var civil = civilOf(f.periodStart);
    var completions = f.kind === "completions";
    var href = "leaderboard.html?" + (completions ? "view=completions&" : "") + "period=" + encodeURIComponent(f.category) + "&date=" + civil + mockQuery();
    var cat = CATS.filter(function (c) { return c.id === f.category; })[0];
    var row = el("div", "pb-row hist-row");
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

  var AVERAGES = [
    ["run", "Avg Run Time", ["run", "runs"]],
    ["pull", "Avg Pull Time", ["pull", "pulls"]],
    ["supply", "Avg Supply Pickup", ["run", "runs"]],
    ["place", "Avg Supply Placement", ["placement", "placements"]],
    ["eaten", "Avg Eaten", ["stun", "stuns"]]
  ];
  function plural(n, w) { return fmtNum(n) + " " + (Number(n) === 1 ? w[0] : w[1]); }

  /* The colors the game gives each time: [up to this many seconds, color], the last one is for everything slower.
     Same tiers as CustomSplitsWidget (run, eaten, and the boss kill split for the pull), RunsFormat.supplyTimeColor (supply) and
     SupplyPlacementEfficiencyFeature (place). */
  var TIERS = {
    run: [[49.99, "#FFFFFF"], [52.49, "#AA00AA"], [59.49, "#5555FF"], [65, "#55FF55"], [70, "#FFAA00"], [80, "#FF5555"], [Infinity, "#AA0000"]],
    supply: [[18.999, "#FFFFFF"], [19.999, "#AA00AA"], [22.599, "#5555FF"], [24.999, "#55FF55"], [27.999, "#00AA00"], [31.999, "#FFFF55"], [Infinity, "#FF5555"]],
    pull: [[1.7, "#FFFFFF"], [2, "#AA00AA"], [2.3, "#5555FF"], [2.8, "#55FF55"], [3.3, "#FFAA00"], [4, "#FF5555"], [Infinity, "#AA0000"]],
    place: [[0.1, "#AA00AA"], [0.3, "#5555FF"], [0.5, "#55FF55"], [0.7, "#00AA00"], [1, "#FFFF55"], [Infinity, "#FF5555"]],
    eaten: [[4, "#FFFFFF"], [4.4, "#AA00AA"], [5, "#5555FF"], [5.5, "#55FF55"], [6, "#FFAA00"], [7, "#FF5555"], [Infinity, "#AA0000"]]
  };
  function gameColor(kind, ms) {
    return TIERS[kind].filter(function (t) { return ms / 1000 <= t[0]; })[0][1];
  }

  /** The column with everything /iq profile shows, in four groups. */
  function sideColumn(p, held) {
    var box = el("div", "pb-side pb-cards"), s = p.stats || {}, noIq = s.source === "party", list;
    function group(name) {
      var g = el("section");
      g.appendChild(el("h2", null, name));
      list = el("ul");
      g.appendChild(list);
      box.appendChild(g);
    }
    /** label (detail) ... value #rank */
    function row(label, detail, value, opts) {
      var li = el("li"), left = el("span", null);
      left.appendChild(typeof label === "string" ? document.createTextNode(label) : label);
      if (detail) left.appendChild(el("small", null, detail));
      li.appendChild(left);
      var b = el("b", (opts && opts.cls) || null, value);
      if (opts && opts.color) b.style.color = opts.color;
      li.appendChild(b);
      var rank = opts && opts.rank;
      li.appendChild(el("i", rank === 1 ? "g" : null, rank ? "#" + rank : ""));
      list.appendChild(li);
      return li;
    }
    var pc = p.pointsByCategory || {}, ranked = typeof p.rank === "number" && p.points > 0;
    group("Leaderboard");
    row("Power Ranking", null, ranked ? plural(p.points, ["point", "points"]) : "no points yet", { rank: ranked ? p.rank : null, cls: ranked ? null : "none" });
    row("Daily points", null, fmtNum(pc.daily));
    row("Weekly points", null, fmtNum(pc.weekly));
    row("Monthly points", null, fmtNum(pc.monthly));
    row("#1 Wins", null, fmtNum(p.wins));
    row("Top Leaderboards", null, plural(p.top10 || 0, ["time", "times"]), { rank: s.top10 && s.top10.rank });

    group("Records");
    row("Personal Best", null, p.bestMs ? fmtTime(p.bestMs) : "none yet", p.bestMs ? { color: gameColor("run", p.bestMs) } : { cls: "none" });
    row("Best Second Supply", s.second ? plural(s.second.n, ["supply", "supplies"]) : null, s.second ? fmtTime(s.second.value) : "none yet", s.second ? { color: gameColor("supply", s.second.value), rank: s.second.rank } : { cls: "none" });
    if (held.length) row("World Records", null, fmtNum(held.length), { cls: "g" }); // the header names them

    group("Stats");
    row("Total Runs", s.rpd ? s.rpd.value + " a day" : null, fmtNum(s.totalRuns));
    AVERAGES.forEach(function (d) {
      var v = s[d[0]];
      if (!v) { row(d[1], null, noIq && d[0] === "place" ? "needs IQ" : "no data yet", { cls: "none" }); return; }
      row(d[1], plural(v.n, d[2]), fmtTime(v.value), { rank: v.rank, color: gameColor(d[0], v.value) }).title = "Average of " + plural(v.n, d[2]) + " tracked by IQ. The best and worst 10% are left out.";
    });

    var partners = p.partners || [];
    if (partners.length) {
      group("Plays most with");
      partners.forEach(function (q) { row(person(q), null, plural(q.runs, ["run", "runs"])); });
    }
    return box;
  }

  function viewCount(n) {
    var box = el("span", "pb-views"), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"].forEach(function (d) {
      svg.appendChild(document.createElementNS(svg.namespaceURI, "path")).setAttribute("d", d);
    });
    box.appendChild(svg);
    box.appendChild(document.createTextNode(plural(n, ["view", "views"])));
    return box;
  }

  /** "&view=1" once a day per player and browser, so F5 is not a new view. */
  function viewMark(uuid) {
    var key = "iq-view-" + uuid, now = Date.now();
    try {
      if (now - Number(localStorage.getItem(key)) < DAY) return "";
      localStorage.setItem(key, String(now));
    } catch (err) { /* storage off: the server still tells visitors apart */ }
    return "&view=1";
  }

  function render(root, p, held, pageUuid) {
    document.title = (p.name || "Player") + " - IQ Addons";
    // A clean address to share: /profile/Name (404.html brings it back here)
    if (!MOCK && NAME_RE.test(p.name || "")) {
      try { history.replaceState(null, "", "/profile/" + p.name); } catch (err) { /* file:// etc. */ }
    }
    root.replaceChildren();
    var noIq = !!p.stats && p.stats.source === "party";

    var board = el("div", "pb"), head = el("div", "pb-head");
    head.appendChild(avatar(pageUuid));
    var info = el("div"), name = el("h1", null);
    name.appendChild(document.createTextNode(p.name || "?"));
    if (noIq) name.appendChild(el("span", "pb-noiq", "No IQ"));
    held.forEach(function (c) { name.appendChild(el("span", "pb-held", "⚡ " + c.label + " WR Holder")); });
    info.appendChild(name);
    var sub = [];
    if (p.firstRunAt) sub.push("Tracking since " + dayLabel(civilOf(p.firstRunAt), true));
    if (noIq) sub.push("Tracked by party members who use IQ, party stats don't count on leaderboards");
    var line = el("p", null, sub.join(". "));
    if (p.views > 0) line.appendChild(viewCount(p.views));
    info.appendChild(line);
    head.appendChild(info);
    head.appendChild(searchBox());
    board.appendChild(head);
    var main = el("div", "pb-main");
    board.appendChild(main);
    board.appendChild(sideColumn(p, held));
    root.appendChild(board);
    window.IQHistory.mount(main, pageUuid, (p.finishes || []).map(function (f) { return finishRow(f, pageUuid); }), { api: api, link: person });
  }

  function init() {
    var root = document.getElementById("pfRoot");
    if (!root) return;
    var uuid = QP.get("uuid"), name = QP.get("name");
    if (uuid && UUID_RE.test(uuid)) { load(root, uuid.toLowerCase()); return; }
    if (!name || !NAME_RE.test(name)) { root.replaceChildren(stateBox("No runs yet", true)); return; }
    api("/players?q=" + name).then(function (res) {
      if (!res.ok) throw new Error("http " + res.status);
      return res.json();
    }).then(function (d) {
      var hit = (d.players || []).filter(function (q) { return String(q.name).toLowerCase() === name.toLowerCase(); })[0];
      if (hit) load(root, String(hit.uuid).toLowerCase());
      else root.replaceChildren(stateBox("No runs yet", true));
    }).catch(function () {
      root.replaceChildren(stateBox("Couldn't load this profile. Try again in a moment.", false));
    });
  }

  function load(root, uuid) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    var recordsP = api("/records", ctl ? ctl.signal : undefined).then(function (res) {
      return res.ok ? res.json() : null;
    }).then(function (d) { return d && d.records ? d.records : null; }).catch(function () { return null; }).then(function (v) { clearTimeout(timer); return v; });

    api("/player?uuid=" + encodeURIComponent(uuid) + viewMark(uuid)).then(function (res) {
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
