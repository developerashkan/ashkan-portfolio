# Ashkan Bahmani — Cinematic 3D Portfolio

An interactive, scroll-driven portfolio for **Ashkan Bahmani — Senior Mobile Engineer**. The project combines an editorial portfolio interface with a real-time **Three.js/WebGL** environment whose camera journey is controlled by page scroll.

**Live site:** https://developerashkan.github.io/ashkan-portfolio/

## What is implemented

### Cinematic 3D journey

The background is an actual WebGL scene, not a video. `SceneManager.js` builds and animates a continuous forward `-Z` journey through:

1. **Deep Space · Orion Arm** — procedural spiral galaxy with 4 arms and thousands of particles.
2. **The Grid · Code Stream** — GPU-animated Matrix-style glyph rain using custom GLSL shaders and a generated glyph atlas.
3. **Sol System · Planetary Flyby** — procedural celestial bodies, including banded Jupiter and ringed Saturn.
4. **Approach Vector · Earth** — textured Earth with day, normal, specular, clouds and night-light maps, plus a Fresnel-style atmosphere and Moon.
5. **Descent · Yerevan** — final camera sequence ending at a pulsing beacon positioned at Yerevan, Armenia (40.1792° N, 44.4991° E).

The scene also includes a deep starfield, mouse/pointer parallax, Unreal Bloom post-processing, ACES filmic tone mapping, procedural canvas textures and animated lighting.

### Portfolio interface

- Editorial dark UI layered over the WebGL canvas.
- Fixed navigation with active-section highlighting.
- Responsive mobile burger menu.
- Scroll progress bar.
- Live journey-stage HUD updated from normalized scroll progress.
- IntersectionObserver reveal animations with staggered delays.
- Lenis smooth scrolling synchronized with the GSAP ticker.
- Smooth anchor scrolling.
- Grain and vignette overlays.
- `prefers-reduced-motion` support: continuous animation is disabled and a static frame is rendered.

### Card Blaze

`blaze.js` adds a separate 2D canvas effect to experience, project, skill and contact cards. It simulates warm sparks, smoke and bottom-edge glow. The effect is subtle at idle and becomes stronger on pointer hover. `IntersectionObserver` pauses simulation for cards outside the viewport.

## Scroll architecture

`main.js` calculates document scroll progress from **0 → 1** and passes it to `SceneManager.setProgress()`.

```text
scroll position
      ↓
normalized progress 0..1
      ↓
SceneManager.setProgress()
      ↓
camera keyframe interpolation + stage HUD
      ↓
Three.js update/render
```

Major scene positions currently used by the implementation:

```text
Galaxy        Z = -60
Code Rain     Z = -155
Solar System  Z = -280
Earth         Z = -430
```

The camera uses additional keyframes between these positions and during the final Yerevan descent.

## Rendering stack

`SceneManager.js` directly uses:

- Three.js `WebGLRenderer`
- `PerspectiveCamera`
- `BufferGeometry` and custom buffer attributes
- `Points` / `PointsMaterial`
- `TextureLoader`
- Canvas-generated textures
- Custom GLSL vertex/fragment shaders
- Ambient, directional and point lights
- `EffectComposer`
- `RenderPass`
- `UnrealBloomPass`
- `OutputPass`
- ACES Filmic tone mapping
- PMREM/environment setup

The code-rain shader uses custom attributes including `aSpeed`, `aGlyph` and `aBright`. The Earth renderer uses separate surface, normal, specular, cloud and night-light textures.

## Portfolio content

The HTML currently contains:

### Experience

- **Mobile Team Lead — Vitruvian Shield** — Feb 2024–Jun 2026
- **Flutter & Native Mobile Developer — Orang Pajohan Parseh** — Feb 2021–Dec 2023
- **Flutter Developer — Lutus** — Jan 2020–Jan 2021
- **Android & iOS Developer — Ariana Artificial Intelligence** — Sep 2017–Jan 2020
- Robotics highlight: **1st Place · Asia-Pacific RoboCup 2018** with a Python/ESP32 computer-vision system.

### Selected projects

| Project | Technologies / focus |
|---|---|
| Vitruvian Shield | Flutter · Kotlin · BLE · On-device AI · Azure |
| Orang Tracker | Flutter · SignalR · WebSocket · Native Android/iOS |
| World Lens | Flutter · Spatial UI · Real-time data |
| Lutus | Flutter · BLoC · Design System |
| ESP32 Weather Station | MicroPython · DHT11 · Embedded/Web/API |
| Ollama Chat | Flutter · On-device LLM · Offline streaming |
| rehoboam_neural_ui | Flutter · pub.dev · Neural/particle UI |
| device_finder | Flutter · pub.dev · BLE · Radar UI |

The repository also contains `crypto flow.png` and `kaaryaar.png` in `assets/projects/`, but these are **not currently rendered by the project cards in `index.html`**.

