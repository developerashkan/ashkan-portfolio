---
name: Ashkan Bahmani portfolio
reference: Type, bands and HUD adapted from the "aerospace mission site" system in VoltAgent/awesome-design-md (systems/spacex.md, MIT); card surfaces follow the dark product-card pattern from systems/linear.app.md. Design language only; no brand names, logos or imagery are reused.
colors:
  canvas-night: "#000000"
  canvas-night-soft: "#0a0a0a"
  on-primary: "#ffffff"
  on-primary-mute: "#f0f0fa"
  text-dim: "#c4c6d0"
  text-muted: "#9a9ca8"
  hairline: "#3a3a3f"
  hairline-soft: "rgba(255,255,255,0.10)"
  surface: "rgba(10,12,18,0.90)"
  edge: "rgba(255,255,255,0.09)"
  edge-hover: "rgba(255,255,255,0.20)"
  beacon: "#5ad8ff"
typography:
  display: "Barlow Condensed 700, uppercase, line-height 0.9–0.95, +0.02em"
  body: "Barlow 400/500, 16px, line-height 1.5–1.7"
  micro-cap: "11–13px, uppercase, +0.12–0.16em"
rounded: { xs: 4px, sm: 8px, card: 20px, pill: 32px }
spacing: { xxs: 4px, xs: 8px, sm: 12px, md: 16px, lg: 18px, xl: 24px, xxl: 32px, huge: 48px }
---

## Rules

- **The 3D scene is the photograph.** It supplies the colour; UI chrome stays black, white and hairlines.
- **One accent:** `beacon` cyan marks Shiraz (scene marker, its label, the coordinates) and live states (the availability dot). It is cool on purpose, so it reads against the warm desert around Shiraz.
- **Display type is uppercase** Barlow Condensed 700 with tight leading. Body copy and card titles stay sentence case.
- **Cards** sit on `surface` with a 1px `edge`, `card` radius, a faint top-inner highlight and a soft drop shadow. On fine pointers a radial spotlight follows the cursor; the edge brightens to `edge-hover` on hover. Card content order: kicker, title, one-line description, chips.
- **Chips** are small rounded pills on a translucent fill; never more than one row of emphasis per card.
- **Screenshots** sit inside a lit stage (`object-fit: contain`, padding, drop shadow), never cropped.
- **Portrait** is round and in colour, framed by a slowly rotating conic ring.
- **One ghost pill CTA per band.** Secondary actions are underlined uppercase text links.
- **The final frame keeps Shiraz clear of content:** right third on wide screens, below the contact tiles on tall screens; its label clamps inside the viewport.
- **Numbers are tabular** (`font-variant-numeric: tabular-nums`) in stats, HUD and dates.
- **Motion:** reveals ease out over about 1 s with a short stagger; reduced motion renders still frames with no transitions.

Tokens live as CSS custom properties on `:root` in `style.css`.
