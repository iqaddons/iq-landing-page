/* Completions tab of the leaderboard page: who completed the most Infernal runs with IQ.
   Needs leaderboard.js first (window.IQDates). All API strings go through textContent. Add ?mock=1 for sample data. */
(function () {
  "use strict";

  var API = (typeof window !== "undefined" && window.IQ_API) || "https://license.kuudra.net/api/v1/runs";
  var MOCK = new URLSearchParams(location.search).get("mock") === "1";
  var D = window.IQDates;
  var PTS = { daily: 10, weekly: 100, monthly: 3000 };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function fmtNum(n) { return Number(n || 0).toLocaleString("en-US"); }

  var MOCK_NAMES = ["DarkJota", "Kuudrazz", "<img src=x onerror=alert(1)>", "Nyx", "", "Wren", "Taro"];
  function mockFetch(path) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var off = +((/offset=(\d+)/.exec(path) || [])[1] || 0), lim = +((/limit=(\d+)/.exec(path) || [])[1] || 10);
        var all = [];
        for (var i = 0; i < 120; i++) {
          all.push({ rank: i + 1, uuid: ("0000000" + i).slice(-8) + "-0000-4000-8000-000000000000", name: i < MOCK_NAMES.length ? MOCK_NAMES[i] : "Player" + (i + 1), count: 121 - i });
        }
        resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ entries: all.slice(off, off + lim), total: all.length, closed: false }); } });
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

  function row(e, period) {
    var r = el("div", "lb-row" + (e.rank === 1 ? " pr-row-1" : ""));
    var main = el("div", "pr-main");
    main.appendChild(el("span", "lb-rank", "#" + e.rank));
    var name = el("span", "pr-name");
    name.appendChild(profileLink(e.uuid, e.name || "?"));
    main.appendChild(name);
    if (e.rank <= 10) { // only the top 10 gets points
      var s = el("span", "pr-stat");
      s.appendChild(el("b", null, "+" + fmtNum(PTS[period] * (11 - e.rank) / 10)));
      s.appendChild(document.createTextNode(" pts at the end"));
      main.appendChild(s);
    }
    main.appendChild(el("span", "pr-pts", fmtNum(e.count) + (e.count === 1 ? " run" : " runs")));
    r.appendChild(main);
    return r;
  }

  function init() {
    var host = document.getElementById("cpBody");
    if (!host || !D) return;
    var tabs = document.querySelectorAll("#cpTabs .feat-tab");
    var foot = document.getElementById("cpFoot");
    var prevBtn = document.getElementById("cpPrev");
    var nextBtn = document.getElementById("cpNext");
    var when = document.getElementById("cpWhen");
    var pager = document.getElementById("cpPager"), pgInfo = document.getElementById("cpPgInfo");
    var pgPrev = document.getElementById("cpPgPrev"), pgNext = document.getElementById("cpPgNext");
    var period = "daily";
    var page = 0, size = 50;
    var date = null; // civil date inside the wanted period; null = the open one
    var seq = 0;

    function today() { return D.civilOf(Date.now()); }
    function isCurrent() { return !date || D.startOf(period, date) === D.startOf(period, today()); }
    function normalizeDate() {
      if (!date || !D.validDate(date) || date > today() || isCurrent()) date = null;
    }
    function state(msg) {
      host.replaceChildren(el("div", "lb-state", msg));
      foot.textContent = "";
      pager.hidden = true;
    }
    function syncUrl() {
      var q = new URLSearchParams();
      q.set("view", "completions");
      q.set("period", period);
      if (date) q.set("date", date);
      if (page > 0) q.set("cpage", String(page + 1));
      if (MOCK) q.set("mock", "1");
      try { history.replaceState(null, "", "?" + q.toString()); } catch (err) { /* file:// etc. */ }
    }
    function renderBar(closedNote) {
      tabs.forEach(function (t) {
        var on = t.dataset.period === period;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
      });
      var ref = date || today(), cur = isCurrent();
      prevBtn.setAttribute("aria-label", "Previous " + D.UNIT[period]);
      nextBtn.setAttribute("aria-label", "Next " + D.UNIT[period]);
      nextBtn.disabled = cur;
      var small = el("small", null, cur
        ? D.rangeLabel(period, ref) + " - resets in " + D.resetsIn(D.endMs(period, ref) - Date.now())
        : closedNote || "");
      when.replaceChildren(document.createTextNode(cur ? D.OPEN_LABEL[period] : D.rangeLabel(period, ref)), small);
    }
    function load(initial) {
      var mine = ++seq;
      if (initial) state("Loading…");
      api("/completions?period=" + period + "&limit=" + size + (page > 0 ? "&offset=" + page * size : "") + (date ? "&date=" + date : "")).then(function (res) {
        if (mine !== seq) return null;
        if (res.status === 503) { state("The leaderboard opens soon."); return null; }
        if (res.status === 400 && size > 10) { size = 10; page = 0; load(initial); return null; } // older backend: top 10 only
        if (res.status === 400) { state("That date isn't available."); return null; }
        if (!res.ok) throw new Error("http " + res.status);
        return res.json();
      }).then(function (data) {
        if (!data || mine !== seq) return;
        renderBar(isCurrent() ? "" : (data.closed ? "Final results" : "Results may still change"));
        var entries = (data.entries || []).slice(0, size);
        if (!entries.length && page > 0) { page = 0; syncUrl(); load(true); return; } // the list got shorter
        if (!entries.length) { state(isCurrent() ? "Nobody yet - go finish a run!" : "Nobody finished a run in this period."); return; }
        var table = el("div", "lb-table pr-top");
        entries.forEach(function (e) { table.appendChild(row(e, period)); });
        host.replaceChildren(table);
        renderPager(typeof data.total === "number" ? data.total : 0);
        foot.textContent = isCurrent() ? "Updates every minute. Points are given when the " + D.UNIT[period] + " ends." : "Use the arrows to browse other days, weeks and months";
      }).catch(function () {
        if (mine !== seq) return;
        if (initial || !host.querySelector(".lb-table")) state("Couldn't load completions. Retrying soon…");
      });
    }
    function renderPager(total) {
      var pages = Math.max(1, Math.ceil(total / size));
      pager.hidden = pages < 2;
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
    function go(newDate) {
      date = newDate;
      page = 0;
      normalizeDate();
      renderBar("");
      syncUrl();
      load(true);
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { period = tab.dataset.period; go(date); });
    });
    prevBtn.addEventListener("click", function () { go(D.shiftStart(period, D.startOf(period, date || today()), -1)); });
    nextBtn.addEventListener("click", function () { if (!nextBtn.disabled) go(D.shiftStart(period, D.startOf(period, date || today()), 1)); });

    pgPrev.addEventListener("click", function () { if (!pgPrev.disabled) turn(-1); });
    pgNext.addEventListener("click", function () { if (!pgNext.disabled) turn(1); });

    var started = false, panel = document.getElementById("viewCompletions");
    window.IQCompletions = {
      show: function () {
        if (!started) {
          started = true;
          var qp = new URLSearchParams(location.search);
          if (["daily", "weekly", "monthly"].indexOf(qp.get("period")) >= 0) period = qp.get("period");
          date = qp.get("date");
          page = Math.max(0, (parseInt(qp.get("cpage"), 10) || 1) - 1);
          normalizeDate();
          renderBar("");
          load(true);
          setInterval(function () { if (!document.hidden && panel && !panel.hidden && isCurrent()) load(false); }, 60000);
        }
        syncUrl();
      }
    };
    if (panel && !panel.hidden) window.IQCompletions.show();
  }

  init();
})();