### Skills displayed in the UI

- Native Android: Kotlin, Java, Jetpack Compose, MVVM, Clean Architecture, Room, WorkManager, Coroutines, multi-module, BLE, NFC, Accessibility.
- Native iOS: Swift, SwiftUI, UIKit, MVVM, Clean Architecture, Accessibility, App Store release management.
- Flutter/Cross-platform: Flutter, Dart, BLoC, Riverpod, Provider, Platform Channels, FFI, Flutter Web/Desktop, Xamarin.Forms.
- AI/ML: TensorFlow Lite, Ollama/on-device LLMs, MCP, NLP, EfficientNet.
- Architecture/quality: SOLID, DI, TDD, Rust, C/C++ FFI, GraphQL, REST, unit/widget/E2E testing.
- Backend/DevOps/connectivity: FastAPI, Django, Flask, PostgreSQL, GitHub Actions, Codemagic, Fastlane, Firebase, Azure, MQTT, WebSocket, Hive, Isar.

## Project structure

```text
ashkan-portfolio/
├── .github/
├── assets/
│   ├── ashkan.png
│   ├── projects/
│   │   ├── crypto flow.png
│   │   ├── device_finder.jpg
│   │   ├── esp32 weather situation.png
│   │   ├── kaaryaar.png
│   │   ├── lutus.png
│   │   ├── ollama.png
│   │   ├── orang tracker.png
│   │   ├── rehoboam_neural_ui.png
│   │   ├── vitruvian shield.png
│   │   └── world lens.png
│   └── textures/
│       ├── earth_atmos_2048.jpg
│       ├── earth_clouds_1024.png
│       ├── earth_lights_2048.png
│       ├── earth_normal_2048.jpg
│       ├── earth_specular_2048.jpg
│       └── moon_1024.jpg
├── js/
│   ├── SceneManager.js
│   ├── blaze.js
│   └── main.js
├── index.html
├── style.css
└── README.md
```

## Runtime flow

```text
index.html
  ├── portfolio markup
  ├── WebGL canvas
  ├── Three.js modules
  ├── GSAP / ScrollTrigger
  ├── Lenis
  └── Google Fonts
        ↓
main.js
  ├── initializes Lenis + GSAP
  ├── creates SceneManager
  ├── initializes Card Blaze
  ├── observes sections/reveal elements
  └── runs the animation/render loop
        ↓
SceneManager.js              blaze.js
  └── 3D world                  └── 2D card particles
```

## Performance & accessibility

The implementation includes:

- Mobile detection using viewport size/coarse pointer.
- Reduced particle counts on mobile (`900` stars / `9,000` galaxy particles vs `1,600` / `15,000` on larger displays).
- Renderer pixel-ratio cap of `1.75` on mobile and `2` on desktop.
- `powerPreference: "high-performance"` for WebGL.
- IntersectionObserver-based activation of Card Blaze only near visible cards.
- Bounded spark/smoke populations.
- ResizeObserver-based card-canvas sizing.
- Full `prefers-reduced-motion` fallback for the main 3D animation and card effects.

## Dependencies

There is **no `package.json`, npm dependency tree, React app, Vite project or build step**. Browser dependencies are loaded directly from CDN resources in `index.html`.

- **Three.js** — 3D/WebGL rendering and post-processing modules.
- **GSAP + ScrollTrigger** — animation and scroll integration.
- **Lenis** — smooth scrolling.
- **Inter + Space Grotesk** — Google Fonts.

The application code is native browser JavaScript using ES modules.

## Run locally

Because ES modules and CDN resources are used, serve the directory over HTTP instead of opening `index.html` directly with `file://`.

### Python

```bash
python3 -m http.server 4427
```

Open:

```text
http://127.0.0.1:4427/
```

### Node

```bash
npx serve .
```

## Deployment

This is a static site and requires no build command. It can be deployed to GitHub Pages, Vercel, Netlify, Cloudflare Pages, or another static web server. The repository is public and has GitHub Pages enabled.

## Browser requirements

A modern browser with **WebGL**, ES module support and standard browser APIs such as `IntersectionObserver` and `ResizeObserver` is required. The scene adapts its workload for mobile devices.

## Implementation notes

This README is intentionally aligned with the current source rather than an idealized architecture:

- The project is **plain HTML/CSS/JavaScript**, not React/Vite/Next.js.
- The cinematic background is a live Three.js scene.
- Scroll directly controls the 3D camera journey.
- `main.js` owns application orchestration and UI observers.
- `SceneManager.js` owns the WebGL world, camera, shaders, lighting and post-processing.
- `blaze.js` owns the card particle/smoke effect.
- Several project images exist as repository assets without being displayed in the current HTML.

## License

No explicit license file is currently present. Until a license is added, the source should not be assumed to be released under a permissive open-source license.

---

© 2026 Ashkan Bahmani
