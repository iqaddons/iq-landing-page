    const year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();

    const burger = document.getElementById("burger");
    const mobileMenu = document.getElementById("mobileMenu");

    burger?.addEventListener("click", () => {
      const open = mobileMenu.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });

    mobileMenu?.querySelectorAll("a").forEach(a => {
      a.addEventListener("click", () => {
        mobileMenu.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
      });
    });

    /* Leaderboards dropdown: click toggles, hover opens on hover devices, Escape/outside click close */
    (function() {
      const wrap = document.getElementById("lbs");
      const btn = document.getElementById("lbsBtn");
      const menu = document.getElementById("lbsMenu");
      if (!wrap || !btn || !menu) return;

      const canHover = window.matchMedia("(hover: hover)");
      let closeTimer = 0;
      let hoverOpened = false; // opened by hover, not yet confirmed by a click
      function set(open) {
        clearTimeout(closeTimer);
        menu.hidden = !open;
        if (!open) hoverOpened = false;
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      }
      const isOpen = () => !menu.hidden;

      btn.addEventListener("click", () => {
        // First click on a hover-opened menu keeps it open; later clicks toggle
        if (isOpen() && hoverOpened) { hoverOpened = false; return; }
        set(!isOpen());
      });
      wrap.addEventListener("mouseenter", () => { if (!canHover.matches) return;
        clearTimeout(closeTimer);
        if (!isOpen()) { set(true); hoverOpened = true; }
      });
      wrap.addEventListener("mouseleave", () => {
        if (!canHover.matches) return;
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => set(false), 150);
      });
      document.addEventListener("click", e => { if (isOpen() && !wrap.contains(e.target)) set(false); });
      document.addEventListener("keydown", e => {
        if (e.key === "Escape" && isOpen()) {
          set(false);
          btn.focus();
        }
      });
      wrap.addEventListener("focusout", e => { if (!isOpen() || wrap.contains(e.relatedTarget)) return;
        if (!e.relatedTarget && wrap.matches(":hover")) return; // click on non-focusable padding
        set(false); });
    })();

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener("click", (e) => {
        const href = anchor.getAttribute("href");
        if (!href || href === "#") return;
        const target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    /* ── Features grid: filters + tiles rendered from assets/js/features.js ── */
    (function() {
      const grid = document.getElementById("featGrid");
      const tabs = Array.from(document.querySelectorAll(".feat-tab"));
      const unlock = document.getElementById("featUnlock");
      const features = window.IQ_FEATURES || [];
      if (!grid || !tabs.length || !features.length) return;

      const order = ["supplies", "build", "boss", "trackers", "general", "supporter"];
      const labels = { supplies: "Supplies", build: "Build", boss: "Boss", trackers: "Trackers", general: "General", supporter: "Supporter" };
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

      const sorted = features
        .map((f, i) => ({ ...f, i }))
        .sort((a, b) => (order.indexOf(a.category) - order.indexOf(b.category)) || (a.i - b.i));

      function tile(f, n) {
        const id = "feat-tip-" + f.i;
        const badge = f.isSupporter ? '<span class="feat-badge gold">Supporter</span>'
          : f.isNew ? '<span class="feat-badge new">New</span>' : "";
        return '<li class="feat-tile' + (f.isSupporter ? " is-supporter" : "") + '" style="--d:' + Math.min(n, 24) * 18 + 'ms">' +
          '<button type="button" class="feat-btn" aria-describedby="' + id + '">' +
            '<svg class="li" width="18" height="18" aria-hidden="true"><use href="#li-' + esc(f.icon) + '" /></svg>' +
            '<span class="feat-name">' + esc(f.name) + "</span>" + badge +
          "</button>" +
          '<span class="feat-tip" role="tooltip" id="' + id + '">' + esc(f.description) +
            '<span class="sr-only"> (' + labels[f.category] + ")</span></span>" +
        "</li>";
      }

      // Starts on whichever tab is marked aria-selected="true" in index.html
      const initial = tabs.find(t => t.getAttribute("aria-selected") === "true") || tabs[0];
      let current = initial.dataset.filter;
      let renderId = 0;
      function render(filter, animate) {
        const id = ++renderId;
        const list = filter === "all" ? sorted : sorted.filter(f => f.category === filter);
        const swap = () => {
          if (id !== renderId) return; // a newer filter was picked meanwhile
          const from = grid.offsetHeight;
          grid.innerHTML = list.map(tile).join("");
          // Animate the height change so the page below does not jump
          if (animate && !reduceMotion) {
            const to = grid.offsetHeight;
            grid.style.height = from + "px";
            grid.offsetHeight; // reflow
            grid.style.height = to + "px";
            clearTimeout(grid._h);
            grid._h = setTimeout(() => { grid.style.height = ""; }, 320);
          }
          grid.classList.remove("is-leaving");
          unlock.hidden = filter !== "supporter";
          if (animate && !reduceMotion) {
            grid.classList.add("is-entering");
            requestAnimationFrame(() => requestAnimationFrame(() => grid.classList.remove("is-entering")));
          }
        };
        if (animate && !reduceMotion) {
          grid.classList.add("is-leaving");
          setTimeout(swap, 160);
        } else swap();
      }

      function select(tab, focus) {
        tabs.forEach(t => {
          const on = t === tab;
          t.setAttribute("aria-selected", on ? "true" : "false");
          t.tabIndex = on ? 0 : -1;
        });
        if (focus) tab.focus();
        tab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
        const filter = tab.dataset.filter;
        if (filter !== current) { current = filter; render(filter, true); }
      }

      tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => select(tab, false));
        tab.addEventListener("keydown", e => {
          let j = null;
          if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
          else if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
          else if (e.key === "Home") j = 0;
          else if (e.key === "End") j = tabs.length - 1;
          if (j !== null) { e.preventDefault(); select(tabs[j], true); }
        });
      });

      // Tap (touch) toggles the description; hover/focus are handled in CSS
      grid.addEventListener("click", e => {
        const li = e.target.closest(".feat-tile");
        if (!li) return;
        const open = !li.classList.contains("is-open");
        grid.querySelectorAll(".feat-tile.is-open").forEach(t => t.classList.remove("is-open"));
        li.classList.toggle("is-open", open);
      });
      document.addEventListener("click", e => {
        if (!e.target.closest(".feat-tile")) grid.querySelectorAll(".feat-tile.is-open").forEach(t => t.classList.remove("is-open"));
      });
      document.addEventListener("keydown", e => {
        if (e.key === "Escape") grid.querySelectorAll(".feat-tile.is-open").forEach(t => t.classList.remove("is-open"));
      });

      render(current, false);
    })();

    /* ── Hero clip player: plays short gameplay clips in random order ── */
    (function() {
      const player = document.getElementById("clipPlayer");
      if (!player) return;

      const base = player.dataset.base || "";
      // Clip groups are separated by "|" in data-clips; the player alternates between
      // groups (one clip from each in turn) and shuffles inside each group.
      const ver = player.dataset.ver ? "?v=" + player.dataset.ver : "";
      const groups = (player.dataset.clips || "").split("|")
        .map(g => g.split(",").map(n => n.trim()).filter(Boolean).map(n => base + n + ".mp4" + ver))
        .filter(g => g.length);
      const clips = groups.flat();
      const [a, b] = player.querySelectorAll("video");
      if (!clips.length || !a || !b) return;

      // One shuffled queue per group, never repeating the same clip twice in a row
      const queues = groups.map(() => []);
      const lastOf = groups.map(() => null);
      let turn = Math.floor(Math.random() * groups.length);
      function nextClip() {
        const g = turn;
        turn = (turn + 1) % groups.length;
        if (!queues[g].length) {
          queues[g] = groups[g].slice().sort(() => Math.random() - 0.5);
          if (queues[g][0] === lastOf[g] && queues[g].length > 1) queues[g].push(queues[g].shift());
        }
        lastOf[g] = queues[g].shift();
        return lastOf[g];
      }

      let failures = 0;
      let current = a;
      let standby = b;

      function play(video) {
        video.play().catch(() => {});
      }

      // Load the next clip in the hidden video, after the fade-out has finished
      function prepareStandby() {
        setTimeout(() => {
          standby.src = nextClip();
          standby.preload = "auto";
          standby.load();
        }, 1100);
      }

      function swap() {
        standby.currentTime = 0;
        play(standby);
        standby.classList.add("active");
        current.classList.remove("active");
        [current, standby] = [standby, current];
        prepareStandby();
      }

      [a, b].forEach(v => {
        v.loop = false;
        v.addEventListener("ended", () => { if (v === current) swap(); });
        // A clip that fails to load is skipped instead of freezing the player
        v.addEventListener("playing", () => { failures = 0; });
        v.addEventListener("error", () => {
          if (++failures > clips.length) return; // everything failing (offline?): give up quietly
          if (v === current) { swap(); } else { standby.src = nextClip(); standby.load(); }
        });
      });

      current.src = nextClip();
      play(current);
      prepareStandby();

      // Save CPU/battery: pause while the hero is off screen
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(entries => {
          entries.forEach(e => (e.isIntersecting ? play(current) : current.pause()));
        }).observe(player);
      }
    })();
