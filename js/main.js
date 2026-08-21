/**
 * main.js
 * Bootstraps Lenis smooth scroll, GSAP ScrollTrigger,
 * SceneManager camera path, explode controller, and UI reveals.
 */

import { SceneManager } from "./SceneManager.js";
import { ExplodeAnimationController } from "./ExplodeAnimationController.js";

// --------------------------------------------------------------------------
// DOM
// --------------------------------------------------------------------------
const canvas = document.getElementById("webgl");
const progressBar = document.getElementById("scroll-progress");
const nav = document.getElementById("nav");
const burger = document.getElementById("nav-burger");
const mobileMenu = document.getElementById("mobile-menu");
const navLinks = document.querySelectorAll(".nav-link");
const mobileLinks = document.querySelectorAll(".mobile-link");
const revealEls = document.querySelectorAll("[data-reveal]");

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

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});
gsap.ticker.lagSmoothing(0);

// --------------------------------------------------------------------------
// Three.js scene
// --------------------------------------------------------------------------
const sceneManager = new SceneManager(canvas);
const explodeCtrl = new ExplodeAnimationController(sceneManager);

// --------------------------------------------------------------------------
// Scroll → normalized progress 0..1
// --------------------------------------------------------------------------
function getScrollProgress() {
  const scrollTop = lenis.scroll || window.scrollY || 0;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  return docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
}

// --------------------------------------------------------------------------
// Section observers for nav highlighting
// --------------------------------------------------------------------------
const sections = document.querySelectorAll("[data-section]");
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = entry.target.getAttribute("data-section");
      navLinks.forEach((link) => {
        link.classList.toggle("on", link.dataset.section === id);
      });
    });
  },
  { threshold: 0.35, rootMargin: "-10% 0px -40% 0px" }
);
sections.forEach((s) => sectionObserver.observe(s));

// --------------------------------------------------------------------------
// Reveal animations
// --------------------------------------------------------------------------
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("revealed");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
);
revealEls.forEach((el, i) => {
  el.style.transitionDelay = `${(i % 6) * 60}ms`;
  revealObserver.observe(el);
});

// --------------------------------------------------------------------------
// Nav stuck state + mobile menu
// --------------------------------------------------------------------------
function updateNav() {
  const y = lenis.scroll || window.scrollY;
  nav.classList.toggle("stuck", y > 40);
}

burger?.addEventListener("click", () => {
  mobileMenu.classList.toggle("open");
  document.body.style.overflow = mobileMenu.classList.contains("open")
    ? "hidden"
    : "";
});

mobileLinks.forEach((link) => {
  link.addEventListener("click", () => {
    mobileMenu.classList.remove("open");
    document.body.style.overflow = "";
  });
});

// Smooth anchor links via Lenis
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener("click", (e) => {
    const href = anchor.getAttribute("href");
    if (!href || href === "#") return;
    const target = document.querySelector(href);
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, { offset: -60, duration: 1.3 });
  });
});

// --------------------------------------------------------------------------
// Main loop
// --------------------------------------------------------------------------
let lastTime = performance.now();

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const progress = getScrollProgress();

  // Progress bar
  if (progressBar) {
    progressBar.style.width = `${progress * 100}%`;
  }

  // Camera path
  sceneManager.setProgress(progress);

  // Explode / reassemble robotics
  explodeCtrl.setProgress(progress);
  explodeCtrl.update(dt);

  // Scene animation
  sceneManager.update(dt);
  sceneManager.render();

  updateNav();

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);

// --------------------------------------------------------------------------
// Reduced motion: disable heavy 3D motion
// --------------------------------------------------------------------------
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  // Still render a static view
  sceneManager.setProgress(0);
  sceneManager.render();
}

// --------------------------------------------------------------------------
// Console signature
// --------------------------------------------------------------------------
console.log(
  "%c Ashkan Bahmani  ·  Senior Mobile Engineer  ·  Portfolio ",
  "background:#3d8bfd;color:#fff;padding:6px 12px;border-radius:6px;font-weight:600;"
);
