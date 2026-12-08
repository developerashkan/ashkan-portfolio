/**
 * main.js
 * Lenis smooth scroll + GSAP ticker, the cosmic-journey SceneManager,
 * the telemetry HUD (stage, distance to Shiraz), the beacon label,
 * the preloader and UI reveals.
 */

import { SceneManager } from "./SceneManager.js";

const $ = (id) => document.getElementById(id);
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// --------------------------------------------------------------------------
// Preloader
// --------------------------------------------------------------------------
const loader = $("loader");
const loaderCount = $("loader-count");
const loaderBar = $("loader-bar");
let loadShown = 0;
let loadTarget = 0;
let loadDone = false;

function finishLoading() {
  if (loadDone) return;
  loadDone = true;
  loadTarget = 1;
  setTimeout(() => {
    loader.classList.add("done");
    document.body.classList.remove("is-loading");
    revealHero();
  }, REDUCED ? 0 : 450);
}

function tickLoader() {
  loadShown += (loadTarget - loadShown) * 0.18;
  if (loadTarget - loadShown < 0.004) loadShown = loadTarget;
  const pct = Math.round(loadShown * 100);
  loaderCount.textContent = String(pct).padStart(2, "0");
  loaderBar.style.width = `${pct}%`;
  if (!loader.classList.contains("done")) requestAnimationFrame(tickLoader);
}
requestAnimationFrame(tickLoader);
// Never trap the visitor behind the loader if a texture is slow or blocked
setTimeout(finishLoading, 9000);

// --------------------------------------------------------------------------
// Lenis + GSAP
// --------------------------------------------------------------------------
gsap.registerPlugin(ScrollTrigger);

const lenis = new Lenis({
  duration: 1.15,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  orientation: "vertical",
  smoothWheel: true,
  touchMultiplier: 1.4,
});
lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

// --------------------------------------------------------------------------
// Three.js scene
// --------------------------------------------------------------------------
const sceneManager = new SceneManager($("webgl"), {
  onLoadProgress: (p) => (loadTarget = Math.max(loadTarget, p * 0.98)),
  onLoaded: finishLoading,
});

// --------------------------------------------------------------------------
// HUD: journey stage + distance to Shiraz
// --------------------------------------------------------------------------
const STAGES = [
  { max: 0.18, label: "Deep space · Orion arm" },
  { max: 0.38, label: "The grid · Code stream" },
  { max: 0.56, label: "Sol system · Flyby" },
  { max: 0.78, label: "Approach · Earth" },
  { max: 1.01, label: "Descent · Shiraz" },
];
const stageEl = $("hud-stage");
const stageNumEl = $("hud-stage-num");
let stageIdx = -1;

function updateStage(p) {
  const idx = STAGES.findIndex((s) => p <= s.max);
  if (idx !== -1 && idx !== stageIdx) {
    stageIdx = idx;
    stageEl.textContent = STAGES[idx].label;
    stageNumEl.textContent = `Stage ${idx + 1} / ${STAGES.length}`;
  }
}

// Distance anchors (km) along the flight, interpolated in log space
const KM_PER_LY = 9.4607e12;
const KM_PER_AU = 1.496e8;
const DIST = [
  [0.0, 26000 * KM_PER_LY], // galactic core
  [0.18, 4.2 * KM_PER_LY], // nearest stars
  [0.38, 40 * KM_PER_AU], // edge of the solar system
  [0.56, 1 * KM_PER_AU],
  [0.78, 384400], // lunar distance
  [0.9, 12000],
  [1.0, 400], // low orbit over Shiraz
];
const distEl = $("hud-distance");
let lastDist = "";

function distanceAt(p) {
  for (let i = 0; i < DIST.length - 1; i++) {
    const [t0, d0] = DIST[i];
    const [t1, d1] = DIST[i + 1];
    if (p <= t1) {
      const k = (p - t0) / (t1 - t0);
      return Math.exp(Math.log(d0) + (Math.log(d1) - Math.log(d0)) * k);
    }
  }
  return DIST[DIST.length - 1][1];
}

const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function formatDistance(km) {
  if (km >= 0.1 * KM_PER_LY) {
    const ly = km / KM_PER_LY;
    return `${ly >= 100 ? nf0.format(ly) : nf1.format(ly)} LY`;
  }
  if (km >= 0.05 * KM_PER_AU) {
    const au = km / KM_PER_AU;
    return `${au >= 100 ? nf0.format(au) : nf1.format(au)} AU`;
  }
  return `${nf0.format(km)} KM`;
}

function updateDistance(p) {
  const text = formatDistance(distanceAt(p));
  if (text !== lastDist) {
    lastDist = text;
    distEl.textContent = text;
  }
}

// --------------------------------------------------------------------------
// Beacon label: pinned to Shiraz on screen during the final descent
// --------------------------------------------------------------------------
const homeLabel = $("home-label");

