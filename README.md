# Ashkan Bahmani · Cinematic 3D Portfolio

A scroll-driven portfolio for **Ashkan Bahmani, Senior Mobile Engineer based in Shiraz, Iran**. Page scroll flies a real-time **Three.js / WebGL** camera from a spiral galaxy to a beacon over Shiraz, while an editorial interface tells the story on top.

**Live site:** https://developerashkan.github.io/ashkan-portfolio/

## The flight

`js/SceneManager.js` builds one continuous `-Z` corridor, driven by scroll progress `0 → 1`:

1. **Deep space · Orion arm**: a procedural four-arm spiral galaxy.
2. **The grid · Code stream**: GPU glyph rain from a generated atlas (custom GLSL).
3. **Sol system · Flyby**: sun with corona, banded and ringed planets.
4. **Approach · Earth**: day, normal, specular, cloud and night-light maps, a Fresnel atmosphere and the Moon.
5. **Descent · Shiraz**: the camera settles over a pulsing beacon at Shiraz (29.5918° N, 52.5837° E). Great-circle arcs draw out from Shiraz to Zurich and Dubai, where past work was based.

Also: deep starfield, pointer parallax, Unreal Bloom, ACES filmic tone mapping.

## Interface

- Design language in [`DESIGN.md`](DESIGN.md): black canvas, uppercase condensed display (Barlow Condensed), hairlines, ghost pill CTAs. The 3D scene supplies all the colour.
- Preloader driven by the texture `LoadingManager`, with a 9 s safety timeout.
- Telemetry HUD: flight stage, and a live **distance to Shiraz** read-out that falls from 26,000 light-years to 400 km as you scroll.
- A label pinned to the Shiraz beacon on screen during the final descent.
- Sections: hero with key stats, mission-log experience, RoboCup callout, selected work, open-source index, toolkit, contact with Shiraz local time.
- Accessibility: skip link, visible focus, `aria-expanded` menu with Escape to close, AA contrast, `prefers-reduced-motion` renders still frames only.
- Performance: no backdrop blur, the render loop pauses while the tab is hidden, pixel ratio capped (1.75 mobile, 2 desktop, also after resize), fewer particles on mobile.

## Structure

```text
ashkan-portfolio/
├── assets/            portrait, project screenshots, Earth and Moon textures
├── js/
│   ├── SceneManager.js   3D world, camera path, shaders, beacon, arcs
│   └── main.js           Lenis + GSAP, HUD, loader, reveals, nav
├── index.html
├── style.css          tokens on :root, then components
├── DESIGN.md
└── .github/workflows/pages.yml
```

## Run locally

ES modules and CDN imports need HTTP, not `file://`:

```bash
python -m http.server 4427
```

Then open http://127.0.0.1:4427/.

There is no build step and no `package.json`. Three.js, GSAP, ScrollTrigger and Lenis load from CDNs.

## Deployment

Every push to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`.

---

© 2026 Ashkan Bahmani
