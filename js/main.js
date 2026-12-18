/* 星空序幕與頁面轉場：原生 JavaScript，無外部套件 */
(() => {
  const menu = document.querySelector(".navbar .nav-links");
  if (menu && !menu.querySelector('[href="cosmos.html"]')) {
    const next = menu.querySelector('[href="science.html"]');
    for (const [url, title] of [["nebulae.html", "深空圖鑑"], ["cosmos.html", "3D 宇宙"]]) {
      const link = document.createElement("a");
      link.href = url;
      link.textContent = title;
      menu.insertBefore(link, next);
    }
  }
  // Restoring a cached page must also remove its outgoing transition.
  addEventListener("pageshow", () => {
    document.body.classList.remove("is-transitioning");
    document.querySelector(".page-transition")?.classList.remove("is-active");
  });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const introKey = "mythic-cosmos-intro-seen";
  const isHome = /(?:^|\/)index\.html$/.test(location.pathname) || location.pathname.endsWith("/");
  const title = "從神話到星空";

  function addIntro() {
    const intro = document.createElement("div");
    intro.className = "mythic-intro";
    intro.setAttribute("role", "status");
    intro.setAttribute("aria-label", "正在進入從神話到星空");
    intro.innerHTML = '<div class="mythic-intro__content"><p class="mythic-intro__eyebrow">GREEK MYTHOLOGY × MODERN ASTRONOMY</p><h1 class="mythic-intro__title">' + title + '</h1><p class="mythic-intro__subtitle">循著古老神話，走進無垠星海</p><div class="mythic-intro__rule"></div></div>';
    document.body.appendChild(intro);
    const finish = () => {
      intro.classList.add("is-leaving");
      window.setTimeout(() => intro.remove(), reduceMotion ? 0 : 700);
    };
    window.setTimeout(finish, reduceMotion ? 50 : 1750);
    intro.addEventListener("click", finish, { once: true });
  }

  if (!reduceMotion && isHome && !sessionStorage.getItem(introKey)) {
    sessionStorage.setItem(introKey, "1");
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addIntro, { once: true });
    else addIntro();
  }

  function setupReveal() {
    // Never hide entire sections: tall sections and nested cards could stay invisible
    // when their IntersectionObserver thresholds are not reached.
    const targets = document.querySelectorAll(".god-card, .info-card, .planet-card, .story-panel, .timeline-item, .source-list article, .zodiac-grid > div");
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: "0px 0px 80px 0px" });
    targets.forEach((el, index) => {
      el.classList.add("reveal-on-scroll");
      if (el.matches(".god-card, .info-card, .planet-card, .zodiac-grid > div"))
        el.style.transitionDelay = (index % 4) * 65 + "ms";
      observer.observe(el);
    });
    // Safety fallback only for items that remain hidden unexpectedly.
    // Avoid revealing everything at once before the user scrolls.
    const revealVisible = () => {
      targets.forEach(el => {
        if (el.classList.contains("is-visible")) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight + 120 && rect.bottom > -120)
          el.classList.add("is-visible");
      });
    };
    window.addEventListener("scroll", revealVisible, { passive: true });
    window.addEventListener("resize", revealVisible, { passive: true });
    window.setTimeout(revealVisible, 800);
  }

  function setupTransitions() {
    if (reduceMotion) return;
    const overlay = document.createElement("div");
    overlay.className = "page-transition";
    overlay.setAttribute("aria-hidden", "true");
    document.body.appendChild(overlay);
    document.addEventListener("click", event => {
      const link = event.target.closest("a[href]");
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || !/\.html?$/.test(url.pathname) || (url.pathname === location.pathname && !url.search)) return;
      event.preventDefault();
      document.body.classList.add("is-transitioning");
      overlay.classList.add("is-active");
      window.setTimeout(() => { location.href = url.href; }, 280);
    });
  }

  const ready = () => { setupReveal(); setupTransitions(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready, { once: true });
  else ready();
})();
