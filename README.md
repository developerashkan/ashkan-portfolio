# Ashkan Bahmani — Cinematic 3D Scroll Portfolio

Interactive, scroll-driven Software Engineer portfolio built with **pure JavaScript**, **Three.js**, **GSAP (ScrollTrigger)**, and **Lenis**.

## Features

- Continuous cinematic camera flight mapped to scroll progress (0 → 1): **galaxy → code-rain tunnel → solar system → Earth → Yerevan beacon**
- Spiral galaxy with luminous core and nebula haze; Matrix-style GPU code rain (custom shader + glyph atlas)
- Solar system flyby: sun with corona, orbiting planets (procedural banded Jupiter, ringed Saturn)
- Photoreal Earth: NASA-derived day/normal/specular/clouds/night-lights textures, fresnel atmosphere shader, orbiting moon
- Pulsing gold beacon pinned to **Yerevan, Armenia** (40.1792° N · 44.4991° E); camera descends to it at the end
- UnrealBloom postprocessing, ACES tone mapping, starfield depth, mouse parallax
- Editorial dark-mode UI overlay with staggered reveals + journey stage HUD chip
- Smooth scrolling via Lenis + GSAP ticker sync
- Responsive layout (reduced particle counts on mobile), reduced-motion static render, grain + vignette overlays
- No build step — ES modules + CDN imports

## Project structure

```
ashkan-portfolio/
├── index.html
├── style.css
├── README.md
├── js/
│   ├── main.js
│   └── SceneManager.js
├── assets/
│   ├── ashkan.png
│   ├── textures/          (NASA-derived Earth & Moon maps)
│   └── projects/          (app screenshots)
```

## Run locally

Because the project uses ES modules, serve it over HTTP:

```bash
# Python
python3 -m http.server 4427

# or Node
npx serve .
```

Then open `http://127.0.0.1:4427/`.

## Deploy

Static hosting only (GitHub Pages, Vercel, Netlify, Cloudflare Pages, etc.).  
No build command required.

## Tech

- Three.js r170 (+ EffectComposer / UnrealBloomPass postprocessing, RoomEnvironment PMREM)
- GSAP 3.12 + ScrollTrigger
- Lenis 1.0
- Inter + Space Grotesk (Google Fonts)

## Content

Portfolio content is based on Ashkan Bahmani’s professional experience:

- Mobile Team Lead — Vitruvian Shield
- Flutter & Native — Orang Pajohan Parseh (Orang Tracker, 100K+ downloads)
- Lutus, Ariana AI
- 1st Place Asia-Pacific RoboCup 2018
- MSc Artificial Intelligence & Robotics
- Open-source Flutter packages on pub.dev

---

© 2026 Ashkan Bahmani