function updateHomeLabel(p) {
  const s = p > 0.9 ? sceneManager.getHomeScreenPosition() : null;
  homeLabel.classList.toggle("on", !!s);
  if (!s) return;
  // Sit to the right of the beacon, or flip left when it would leave the screen
  const w = homeLabel.offsetWidth;
  const flip = s.x + 28 + w > window.innerWidth - 16;
  homeLabel.classList.toggle("flip", flip);
  const want = flip ? s.x - 28 - w : s.x + 28;
  const x = Math.max(16, Math.min(window.innerWidth - w - 16, want));
  // No room on either side (phones): lift the label clear above the rings
  const y = x === want ? s.y - 72 : s.y - homeLabel.offsetHeight - 40;
  homeLabel.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
}

// --------------------------------------------------------------------------
// Scroll → normalized progress
// --------------------------------------------------------------------------
const progressEl = $("hud-progress");

function getScrollProgress() {
  const top = lenis.scroll || window.scrollY || 0;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, top / max)) : 0;
}

// --------------------------------------------------------------------------
// Nav: active section, stuck state, mobile menu, anchors
// --------------------------------------------------------------------------
const nav = $("nav");
const burger = $("nav-burger");
const mobileMenu = $("mobile-menu");
const navLinks = document.querySelectorAll(".nav-link");

const sectionObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const id = entry.target.dataset.section;
      navLinks.forEach((l) => l.classList.toggle("on", l.dataset.section === id));
    }
  },
  { rootMargin: "-45% 0px -50% 0px" }
);
document.querySelectorAll("[data-section]").forEach((s) => sectionObserver.observe(s));

function setMenu(open) {
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  mobileMenu.hidden = !open;
  if (open) lenis.stop();
  else lenis.start();
}

burger.addEventListener("click", () => setMenu(mobileMenu.hidden));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !mobileMenu.hidden) setMenu(false);
});

document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const href = a.getAttribute("href");
    const target = href && href.length > 1 && document.querySelector(href);
    if (!target) return;
    e.preventDefault();
    if (!mobileMenu.hidden) setMenu(false);
    lenis.scrollTo(target, { offset: href === "#hero" ? 0 : -40, duration: REDUCED ? 0 : 1.4 });
  });
});

// --------------------------------------------------------------------------
// Reveals
// --------------------------------------------------------------------------
const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("revealed");
        revealObserver.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
);

const heroReveals = document.querySelectorAll("#hero [data-reveal]");
document.querySelectorAll("[data-reveal]").forEach((el) => {
  if (el.closest("#hero")) return;
  revealObserver.observe(el);
});

function revealHero() {
  heroReveals.forEach((el, i) => {
    el.style.transitionDelay = `${i * 90}ms`;
    el.classList.add("revealed");
  });
}

// Stagger siblings inside grids and lists
document.querySelectorAll(".work-grid, .oss-grid, .skills-grid, .timeline").forEach((group) => {
  const cols = group.classList.contains("timeline") ? 1 : group.classList.contains("work-grid") ? 2 : 3;
  [...group.children].forEach((el, i) => (el.style.transitionDelay = `${(i % cols) * 90}ms`));
});

// Card spotlight follows the pointer (fine pointers only)
if (window.matchMedia("(pointer: fine)").matches) {
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest?.(".card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, { passive: true });
}

// --------------------------------------------------------------------------
// Local time in Shiraz
// --------------------------------------------------------------------------
const timeEl = $("local-time");
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
});
function updateTime() {
  timeEl.textContent = `${timeFmt.format(new Date())} IRST`;
}
updateTime();
setInterval(updateTime, 20000);

// UI that follows scroll, shared by the animated loop and the still-frame mode
const scrollCue = $("scroll-cue");

function syncUI(p) {
  progressEl.style.width = `${p * 100}%`;
  scrollCue.classList.toggle("gone", p > 0.015);
  updateStage(p);
  updateDistance(p);
  updateHomeLabel(p);
  nav.classList.toggle("stuck", (lenis.scroll || window.scrollY) > 40);
}

// --------------------------------------------------------------------------
// Main loop (paused while the tab is hidden)
// --------------------------------------------------------------------------
let last = performance.now();
let running = true;

function tick(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const p = getScrollProgress();
  sceneManager.setProgress(p);
  sceneManager.update(dt);
  sceneManager.render();
  syncUI(p);

  requestAnimationFrame(tick);
}

document.addEventListener("visibilitychange", () => {
  if (REDUCED) return;
  running = !document.hidden;
  if (running) {
    last = performance.now();
    requestAnimationFrame(tick);
  }
});

if (REDUCED) {
  // One still frame per scroll position, no continuous animation
  const still = () => {
    const p = getScrollProgress();
    for (let i = 0; i < 60; i++) sceneManager.setProgress(p);
    sceneManager.update(0.016);
    sceneManager.render();
    syncUI(p);
  };
  still();
  lenis.on("scroll", still);
  window.addEventListener("resize", still);
} else {
  requestAnimationFrame(tick);
}

console.log(
  "%c Ashkan Bahmani · Senior Mobile Engineer · Shiraz ",
  "background:#000;color:#fff;border:1px solid #fff;padding:6px 12px;border-radius:32px;font-weight:600;"
);
