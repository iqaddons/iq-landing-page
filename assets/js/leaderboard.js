/* Leaderboard page + home "Current record holders". No dependencies.
   All API strings go through textContent. Add ?mock=1 to use built-in sample data. */
(function () {
  "use strict";

  var API = "https://license.kuudra.net/api/v1/runs";
  var MOCK = new URLSearchParams(location.search).get("mock") === "1";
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

  // Same tiers as the mod.
  function tierColor(ms) {
    if (ms <= 50000) return "#FFFFFF";
    if (ms <= 52490) return "#AA00AA";
    if (ms <= 59490) return "#5555FF";
    return "#55FF55";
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
    return (e.party || []).map(function (p) { return p.name || "?"; }).join(", ");
  }

  /* ── mock data: exactly the shape of GET /leaderboard and GET /records (vps/iq-runs records.ts toEntry) ── */
  function mockEntries(n) {
    var names = ["DarkJota", "IQSupporter", "Kuudrazz", "Nyx", "Foxy", "Wren", "Taro", "Mika"];
    var out = [];
    for (var i = 0; i < n; i++) {
      var ms = 49800 + i * 1450 + (i % 3) * 210;
      var party = [0, 1, 2, 3].map(function (k) {
        return { uuid: "0000000" + i + "-0000-4000-8000-00000000000" + k, name: names[(i + k) % names.length] };
      });
      // Object keyed by phase, summing to the official time (BOSS takes the rest).
      var phasesMs = {}, used = 0;
      PHASES.forEach(function (ph, k) {
        var v = k === PHASES.length - 1 ? ms - used : 3000 + ((i * 37 + k * 211) % 3000);
        phasesMs[ph[0]] = v; used += v;
      });
      out.push({
        rank: i + 1, runId: 1000 + i, officialMs: ms, endedAt: Date.now() - (i + 1) * 3600 * 1000 * 5,
        status: i % 4 === 3 ? "UNVERIFIED" : "VERIFIED", test: false, verifiedBy: i % 4 === 3 ? 1 : 3,
        party: party, phasesMs: phasesMs,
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
          var p = /period=(\w+)/.exec(path);
          var count = p && p[1] === "monthly" ? 0 : 10;
          resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ period: p ? p[1] : "daily", generatedAt: Date.now(), entries: mockEntries(count) }); } });
        }
      }, 250);
    });
  }
  function api(path) {
    return MOCK ? mockFetch(path) : fetch(API + path, { headers: { Accept: "application/json" } });
  }

  /* ── leaderboard page ── */
  function detailBlock(e) {
    var box = el("div", "lb-detail");
    var h = el("h4", null, "Splits");
    box.appendChild(h);
    var p = e.phasesMs || {};
    PHASES.forEach(function (ph) {
      if (typeof p[ph[0]] !== "number") return;
      var line = el("div", "lb-line");
      line.appendChild(el("b", null, ph[1]));
      line.appendChild(el("span", null, fmtTime(p[ph[0]])));
      box.appendChild(line);
    });
    if (e.supplies && e.supplies.length) {
      box.appendChild(el("h4", null, "Supplies"));
      e.supplies.forEach(function (s) {
        var line = el("div", "lb-line");
        line.appendChild(el("b", null, s.name || "?"));
        line.appendChild(el("span", null, fmtTime(s.atMs)));
        box.appendChild(line);
      });
    }
    if (e.fresh && e.fresh.length) {
      box.appendChild(el("h4", null, "Fresh"));
      e.fresh.forEach(function (f) {
        var line = el("div", "lb-line");
        line.appendChild(el("b", null, f.name || "?"));
        line.appendChild(el("span", null, fmtTime(f.atMs) + (f.buildProgress != null ? " · build " + f.buildProgress + "%" : "")));
        box.appendChild(line);
      });
    }
    return box;
  }

  function row(e) {
    var r = el("div", "lb-row");
    var main = el("button", "lb-main");
    main.type = "button";
    main.setAttribute("aria-expanded", "false");
    main.appendChild(el("span", "lb-rank", "#" + e.rank));
    var t = el("span", "lb-time", fmtTime(e.officialMs));
    t.style.color = tierColor(e.officialMs);
    main.appendChild(t);
    main.appendChild(el("span", "lb-party", partyNames(e)));
    var meta = el("span", "lb-meta");
    if (e.status === "UNVERIFIED") meta.appendChild(el("span", "lb-unv", "unverified"));
    meta.appendChild(el("span", null, rel(e.endedAt)));
    main.appendChild(meta);
    r.appendChild(main);
    r.appendChild(detailBlock(e));
    main.addEventListener("click", function () {
      var open = r.classList.toggle("open");
      main.setAttribute("aria-expanded", open ? "true" : "false");
    });
    return r;
  }

  function initPage() {
    var host = document.getElementById("lbBody");
    if (!host) return;
    var tabs = document.querySelectorAll("#lbTabs .feat-tab");
    var foot = document.getElementById("lbFoot");
    var period = "daily";
    var seq = 0;

    function state(msg) {
      host.replaceChildren(el("div", "lb-state", msg));
      foot.textContent = "";
    }

    function load(initial) {
      var mine = ++seq;
      if (initial) state("Loading…");
      api("/leaderboard?period=" + period + "&limit=10").then(function (res) {
        if (mine !== seq) return null;
        if (res.status === 503) { state("The leaderboard opens soon."); return null; }
        if (!res.ok) throw new Error("http " + res.status);
        return res.json();
      }).then(function (data) {
        if (!data || mine !== seq) return;
        var entries = (data.entries || []).slice(0, 10);
        if (!entries.length) { state("No runs yet — be the first!"); return; }
        var table = el("div", "lb-table");
        // keep expanded rows open across refreshes
        var openIds = {};
        host.querySelectorAll(".lb-row.open").forEach(function (n) { openIds[n.dataset.run] = 1; });
        entries.forEach(function (e) {
          var r = row(e);
          r.dataset.run = e.runId;
          if (openIds[e.runId]) { r.classList.add("open"); r.querySelector(".lb-main").setAttribute("aria-expanded", "true"); }
          table.appendChild(r);
        });
        host.replaceChildren(table);
        foot.textContent = "Updates every minute · click a run for splits";
      }).catch(function () {
        if (mine !== seq) return;
        if (initial || !host.querySelector(".lb-table")) state("Couldn't load the leaderboard. Retrying soon…");
      });
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        period = tab.dataset.period;
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute("aria-selected", on ? "true" : "false");
          t.tabIndex = on ? 0 : -1;
        });
        load(true);
      });
    });

    load(true);
    setInterval(function () { if (!document.hidden) load(false); }, 60000);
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
