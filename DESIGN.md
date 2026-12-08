---
name: Ashkan Bahmani portfolio
reference: Adapted from the "aerospace mission site" system in VoltAgent/awesome-design-md (systems/spacex.md, MIT). Design language only; no brand names, logos or imagery are reused.
colors:
  canvas-night: "#000000"
  canvas-night-soft: "#0a0a0a"
  on-primary: "#ffffff"
  on-primary-mute: "#f0f0fa"
  text-dim: "#c4c6d0"
  text-muted: "#9a9ca8"
  hairline: "#3a3a3f"
  hairline-soft: "rgba(255,255,255,0.10)"
  panel: "rgba(0,0,0,0.74)"
  beacon: "#ffd27d"
typography:
  display: "Barlow Condensed 700, uppercase, line-height 0.9–0.95, +0.02em"
  body: "Barlow 400/500, 16px, line-height 1.5–1.7"
  micro-cap: "12–13px, uppercase, +0.12–0.16em"
rounded: { xs: 4px, sm: 8px, pill: 32px }
spacing: { xxs: 4px, xs: 8px, sm: 12px, md: 16px, lg: 18px, xl: 24px, xxl: 32px, huge: 48px }
---

## Rules

- **The 3D scene is the photograph.** It supplies every colour. UI chrome is black, white and hairlines only.
- **One accent, one place:** `beacon` gold appears only on the Shiraz beacon read-out, matching the beacon in the scene.
- **Display type is uppercase** Barlow Condensed 700 with tight leading. Body copy stays sentence case.
- **One ghost pill CTA per band.** Secondary actions are underlined uppercase text links.
- **No shadows, no blur, no glow on UI.** Text over the scene sits on `panel` (solid black at 74%, 1px `hairline-soft`) or on the left-column grade.
- **Numbers are tabular** (`font-variant-numeric: tabular-nums`) in stats, HUD and dates.
- **Motion:** reveals ease out over ~1 s; reduced motion renders still frames with no transitions.

Tokens live as CSS custom properties on `:root` in `style.css`.
