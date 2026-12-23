/* Clean addresses. GitHub Pages only knows real files, so 404.html sends /profile/Name and /leaderboard/... to
   the page with the same view as a query (open), and the page puts the clean address back in the bar (show). */
(function () {
  "use strict";

  var PERIODS = ["daily", "weekly", "monthly", "lifetime"];
  var STATS = {
    run: "run-time", pull: "pull-time", supply: "supply-pickup", place: "supply-placement",
    eaten: "eaten-time", rpd: "runs-per-day", second: "second-supply", top10: "top-10"
  };

  /** The view in the address, as the query the page understands: /leaderboard/completions/weekly -> view, period. */
  function params() {
    var q = new URLSearchParams(location.search);
    var at = location.pathname.toLowerCase().split("/").filter(Boolean);
    if (at[0] !== "leaderboard" || at.length < 2) return q;
    if (at[1] === "power-ranking") {
      q.set("view", "power");
      if (at[2] === "parties") q.set("tab", "parties");
    } else if (at[1] === "completions" || at[1] === "stats") {
      q.set("view", at[1]);
      if (at[1] === "completions" && PERIODS.indexOf(at[2]) >= 0) q.set("period", at[2]);
      Object.keys(STATS).forEach(function (id) { if (at[1] === "stats" && STATS[id] === at[2]) q.set("stat", id); });
    } else if (PERIODS.indexOf(at[1]) >= 0) q.set("period", at[1]);
    return q;
  }

  /** Puts a leaderboard view in the address bar. Dates and pages stay as a query, only when picked. */
  function show(query) {
    var q = new URLSearchParams(query.toString()), path = "/leaderboard/", view = q.get("view");
    if (view === "power") path += "power-ranking" + (q.get("tab") === "parties" ? "/parties" : "");
    else if (view === "stats") path += "stats/" + STATS[q.get("stat")];
    else path += (view === "completions" ? "completions/" : "") + q.get("period");
    ["view", "tab", "stat", "period"].forEach(function (k) { q.delete(k); });
    try { history.replaceState(null, "", path + (q.toString() ? "?" + q.toString() : "")); } catch (err) { /* file:// etc. */ }
  }

  /** For 404.html: the real page behind a clean address, or null. */
  function target() {
    var player = /^\/profile\/([A-Za-z0-9_]{2,16})\/?$/.exec(location.pathname);
    if (player) return "/player.html?name=" + player[1];
    if (/^\/leaderboard\//i.test(location.pathname)) return "/leaderboard.html?" + params().toString();
    return null;
  }

  window.IQLinks = { params: params, show: show, target: target };
})();
