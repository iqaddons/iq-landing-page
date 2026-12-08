/* Player search on the leaderboard page. No dependencies.
   All API strings go through textContent. Add ?mock=1 for sample names. */
(function () {
  "use strict";

  var API = (typeof window !== "undefined" && window.IQ_API) || "https://license.kuudra.net/api/v1/runs";
  var MOCK = new URLSearchParams(location.search).get("mock") === "1";
  var NAME = /^[A-Za-z0-9_]{2,16}$/;
  var MOCK_NAMES = ["DarkJota", "bnrs", "RatVoid", "Bubes", "Celone", "waru_y", "Xarxov", "paybackee", "FalseBxnned", "Mitochardrion"];

  var box = document.getElementById("playerSearch");
  if (!box) return;
  var input = document.getElementById("psInput");
  var list = document.getElementById("psList");
  var timer = 0, seq = 0, hits = [];

  function search(q) {
    if (MOCK) {
      var n = q.toLowerCase();
      var out = MOCK_NAMES.filter(function (x) { return x.toLowerCase().indexOf(n) >= 0; })
        .map(function (x, i) { return { uuid: "00000000-0000-0000-0000-00000000000" + i, name: x }; });
      return Promise.resolve({ players: out });
    }
    return fetch(API + "/players?q=" + encodeURIComponent(q), { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : { players: [] }; });
  }
  function href(p) { return "player.html?uuid=" + encodeURIComponent(p.uuid) + (MOCK ? "&mock=1" : ""); }
  function close() { list.hidden = true; input.setAttribute("aria-expanded", "false"); }
  function render(q) {
    list.replaceChildren();
    if (!hits.length) {
      var none = document.createElement("div");
      none.className = "ps-none";
      none.textContent = "No player named \"" + q + "\" yet";
      list.appendChild(none);
    }
    hits.forEach(function (p) {
      var a = document.createElement("a");
      a.className = "ps-item";
      a.href = href(p);
      a.setAttribute("role", "option");
      var img = document.createElement("img");
      img.src = "https://mc-heads.net/avatar/" + encodeURIComponent(p.uuid.replace(/-/g, "")) + "/32";
      img.alt = "";
      img.width = 20; img.height = 20;
      img.loading = "lazy";
      var span = document.createElement("span");
      span.textContent = p.name;
      a.append(img, span);
      list.appendChild(a);
    });
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  input.addEventListener("input", function () {
    clearTimeout(timer);
    var q = input.value.trim();
    if (!NAME.test(q)) { hits = []; close(); return; }
    timer = setTimeout(function () {
      var mine = ++seq;
      search(q).then(function (data) {
        if (mine !== seq) return;
        hits = (data && data.players) || [];
        render(q);
      }).catch(function () { if (mine === seq) close(); });
    }, 200);
  });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && hits.length) { e.preventDefault(); location.href = href(hits[0]); }
    if (e.key === "Escape") { close(); input.blur(); }
  });
  input.addEventListener("focus", function () { if (hits.length && NAME.test(input.value.trim())) list.hidden = false; });
  document.addEventListener("click", function (e) { if (!box.contains(e.target)) close(); });
})();
