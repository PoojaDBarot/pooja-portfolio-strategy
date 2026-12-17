document.documentElement.classList.add("js");

const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");

function setMenu(open) {
  navLinks.classList.toggle("is-open", open);
  navToggle.setAttribute("aria-expanded", String(open));
  document.body.style.overflow = open ? "hidden" : "";
}

navToggle.addEventListener("click", () => {
  setMenu(!navLinks.classList.contains("is-open"));
});

navLinks.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setMenu(false));
});

// Close the overlay on Escape
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && navLinks.classList.contains("is-open")) {
    setMenu(false);
    navToggle.focus();
  }
});

const revealTargets = document.querySelectorAll(".reveal");
const revealObserver = new IntersectionObserver(
  (entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.05 }
);

revealTargets.forEach((target) => revealObserver.observe(target));

// Count headline numbers up from zero when they scroll into view
const COUNT_UP_MS = 900;
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function countUp(el, targets) {
  const { prefix, suffix, joiner } = el.dataset;
  const start = performance.now();
  function tick(now) {
    const progress = Math.min((now - start) / COUNT_UP_MS, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const values = targets.map((target) => Math.round(target * eased));
    el.textContent = `${prefix}${values.join(joiner)}${suffix}`;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

if (!prefersReducedMotion) {
  const countObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        countUp(entry.target, JSON.parse(entry.target.dataset.counts));
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.6 }
  );
  document.querySelectorAll(".stat dd, .proof-figure, .result-figure").forEach((figure) => {
    const match = figure.textContent.trim().match(/^(\D*?)(\d+)(?:([\u2013-])(\d+))?(\D*)$/);
    if (!match) return;
    const [, prefix, first, joiner, second, suffix] = match;
    figure.dataset.prefix = prefix;
    figure.dataset.joiner = joiner || "";
    figure.dataset.suffix = suffix;
    figure.dataset.counts = JSON.stringify([first, second].filter(Boolean).map(Number));
    countObserver.observe(figure);
  });
}

// Confetti burst at a screen position
const burstColors = ["#8e0a1e", "#2e6f40", "#0c1540", "#6e0816", "#1a2456", "#add8e6"];

function burstConfettiAt(x, y) {
  const origin = document.createElement("div");
  origin.className = "confetti-origin";
  origin.style.left = `${x}px`;
  origin.style.top = `${y}px`;
  document.body.appendChild(origin);
  for (let i = 0; i < 10; i++) {
    const dot = document.createElement("span");
    dot.className = "brand-confetti";
    const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
    const distance = 36 + Math.random() * 28;
    dot.style.setProperty("--tx", `${Math.cos(angle) * distance}px`);
    dot.style.setProperty("--ty", `${Math.sin(angle) * distance}px`);
    dot.style.background = burstColors[i % burstColors.length];
    origin.appendChild(dot);
    dot.addEventListener("animationend", () => dot.remove());
  }
  setTimeout(() => origin.remove(), 800);
}

// Nav-brand click: confetti burst, plus a replay of the homepage hero motion
const navBrand = document.querySelector(".nav-brand");
if (navBrand) {
  navBrand.addEventListener("click", (e) => {
    burstConfettiAt(e.clientX, e.clientY);
    if (document.body.classList.contains("is-home")) {
      e.preventDefault();
      document.body.classList.remove("animate-replay");
      // eslint-disable-next-line no-unused-expressions
      void document.body.offsetWidth; // restart animation
      document.body.classList.add("animate-replay");
      setTimeout(() => document.body.classList.remove("animate-replay"), 1200);
    }
  });
}

// Header edge: soften the hard line into a blur fade once content scrolls under it
const siteHeader = document.querySelector(".site-header");
if (siteHeader) {
  const SCROLL_EDGE_PX = 8;
  const syncHeaderEdge = () => siteHeader.classList.toggle("is-scrolled", window.scrollY > SCROLL_EDGE_PX);
  syncHeaderEdge();
  window.addEventListener("scroll", syncHeaderEdge, { passive: true });
}

// Analytics: GoatCounter (no cookies, no personal data). Local previews are ignored automatically.
const GOATCOUNTER_URL = "https://poojabarot.goatcounter.com/count";
const GOATCOUNTER_SCRIPT = "https://gc.zgo.at/count.js";
const gcScript = document.createElement("script");
gcScript.async = true;
gcScript.dataset.goatcounter = GOATCOUNTER_URL;
gcScript.src = GOATCOUNTER_SCRIPT;
document.head.appendChild(gcScript);

// Named events: resume/PDF downloads, contact clicks and outbound links, grouped by site folder
const siteKey = window.location.pathname.split("/")[1] || "home";
const trackEvent = (name, title) => {
  if (window.goatcounter && window.goatcounter.count) {
    window.goatcounter.count({ path: `${siteKey}/event/${name}`, title, event: true });
  }
};
const getEventForLink = (link) => {
  const href = link.getAttribute("href") || "";
  if (href.startsWith("mailto:")) return ["email-click", "Email click"];
  if (href.startsWith("tel:")) return ["phone-click", "Phone click"];
  if (/\.pdf($|\?)/i.test(href)) return ["download", `Download: ${href.split("/").pop()}`];
  if (link.hostname && link.hostname !== window.location.hostname) {
    const name = link.hostname.includes("linkedin.com") ? "linkedin-click" : "outbound";
    return [name, `${name}: ${link.hostname}`];
  }
  return null;
};
document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href]");
  const trackedEvent = link && getEventForLink(link);
  if (trackedEvent) trackEvent(...trackedEvent);
});

// Highlight the in-page nav link for the section currently in view
const subnavLinks = document.querySelectorAll(".subnav a[href^='#']");
if (subnavLinks.length && "IntersectionObserver" in window) {
  const linkById = new Map();
  subnavLinks.forEach((link) => linkById.set(link.getAttribute("href").slice(1), link));
  const subnavObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        subnavLinks.forEach((link) => link.removeAttribute("aria-current"));
        linkById.get(entry.target.id)?.setAttribute("aria-current", "true");
      });
    },
    { rootMargin: "-35% 0px -55% 0px" },
  );
  linkById.forEach((_link, id) => {
    const section = document.getElementById(id);
    if (section) subnavObserver.observe(section);
  });
}

// Someday board: open the full board in a dialog
(() => {
  const dialog = document.getElementById("somedayDialog");
  if (!dialog || typeof dialog.showModal !== "function") return;
  document.querySelectorAll("[data-someday-open]").forEach((button) => {
    button.addEventListener("click", () => dialog.showModal());
  });
  dialog.querySelector("[data-someday-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
})();

// Skills ticker: let anyone pause the scrolling text
(() => {
  const ticker = document.querySelector(".skill-ticker");
  if (!ticker) return;
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "ticker-toggle";
  toggle.setAttribute("aria-pressed", "false");
  toggle.textContent = "Pause";
  toggle.addEventListener("click", () => {
    const isPaused = ticker.classList.toggle("is-paused");
    toggle.setAttribute("aria-pressed", String(isPaused));
    toggle.textContent = isPaused ? "Play" : "Pause";
  });
  ticker.appendChild(toggle);
})();
