/* Stats tab of the leaderboard page: player stats of everyone who plays with IQ, all time, a page at a time.
   All API strings go through textContent. Add ?mock=1 for sample data. */
(function () {
  "use strict";

  var API = (typeof window !== "undefined" && window.IQ_API) || "https://license.kuudra.net/api/v1/runs";
  var MOCK = new URLSearchParams(location.search).get("mock") === "1";
  var PAGE = 50;
  var STATS = ["run", "pull", "supply", "place", "eaten", "second", "rpd", "top10", "streak"];
  var TIMES = { run: 1, pull: 1, supply: 1, place: 1, eaten: 1, second: 1 };
  var COUNT_WORD = { run: ["run", "runs"], supply: ["run", "runs"], pull: ["pull", "pulls"], place: ["placement", "placements"], eaten: ["stun", "stuns"], rpd: ["run", "runs"] };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function fmtNum(n) { return Number(n || 0).toLocaleString("en-US"); }
  function secs(ms) { return (Number(ms || 0) / 1000).toFixed(2) + "s"; }
  function plural(n, w) { return fmtNum(n) + " " + (Number(n) === 1 ? w[0] : w[1]); }

  /** The big value of a row: a time, runs a day, times in a top 10 or days in a row. */
  function valueText(stat, v) {
    if (TIMES[stat]) return secs(v);
    if (stat === "rpd") return v + (v === 1 ? " run a day" : " runs a day");
    if (stat === "top10") return plural(v, ["time", "times"]);
    return plural(v, ["day", "days"]);
  }
  /** The small text next to it: how many samples, total runs or the streak going now. */
  function detailText(stat, r) {
    if (stat === "top10" || stat === "second") return "";
    if (stat === "streak") return r.n > 0 ? "now " + fmtNum(r.n) : "";
    return plural(r.n, COUNT_WORD[stat]);
  }

  var MOCK_NAMES = ["DarkJota", "Kuudrazz", "<img src=x onerror=alert(1)>", "Nyx", "", "Wren", "Taro", "Bubes", "Celone", "waru_y", "bnrs", "Xarxov"];
  function mockFetch(path) {
    var q = new URLSearchParams(path.split("?")[1] || "");
    var stat = q.get("stat") || "run", offset = Number(q.get("offset") || 0);
    var total = 64;
    var rows = [];
    for (var i = offset; i < Math.min(total, offset + PAGE); i++) {
      var base = { run: 58000 + i * 310, pull: 3900 + i * 40, supply: 17800 + i * 120, place: 1200 + i * 25, eaten: 4300 + i * 12, second: 20120 + i * 90, rpd: Math.round((14 - i * 0.2) * 100) / 100, top10: 40 - Math.floor(i / 2), streak: 12 - Math.floor(i / 6) }[stat];
      rows.push({ rank: i + 1, uuid: ("0000000" + i).slice(-8) + "-0000-4000-8000-000000000000", name: MOCK_NAMES[i % MOCK_NAMES.length], value: base, n: stat === "streak" ? i % 3 : 420 - i * 5 });
    }
    return new Promise(function (resolve) {
      setTimeout(function () {
        resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ stat: stat, minRuns: 20, total: total, offset: offset, rows: rows }); } });
      }, 200);
    });
  }
  function api(path) {
    return MOCK ? mockFetch(path) : fetch(API + path, { headers: { Accept: "application/json" } });
  }

  function profileLink(uuid, name) {
    if (typeof uuid !== "string" || !uuid) return document.createTextNode(name);
    var a = el("a", null, name);
    a.href = "player.html?uuid=" + encodeURIComponent(uuid) + (MOCK ? "&mock=1" : "");
    return a;
  }

  function row(stat, r) {
    var line = el("div", "lb-row" + (r.rank === 1 ? " pr-row-1" : ""));
    var main = el("div", "pr-main");
    main.appendChild(el("span", "lb-rank", "#" + r.rank));
    var name = el("span", "pr-name");
    name.appendChild(profileLink(r.uuid, r.name || "?"));
    main.appendChild(name);
    main.appendChild(el("span", "pr-stat", detailText(stat, r)));
    main.appendChild(el("span", "pr-pts", valueText(stat, r.value)));
    line.appendChild(main);
    return line;
  }

  function init() {
    var host = document.getElementById("stBody");
    if (!host) return;
    var tabs = document.querySelectorAll("#stTabs .feat-tab");
    var foot = document.getElementById("stFoot");
    var prevBtn = document.getElementById("stPrev");
    var nextBtn = document.getElementById("stNext");
    var when = document.getElementById("stWhen");
    var panel = document.getElementById("viewStats");
    var stat = "run";
    var page = 0;
    var total = 0;
    var seq = 0;

    function state(msg) {
      host.replaceChildren(el("div", "lb-state", msg));
      foot.textContent = "";
    }
    function syncUrl() {
      var q = new URLSearchParams();
      q.set("view", "stats");
      q.set("stat", stat);
      if (page > 0) q.set("page", String(page + 1));
      if (MOCK) q.set("mock", "1");
      try { history.replaceState(null, "", "?" + q.toString()); } catch (err) { /* file:// etc. */ }
    }
    function renderBar() {
      tabs.forEach(function (t) {
        var on = t.dataset.stat === stat;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
      });
      var pages = Math.max(1, Math.ceil(total / PAGE));
      prevBtn.disabled = page <= 0;
      nextBtn.disabled = page >= pages - 1;
      when.replaceChildren(document.createTextNode("Page " + (page + 1) + " of " + pages),
        el("small", null, total ? fmtNum(total) + (total === 1 ? " player" : " players") : ""));
    }
    function load(initial) {
      var mine = ++seq;
      if (initial) state("Loading…");
      api("/stats?stat=" + stat + "&offset=" + page * PAGE + "&limit=" + PAGE).then(function (res) {
        if (mine !== seq) return null;
        if (res.status === 503) { state("The leaderboard opens soon."); return null; }
        if (!res.ok) throw new Error("http " + res.status);
        return res.json();
      }).then(function (data) {
        if (!data || mine !== seq) return;
        total = Number(data.total || 0);
        if (page > 0 && page * PAGE >= total) { page = 0; syncUrl(); load(true); return; }
        renderBar();
        var rows = data.rows || [];
        var unit = stat === "eaten" ? " stuns" : " runs";
        var needs = stat === "top10" || stat === "streak" || stat === "second" ? "" : "You show up here after " + (data.minRuns || 20) + unit + ".";
        if (!rows.length) { state(needs ? "Nobody has " + (data.minRuns || 20) + unit + " yet - go play!" : stat === "second" ? "Nobody yet - go play!" : "Nobody yet - make a Daily top 10!"); return; }
        var table = el("div", "lb-table pr-top");
        rows.forEach(function (r) { table.appendChild(row(stat, r)); });
        host.replaceChildren(table);
        foot.textContent = (needs ? needs + " " : "") + "Updates every few minutes.";
      }).catch(function () {
        if (mine !== seq) return;
        if (initial || !host.querySelector(".lb-table")) state("Couldn't load stats. Retrying soon…");
      });
    }
    function go() {
      renderBar();
      syncUrl();
      load(true);
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        if (tab.dataset.stat === stat) return;
        stat = tab.dataset.stat; page = 0; total = 0; go();
      });
    });
    prevBtn.addEventListener("click", function () { if (page > 0) { page--; go(); } });
    nextBtn.addEventListener("click", function () { if (!nextBtn.disabled) { page++; go(); } });

    var started = false;
    window.IQStats = {
      show: function () {
        if (!started) {
          started = true;
          var qp = new URLSearchParams(location.search);
          if (STATS.indexOf(qp.get("stat")) >= 0) stat = qp.get("stat");
          var p = parseInt(qp.get("page") || "1", 10);
          page = p > 1 && p < 10000 ? p - 1 : 0;
          go();
          setInterval(function () { if (!document.hidden && panel && !panel.hidden) load(false); }, 120000);
        } else syncUrl();
      }
    };
    if (panel && !panel.hidden) window.IQStats.show();
  }

  init();
})();
