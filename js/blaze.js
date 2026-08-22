/**
 * blaze.js
 * Card "Blaze" effect inspired by Canvas UI (canvasui.dev/docs/components/blaze).
 * Warm sparks, smoke and a heat glow rise from the bottom edge of each glass
 * card into its content. Subtle embers at idle, full blaze on hover.
 */

const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const IDLE = 0.16;

function makeSparkSprite(inner, outer) {
  const s = document.createElement("canvas");
  s.width = s.height = 64;
  const ctx = s.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return s;
}

class CardBlaze {
  constructor(card) {
    this.card = card;

    this.canvas = document.createElement("canvas");
    this.canvas.className = "card-blaze";
    this.canvas.setAttribute("aria-hidden", "true");
    card.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d");

    this.sparks = [];
    this.smoke = [];
    this.intensity = 0;
    this.target = IDLE;
    this.time = Math.random() * 100;
    this.spawnAcc = 0;
    this.smokeAcc = 0;
    this.visible = false;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.spriteHot = makeSparkSprite(
      "rgba(255,242,205,1)",
      "rgba(255,150,40,0.55)"
    );
    this.spriteWarm = makeSparkSprite(
      "rgba(255,185,105,0.9)",
      "rgba(255,95,20,0.38)"
    );

    card.addEventListener("pointerenter", () => (this.target = 1));
    card.addEventListener("pointerleave", () => (this.target = IDLE));

    new ResizeObserver(() => this.resize()).observe(card);
    new IntersectionObserver(
      (entries) => (this.visible = entries[entries.length - 1].isIntersecting),
      { rootMargin: "140px" }
    ).observe(card);

    this.resize();
  }

  resize() {
    const r = this.card.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(90, Math.round(r.height * 0.62));
    this.canvas.style.height = `${Math.round((this.h / r.height) * 100)}%`;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  spawnSpark() {
    if (this.sparks.length > 150) return;
    this.sparks.push({
      x: this.w * (0.5 + (Math.random() - 0.5) * 0.94),
      y: this.h + 6 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 12,
      vy: -(30 + Math.random() * 85),
      swayAmp: 3 + Math.random() * 11,
      swayFreq: 0.5 + Math.random() * 1.7,
      phase: Math.random() * Math.PI * 2,
      life: 0,
      ttl: 1.3 + Math.random() * 1.9,
      size: 2.4 + Math.random() * 7,
      hot: Math.random() < 0.42,
    });
  }

  spawnSmoke() {
    if (this.smoke.length > 26) return;
    this.smoke.push({
      x: this.w * (0.35 + Math.random() * 0.3),
      y: this.h + 10,
      vx: (Math.random() - 0.5) * 6,
      vy: -(14 + Math.random() * 22),
      life: 0,
      ttl: 2.2 + Math.random() * 2,
      size: 40 + Math.random() * 70,
    });
  }

  step(dt) {
    const { ctx, w, h } = this;
    this.intensity += (this.target - this.intensity) * Math.min(1, dt * 3.2);
    const I = this.intensity;
    this.time += dt;

    // Emission scales with intensity
    this.spawnAcc += (4 + 110 * I) * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      this.spawnSpark();
    }
    this.smokeAcc += (0.8 + 9 * I) * dt;
    while (this.smokeAcc >= 1) {
      this.smokeAcc--;
      this.spawnSmoke();
    }

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Warm ambient glow near bottom edge (flickers like firelight)
    const flicker =
      0.82 +
      0.13 * Math.sin(this.time * 8.3) +
      0.05 * Math.sin(this.time * 21.7 + 1.4);
    const glow = ctx.createLinearGradient(0, h, 0, h * 0.18);
    glow.addColorStop(0, `rgba(255,128,36,${(0.09 + 0.2 * I) * flicker})`);
    glow.addColorStop(0.55, `rgba(255,110,30,${(0.03 + 0.07 * I) * flicker})`);
    glow.addColorStop(1, "rgba(255,110,30,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Smoke — large soft warm blobs
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const s = this.smoke[i];
      s.life += dt;
      if (s.life >= s.ttl) {
        this.smoke.splice(i, 1);
        continue;
      }
      const t = s.life / s.ttl;
      s.x += (s.vx + Math.sin(this.time * 0.7 + s.size) * 5) * dt;
      s.y += s.vy * dt;
      const fade = Math.sin(Math.PI * t) * 0.05 * (0.35 + I);
      const size = s.size * (1 + t * 1.6);
      ctx.globalAlpha = fade;
      ctx.drawImage(this.spriteWarm, s.x - size / 2, s.y - size / 2, size, size);
    }

    // Sparks — additive light
    ctx.globalCompositeOperation = "lighter";
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life += dt;
      if (p.life >= p.ttl || p.y < -20) {
        this.sparks.splice(i, 1);
        continue;
      }
      const t = p.life / p.ttl;
      p.vy *= 1 - 0.28 * dt;
      p.x +=
        (p.vx + Math.sin(this.time * p.swayFreq + p.phase) * p.swayAmp) * dt;
      p.y += p.vy * dt;
      const fade = Math.pow(Math.sin(Math.PI * t), 0.65);
      const size = p.size * (1 - t * 0.45) * (0.75 + I * 0.45);
      ctx.globalAlpha = fade * (0.35 + 0.65 * I);
      ctx.drawImage(
        p.hot ? this.spriteHot : this.spriteWarm,
        p.x - size / 2,
        p.y - size / 2,
        size,
        size
      );
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

export function initCardBlaze() {
  if (REDUCED) return;
  const cards = document.querySelectorAll(
    ".exp-card, .project-card, .skill-group, .contact-item"
  );
  if (!cards.length) return;

  const instances = Array.from(cards, (c) => new CardBlaze(c));

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const b of instances) {
      if (b.visible) b.step(dt);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
