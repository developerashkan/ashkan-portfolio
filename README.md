# Ashkan Bahmani — Cinematic 3D Scroll Portfolio

Interactive, scroll-driven Software Engineer portfolio built with **pure JavaScript**, **Three.js**, **GSAP (ScrollTrigger)**, and **Lenis**.

## Features

- Fixed full-screen WebGL canvas (`#webgl`) with cinematic camera path mapped to scroll progress (0 → 1)
- Exploded 3D robotics / hardware assembly that separates and reassembles as you scroll through the Experience section
- Editorial dark-mode UI overlay with staggered reveals
- Smooth scrolling via Lenis + GSAP ticker sync
- Responsive layout, reduced-motion support, grain + vignette overlays
- No build step — ES modules + CDN imports

## Project structure

```
ashkan-portfolio/
├── index.html
├── style.css
├── README.md
├── js/
│   ├── main.js
│   ├── SceneManager.js
│   └── ExplodeAnimationController.js
└── assets/
    ├── ashkan.png
    └── projects/          (app screenshots)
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

- Three.js r170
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
