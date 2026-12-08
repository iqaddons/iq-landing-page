/* Power Ranking page. No dependencies.
   All API strings go through textContent. Add ?mock=1 to use built-in sample data. */
(function () {
  "use strict";

  var API = (typeof window !== "undefined" && window.IQ_API) || "https://license.kuudra.net/api/v1/runs";
  var MOCK = new URLSearchParams(location.search).get("mock") === "1";
  var PAGE = 50;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function fmtNum(n) { return Number(n || 0).toLocaleString("en-US"); }

  /* mock data: same shape as GET /power */
  var MOCK_NAMES = ["DarkJota", "IQSupporter", "Kuudrazz", "Nyx", "Foxy", "Wren", "Taro", "Mika"];
  function mockUuid(i) {
    var h = ("0000000" + i.toString(16)).slice(-8);
    return h + "-0000-4000-8000-000000000000";
  }
  function mockPlayers() {
    var out = [];
    for (var i = 0; i < 70; i++) {
      var name = i < MOCK_NAMES.length ? MOCK_NAMES[i] : "Player" + (i + 1);
      if (i === 2) name = "<img src=x onerror=alert(1)>"; // must render as text
      if (i === 5) name = ""; // shows "?"
      out.push({ rank: i + 1, uuid: mockUuid(i), name: name, points: 3210 - i * 41, wins: Math.max(0, 5 - Math.floor(i / 8)), top10: Math.max(1, 12 - Math.floor(i / 6)) });
    }
    return out;
  }
  function mockParties() {
    var out = [];
    for (var i = 0; i < 6; i++) {
      var members = [0, 1, 2, 3].map(function (k) {
        var idx = (i + k) % MOCK_NAMES.length;
        var nm = MOCK_NAMES[idx];
        if (i === 1 && k === 2) nm = "<img src=x onerror=alert(1)>";
        if (i === 3 && k === 0) nm = "";
        return { uuid: mockUuid(idx), name: nm };
      });
      out.push({ rank: i + 1, members: members, points: 5400 - i * 620, wins: Math.max(0, 3 - i), top10: 9 - i });
    }
    return out;
  }
  function mockFetch(path) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var kind = /kind=(\w+)/.exec(path), off = /offset=(\d+)/.exec(path), lim = /limit=(\d+)/.exec(path);
        var all = kind && kind[1] === "parties" ? mockParties() : mockPlayers();
        var o = off ? +off[1] : 0, l = lim ? +lim[1] : PAGE;
        var body = { generatedAt: Date.now(), total: all.length, entries: all.slice(o, o + l) };
        resolve({ ok: true, status: 200, json: function () { return Promise.resolve(body); } });
      }, 250);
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

  function nameNode(e, kind) {
    var box = el("span", "pr-name");
    if (kind === "parties") {
      (e.members || []).forEach(function (m, i) {
        if (i) box.appendChild(document.createTextNode(", "));
        box.appendChild(profileLink(m.uuid, m.name || "?"));
      });
    } else {
      box.appendChild(profileLink(e.uuid, e.name || "?"));
    }
    return box;
  }

  function stat(n, label) {
    var s = el("span", "pr-stat");
    s.appendChild(el("b", null, fmtNum(n)));
    s.appendChild(document.createTextNode(" " + label));
    return s;
  }

  function row(e, kind) {
    var r = el("div", "lb-row" + (e.rank === 1 ? " pr-row-1" : ""));
    var main = el("div", "pr-main");
    main.appendChild(el("span", "lb-rank", "#" + e.rank));
    main.appendChild(nameNode(e, kind));
    main.appendChild(stat(e.wins, e.wins === 1 ? "win" : "wins"));
    main.appendChild(stat(e.top10, "top 10"));
    main.appendChild(el("span", "pr-pts", fmtNum(e.points)));
    r.appendChild(main);
    return r;
  }

  function init() {
    var host = document.getElementById("prBody");
    if (!host) return;
    var tabs = document.querySelectorAll("#prTabs .feat-tab");
    var more = document.getElementById("prMore");
    var moreBtn = document.getElementById("prMoreBtn");
    var foot = document.getElementById("prFoot");
    var kind = "players";
    var table = null; // current .lb-table
    var shown = 0;
    var seq = 0;

    function state(msg) {
      table = null;
      shown = 0;
      host.replaceChildren(el("div", "lb-state", msg));
      more.hidden = true;
      foot.textContent = "";
    }

    function syncUrl() {
      var q = new URLSearchParams();
      q.set("view", "power");
      if (kind !== "players") q.set("tab", kind);
      if (MOCK) q.set("mock", "1");
      var s = q.toString();
      try { history.replaceState(null, "", s ? "?" + s : location.pathname); } catch (err) { /* file:// etc. */ }
    }

    function renderTabs() {
      tabs.forEach(function (t) {
        var on = t.dataset.tab === kind;
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
    }

    function load(reset) {
      var mine = ++seq;
      var k = kind;
      var offset = reset ? 0 : shown;
      if (reset) state("Loading…");
      moreBtn.disabled = true;
      api("/power?kind=" + k + "&offset=" + offset + "&limit=" + PAGE).then(function (res) {
        if (mine !== seq) return null;
        if (res.status === 503) { state("The Power Ranking opens soon."); return null; }
        if (!res.ok) throw new Error("http " + res.status);
        return res.json();
      }).then(function (data) {
        if (!data || mine !== seq) return;
        var entries = data.entries || [];
        if (reset && !entries.length) { state("No points yet. Verified runs start giving points once their day, week or month is over."); return; }
        if (reset || !table) {
          table = el("div", "lb-table pr-top");
          host.replaceChildren(table);
        }
        entries.forEach(function (e) { table.appendChild(row(e, k)); });
        shown = offset + entries.length;
        more.hidden = !(entries.length > 0 && shown < (data.total || 0));
        moreBtn.disabled = false;
        foot.textContent = k === "players"
          ? "Switch to Parties to see the best teams. Click a name to see their full history."
          : "Click a name to see their full history.";
      }).catch(function () {
        if (mine !== seq) return;
        moreBtn.disabled = false;
        if (reset || !table) state("Couldn't load the Power Ranking. Try again in a moment.");
        else foot.textContent = "Couldn't load more. Try again.";
      });
    }

    function pick(t) {
      if (t === kind) return;
      kind = t;
      renderTabs();
      syncUrl();
      load(true);
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { pick(tab.dataset.tab); });
    });
    moreBtn.addEventListener("click", function () { load(false); });

    // Lives in a tab of leaderboard.html: load only when that tab is first shown.
    var started = false;
    window.IQPower = {
      show: function () {
        if (!started) {
          started = true;
          if (new URLSearchParams(location.search).get("tab") === "parties") kind = "parties";
          renderTabs();
          load(true);
        }
        syncUrl();
      }
    };
    var panel = document.getElementById("viewPower");
    if (!panel || !panel.hidden) window.IQPower.show();
  }

  init();
})();
