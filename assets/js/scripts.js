    document.getElementById("year").textContent = new Date().getFullYear();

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

    /* ── Features Carousel (page-based 3×2 grid) ── */
    (function() {
      const track = document.getElementById("featTrack");
      const viewport = document.getElementById("featCarousel");
      const prevBtn = document.getElementById("featPrev");
      const nextBtn = document.getElementById("featNext");
      const dotsContainer = document.getElementById("featDots");
      if (!track || !viewport) return;

      const originalSlides = Array.from(track.querySelectorAll(".carousel-slide"));
      let currentIndex = 0;
      let autoTimer;

      function getPerPage() {
        const w = window.innerWidth;
        if (w <= 520) return 1;
        if (w <= 768) return 4;
        return 6;
      }

      function buildPages() {
        const perPage = getPerPage();
        track.innerHTML = "";
        const numPages = Math.ceil(originalSlides.length / perPage);
        for (let i = 0; i < numPages; i++) {
          const page = document.createElement("div");
          page.className = "carousel-page";
          for (let j = i * perPage; j < Math.min((i + 1) * perPage, originalSlides.length); j++) {
            page.appendChild(originalSlides[j]);
          }
          track.appendChild(page);
        }
      }

      function getMaxIndex() {
        return Math.max(0, track.querySelectorAll(".carousel-page").length - 1);
      }

      function buildDots() {
        dotsContainer.innerHTML = "";
        const max = getMaxIndex();
        for (let i = 0; i <= max; i++) {
          const dot = document.createElement("button");
          dot.className = "carousel-dot" + (i === currentIndex ? " active" : "");
          dot.setAttribute("aria-label", "Go to page " + (i + 1));
          dot.addEventListener("click", () => goTo(i));
          dotsContainer.appendChild(dot);
        }
      }

      function updateButtons() {
        const max = getMaxIndex();
        prevBtn.disabled = currentIndex <= 0;
        nextBtn.disabled = currentIndex >= max;
      }

      function updateDots() {
        const dots = dotsContainer.querySelectorAll(".carousel-dot");
        dots.forEach((d, i) => d.classList.toggle("active", i === currentIndex));
      }

      function goTo(index) {
        const max = getMaxIndex();
        currentIndex = Math.max(0, Math.min(index, max));

        const gap = 14;
        const pageWidth = viewport.offsetWidth;
        const offset = currentIndex * (pageWidth + gap);

        track.style.transform = "translateX(-" + offset + "px)";
        updateButtons();
        updateDots();
        resetAuto();
      }

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      function resetAuto() {
        if (reduceMotion) return;
        clearInterval(autoTimer);
        autoTimer = setInterval(() => {
          if (currentIndex >= getMaxIndex()) {
            goTo(0);
          } else {
            goTo(currentIndex + 1);
          }
        }, 6000);
      }

      prevBtn.addEventListener("click", () => goTo(currentIndex - 1));
      nextBtn.addEventListener("click", () => goTo(currentIndex + 1));

      // Swipe support
      let startX = 0;
      let dragging = false;
      viewport.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; dragging = true; }, { passive: true });
      viewport.addEventListener("touchend", (e) => {
        if (!dragging) return;
        dragging = false;
        const diff = e.changedTouches[0].clientX - startX;
        if (Math.abs(diff) > 40) {
          diff < 0 ? goTo(currentIndex + 1) : goTo(currentIndex - 1);
        }
      });

      // Pause auto on hover
      viewport.addEventListener("mouseenter", () => clearInterval(autoTimer));
      viewport.addEventListener("mouseleave", resetAuto);

      function init() {
        buildPages();
        const max = getMaxIndex();
        if (currentIndex > max) currentIndex = max;
        buildDots();
        goTo(currentIndex);
      }

      window.addEventListener("resize", init);
      init();
    })();

    /* ── Hero clip player: plays short gameplay clips in random order ── */
    (function() {
      const player = document.getElementById("clipPlayer");
      if (!player) return;

      const base = player.dataset.base || "";
      const clips = (player.dataset.clips || "").split(",").filter(Boolean).map(n => base + n + ".mp4" + (player.dataset.ver ? "?v=" + player.dataset.ver : ""));
      const [a, b] = player.querySelectorAll("video");
      if (!clips.length || !a || !b) return;

      // Shuffled queue that never repeats the same clip twice in a row
      let queue = [];
      let last = null;
      function nextClip() {
        if (!queue.length) {
          queue = clips.slice().sort(() => Math.random() - 0.5);
          if (queue[0] === last && queue.length > 1) queue.push(queue.shift());
        }
        last = queue.shift();
        return last;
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
