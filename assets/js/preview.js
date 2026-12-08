/* Private preview of pages that are not out yet. Does nothing on the real site.
   On localhost (the preview server proxies /api to the real API) it shows the hidden <main>, hides the
   "Coming soon" one and loads the page scripts listed in data-scripts, in order. */
(function () {
  "use strict";
  var host = location.hostname;
  if (host !== "localhost" && host !== "127.0.0.1") return;
  window.IQ_API = "/api/v1/runs";
  var mains = document.querySelectorAll("main");
  if (mains.length >= 2) { mains[0].hidden = false; mains[1].hidden = true; }
  var me = document.currentScript;
  var list = ((me && me.getAttribute("data-scripts")) || "").split(",").filter(Boolean);
  list.forEach(function (src) {
    var s = document.createElement("script");
    s.src = src;
    s.async = false; // keep the order (leaderboard.js before completions.js)
    document.body.appendChild(s);
  });
})();
