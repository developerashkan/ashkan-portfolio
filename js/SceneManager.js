/**
 * SceneManager.js
 * Continuous cinematic journey along a -Z corridor, driven by
 * normalized scroll progress (0 → 1):
 *
 *   Galaxy (hero) → Code-rain tunnel → Solar system → Earth → Shiraz beacon
 *
 * Real NASA-derived Earth textures (day / normal / specular / clouds /
 * night lights), UnrealBloom postprocessing, fresnel atmosphere shader,
 * GPU-animated code rain, great-circle arcs from Shiraz to past work
 * locations, mouse parallax.
 */

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const GALAXY_Z = -60;
const RAIN_Z = -155;
const SOLAR_Z = -280;
const EARTH_Z = -430;

// Home base and the places the work has reached (lat, lon in degrees)
export const HOME = { name: "Shiraz", lat: 29.5918, lon: 52.5837 };
const ROUTES = [
  { name: "Zurich", lat: 47.3769, lon: 8.5417 },
  { name: "Dubai", lat: 25.2048, lon: 55.2708 },
];

function latLonToLocal(lat, lon, r) {
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;
  return new THREE.Vector3(
    -(r * Math.sin(phi) * Math.cos(theta)),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
}

/* ------------------------------------------------------------------ */
/* Canvas texture helpers                                              */
/* ------------------------------------------------------------------ */

function makeRadialTexture(size, stops) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(
    size / 2, size / 2, 0,
    size / 2, size / 2, size / 2
  );
  for (const [t, color] of stops) g.addColorStop(t, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function makeGlyphAtlas() {
  const cells = 8;
  const px = 64;
  const c = document.createElement("canvas");
  c.width = c.height = cells * px;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.font = `bold ${px * 0.72}px "Courier New", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const chars =
    "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ0123456789<>{}[]()#$%&*+=/\\|;:~ABCDEFZKX";
  let seed = 1234;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const ch = chars[Math.floor(rand() * chars.length)];
      ctx.globalAlpha = 0.55 + rand() * 0.45;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(ch, gx * px + px / 2, gy * px + px / 2 + 2);
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function makeBandTexture(bands, w = 256, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  let y = 0;
  while (y < h) {
    const bh = 6 + Math.random() * 22;
    ctx.fillStyle = bands[Math.floor(Math.random() * bands.length)];
    ctx.globalAlpha = 0.75 + Math.random() * 0.25;
    ctx.fillRect(0, y, w, bh);
    y += bh;
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Shaders                                                             */
/* ------------------------------------------------------------------ */

const RAIN_VERT = /* glsl */ `
attribute float aSpeed;
attribute vec2 aGlyph;
attribute float aBright;
uniform float uTime;
uniform float uSize;
varying vec2 vGlyph;
varying float vBright;
void main() {
  vGlyph = aGlyph;
  vBright = aBright;
  vec3 p = position;
  p.y = mod(p.y - uTime * aSpeed, 46.0) - 23.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(uSize * aBright * (150.0 / -mv.z), 1.0, 42.0);
  gl_Position = projectionMatrix * mv;
}`;

const RAIN_FRAG = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vGlyph;
varying float vBright;
void main() {
  vec2 uv = vGlyph + gl_PointCoord * 0.125;
  vec4 s = texture2D(uAtlas, uv);
  if (s.a < 0.08) discard;
  vec3 col = mix(vec3(0.42, 0.62, 1.0), vec3(0.92, 0.96, 1.0), vBright);
  gl_FragColor = vec4(col * (0.35 + vBright), s.a * vBright);
}`;

// Physically-motivated Earth: lit day side, city lights only at night,
// ocean sun-glint from the specular map, cloud shadows, twilight band and
// an inner Rayleigh-style rim. Outputs linear colour; OutputPass tone-maps.
const EARTH_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vTangentW;
void main() {
  vUv = uv;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  // sphere tangent along increasing longitude
  vTangentW = normalize(mat3(modelMatrix) * vec3(-position.z, 0.0, position.x));
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const EARTH_FRAG = /* glsl */ `
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uSpec;
uniform sampler2D uNormal;
uniform sampler2D uClouds;
uniform vec3 uSunDir;
uniform float uCloudShift;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vTangentW;
void main() {
  vec3 Ng = normalize(vNormalW);
  vec3 T = normalize(vTangentW - Ng * dot(Ng, vTangentW));
  vec3 B = cross(Ng, T);
  vec3 nm = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
  vec3 N = normalize(T * nm.x * 0.6 + B * nm.y * 0.6 + Ng * nm.z);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(cameraPosition - vPosW);

  float ndlG = dot(Ng, L);
  float ndl = max(dot(N, L), 0.0);
  float dayMask = smoothstep(-0.12, 0.25, ndlG);

  vec3 day = texture2D(uDay, vUv).rgb;
  // soft shadow from the cloud layer, offset toward the sun
  float cloud = texture2D(uClouds, vUv + vec2(uCloudShift - 0.0025, 0.0015)).r;
  vec3 col = day * (ndl * 1.05 + 0.012) * (1.0 - cloud * 0.35 * dayMask);

  // ocean glint
  float water = texture2D(uSpec, vUv).r;
  vec3 H = normalize(L + V);
  float glint = pow(max(dot(N, H), 0.0), 90.0) * water * dayMask;
  col += vec3(1.0, 0.93, 0.82) * glint * 0.9;
  col += vec3(0.04, 0.09, 0.16) * water * ndl * 0.6;

  // warm twilight band along the terminator
  float tw = exp(-pow(ndlG * 7.0, 2.0));
  col = mix(col, col * vec3(1.25, 0.72, 0.5) + vec3(0.03, 0.012, 0.0), tw * 0.55);

  // city lights on the night side only
  vec3 night = texture2D(uNight, vUv).rgb;
  float nightMask = 1.0 - smoothstep(-0.18, 0.06, ndlG);
  col += night * vec3(1.0, 0.78, 0.48) * nightMask * 1.6;

  // inner atmospheric rim, brighter toward the sun
  float fres = pow(1.0 - max(dot(Ng, V), 0.0), 2.6);
  vec3 sky = vec3(0.32, 0.58, 1.0);
  col += sky * fres * (0.08 + 0.9 * smoothstep(-0.3, 0.6, ndlG));

  gl_FragColor = vec4(col, 1.0);
}`;

const CLOUD_FRAG = /* glsl */ `
uniform sampler2D uClouds;
uniform vec3 uSunDir;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vec3 N = normalize(vNormalW);
  float ndl = dot(N, normalize(uSunDir));
  float a = texture2D(uClouds, vUv).r; // grayscale coverage map
  float lit = smoothstep(-0.15, 0.45, ndl);
  vec3 c = vec3(1.0) * (0.03 + lit * 0.95);
  gl_FragColor = vec4(c, a * (0.2 + 0.7 * lit));
}`;

const ATMO_VERT = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vNormalV;
void main() {
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Outer glow shell (back faces): thin limb glow, strongest on the lit side
const ATMO_FRAG = /* glsl */ `
uniform vec3 uSunDir;
varying vec3 vNormalW;
varying vec3 vNormalV;
void main() {
  // back faces: glow peaks just outside the limb and fades into space
  float i = pow(clamp(0.72 + dot(normalize(vNormalV), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 3.2);
  float sun = smoothstep(-0.35, 0.55, dot(normalize(vNormalW), normalize(uSunDir)));
  vec3 c = vec3(0.32, 0.6, 1.0) * i * (0.12 + 1.0 * sun);
  gl_FragColor = vec4(c, 1.0);
}`;

const ARC_VERT = /* glsl */ `
varying float vU;
void main() {
  vU = uv.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ARC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uReveal;
uniform vec3 uColor;
varying float vU;
void main() {
  if (vU > uReveal) discard;
  float pulse = fract(vU * 3.0 - uTime * 0.35);
  float head = smoothstep(0.86, 1.0, pulse);
  float a = 0.22 + head * 0.9;
  gl_FragColor = vec4(uColor * (0.6 + head * 1.6), a);
}`;

/* ------------------------------------------------------------------ */

export class SceneManager {
  constructor(canvas, { onLoadProgress, onLoaded } = {}) {
    this.canvas = canvas;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.progress = 0;
    this.elapsed = 0;

    const isMobile =
      this.width < 768 ||
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    this.isMobile = isMobile;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04060a);
    this.scene.fog = new THREE.FogExp2(0x04060a, 0.0042);

    this.camera = new THREE.PerspectiveCamera(55, this.width / this.height, 0.1, 900);
    this.camera.position.set(0, 6, 26);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(this.width, this.height);
    this.maxDpr = isMobile ? 1.75 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxDpr));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.loadingManager = new THREE.LoadingManager(
      () => onLoaded?.(),
      (_url, loaded, total) => onLoadProgress?.(loaded / total)
    );
    this.loader = new THREE.TextureLoader(this.loadingManager);
    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.clock = new THREE.Clock();

    this._setupLights();
    this._buildStarfield();
    this._buildGalaxy();
    this._buildCodeRain();
    this._buildSolarSystem();
    this._buildEarth();
    this._buildFinalKeyframes();

    // Camera keyframes — continuous forward flight down the corridor
    this.cameraKeyframes = [
      { t: 0.00, pos: [0, 6, 26],        look: [0, 1, GALAXY_Z] },
      { t: 0.10, pos: [4, 3, -18],       look: [0, 0, GALAXY_Z + 20] },
      { t: 0.18, pos: [0, 1, -98],       look: [0, 0.5, RAIN_Z] },
      { t: 0.28, pos: [-2.5, 0.5, -168], look: [0, 0, RAIN_Z - 70] },
      { t: 0.38, pos: [3, 2, -232],      look: [0, 0, SOLAR_Z] },
      { t: 0.47, pos: [17, 10, -262],    look: [0, 0, SOLAR_Z - 5] },
      { t: 0.56, pos: [-16, 6, -318],    look: [0, 0, -350] },
      { t: 0.66, pos: [-6, 3, -382],     look: [0, 0, EARTH_Z] },
      { t: 0.76, pos: [10, 4, -414],     look: [0, 0, EARTH_Z] },
      ...this.finalKeyframes,
    ];

    this._tempPos = new THREE.Vector3();
    this._tempLook = new THREE.Vector3();
    this._currentLook = new THREE.Vector3(0, 1, GALAXY_Z);

    this.pointerTarget = { x: 0, y: 0 };
    this.pointerSmooth = { x: 0, y: 0 };
    this.parallaxStrength = isMobile ? 0.22 : 0.5;

    this._setupPostProcessing();
    this._setupPointer();

    window.addEventListener("resize", () => this._onResize());
  }

  /* ---------------------------------------------------------------- */

  _setupLights() {
    this.scene.add(new THREE.AmbientLight(0x2a3550, 0.42));

    // Sunlight raking across the Earth's face during approach
    this.sunLight = new THREE.DirectionalLight(0xfff3e0, 1.45);
    this.sunLight.position.set(-48, 58, -330);
    this.sunLight.target.position.set(0, 0, EARTH_Z);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // The system sun itself lights the planets
    this.solarLight = new THREE.PointLight(0xffb066, 1100, 420, 1.6);
    this.solarLight.position.set(0, 0, SOLAR_Z);
    this.scene.add(this.solarLight);
  }

  _buildStarfield() {
    const count = this.isMobile ? 900 : 1600;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 300;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 190;
      positions[i * 3 + 2] = 50 - Math.random() * 620;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbfd4ff,
      map: makeRadialTexture(64, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,0.9)"], [1, "rgba(255,255,255,0)"]]),
      size: 1.15,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.starfield = new THREE.Points(geo, mat);
    this.scene.add(this.starfield);
  }

  /* ---------------------------------------------------------------- */

  _buildGalaxy() {
    const N = this.isMobile ? 9000 : 15000;
    const g = new THREE.Group();
    g.position.set(0, 0, GALAXY_Z);
    g.rotation.set(-0.42, 0, 0.16);
    this.galaxyGroup = g;

    const arms = 4;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const core = new THREE.Color(0xf2f6ff);
    const inner = new THREE.Color(0xaac8ff);
    const mid = new THREE.Color(0x3d8bfd);
    const edge = new THREE.Color(0x7a4fd8);
    const spark = new THREE.Color(0xe4efff);
    const tmp = new THREE.Color();

    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      let x, y, z;

      if (Math.random() < 0.14) {
        const r = Math.pow(Math.random(), 2) * 3.2;
        const th = Math.random() * TAU;
        const ph = Math.acos(2 * Math.random() - 1);
        x = r * Math.sin(ph) * Math.cos(th);
        y = r * Math.cos(ph) * 0.6;
        z = r * Math.sin(ph) * Math.sin(th);
        tmp.copy(core);
      } else {
        const t = Math.random();
        const r = 0.6 + Math.pow(t, 0.7) * 29;
        const armA = ((i % arms) / arms) * TAU;
        const jit = Math.max(0.06, 0.34 - r * 0.009);
        const ang = armA + r * 0.16 + (Math.random() + Math.random() - 1) * jit;
        x = Math.cos(ang) * r + (Math.random() - 0.5) * 0.9;
        z = Math.sin(ang) * r + (Math.random() - 0.5) * 0.9;
        y = (Math.random() + Math.random() - 1) * 2.4 * Math.max(0.12, 1 - r / 34);

        const u = THREE.MathUtils.clamp((r - 0.6) / 29, 0, 1);
        tmp.copy(inner).lerp(mid, Math.min(1, u * 2));
        if (u > 0.5) tmp.lerp(edge, (u - 0.5) * 2);
        if (Math.random() < 0.03) tmp.copy(spark);
      }

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
      col[i3] = tmp.r;
      col[i3 + 1] = tmp.g;
      col[i3 + 2] = tmp.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: this.isMobile ? 0.24 : 0.2,
      map: makeRadialTexture(64, [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.85)"], [1, "rgba(255,255,255,0)"]]),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    g.add(new THREE.Points(geo, mat));

    // Luminous core + haze sprites
    const coreSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeRadialTexture(256, [
        [0, "rgba(255,255,255,1)"],
        [0.22, "rgba(200,220,255,0.65)"],
        [0.55, "rgba(90,130,255,0.16)"],
        [1, "rgba(0,0,20,0)"],
      ]),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    coreSprite.scale.setScalar(26);
    g.add(coreSprite);
    this.galaxyCore = coreSprite;

    const hazeColors = ["rgba(61,91,255,", "rgba(138,92,255,", "rgba(31,111,143,"];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeRadialTexture(128, [[0, `${hazeColors[i]}0.10)`], [1, `${hazeColors[i]}0)`]]),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      s.scale.setScalar(70 + i * 25);
      s.position.set((i - 1) * 26, (i % 2 === 0 ? 4 : -5), -20 - i * 12);
      g.add(s);
    }

    this.scene.add(g);
  }

  /* ---------------------------------------------------------------- */

  _buildCodeRain() {
    const COLS = this.isMobile ? 70 : 120;
    const TRAIL = 12;
    const count = COLS * TRAIL;

    const position = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const glyph = new Float32Array(count * 2);
    const bright = new Float32Array(count);

    let n = 0;
    for (let c = 0; c < COLS; c++) {
      const ang = Math.random() * TAU;
      const rad = 9 + Math.random() * 7.5;
      const cx = Math.cos(ang) * rad;
      const cz = Math.sin(ang) * rad;
      const lz = -50 + Math.random() * 100;
      const spd = 4.5 + Math.random() * 7;
      const phase = Math.random() * 46;

      for (let k = 0; k < TRAIL; k++) {
        const i3 = n * 3;
        position[i3] = cx + (Math.random() - 0.5) * 0.5;
        position[i3 + 1] = phase + k * 0.62;
        position[i3 + 2] = cz + lz + (Math.random() - 0.5) * 0.5;
        speed[n] = spd;
        const gi = Math.floor(Math.random() * 64);
        glyph[n * 2] = (gi % 8) / 8;
        glyph[n * 2 + 1] = Math.floor(gi / 8) / 8;
        bright[n] = Math.pow(1 - k / TRAIL, 1.6) * (0.55 + Math.random() * 0.45);
        n++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));
    geo.setAttribute("aGlyph", new THREE.BufferAttribute(glyph, 2));
    geo.setAttribute("aBright", new THREE.BufferAttribute(bright, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: this.isMobile ? 5.5 : 7 },
        uAtlas: { value: makeGlyphAtlas() },
      },
      vertexShader: RAIN_VERT,
      fragmentShader: RAIN_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.codeRain = new THREE.Points(geo, mat);
    this.codeRain.position.set(0, 0, RAIN_Z);
    this.scene.add(this.codeRain);
  }

  /* ---------------------------------------------------------------- */

  _buildSolarSystem() {
    const g = new THREE.Group();
    g.position.set(0, 0, SOLAR_Z);
    g.rotation.x = 0.09;
    this.solarGroup = g;
    this.planets = [];

    // --- Sun ---
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffc36b });
    const sun = new THREE.Mesh(new THREE.SphereGeometry(6.5, 48, 48), sunMat);
    g.add(sun);
    this.sun = sun;

    const corona = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeRadialTexture(256, [
        [0, "rgba(255,236,190,0.95)"],
        [0.25, "rgba(255,170,80,0.45)"],
        [0.6, "rgba(255,110,40,0.12)"],
        [1, "rgba(255,80,20,0)"],
      ]),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    corona.scale.setScalar(34);
    g.add(corona);
    this.corona = corona;

    // --- Planets ---
    const defs = [
      { dist: 13,   size: 0.9, color: 0x9c8f84, speed: 0.32, spin: 0.4 },
      { dist: 17.5, size: 1.5, color: 0xd9b077, speed: 0.22, spin: 0.3 },
      { dist: 23,   size: 1.2, color: 0xc1553b, speed: 0.17, spin: 0.45 },
      { dist: 30,   size: 3.4, bands: ["#c8a06a", "#a97e4f", "#e3c79b", "#8f663c"], speed: 0.09, spin: 0.6 },
      { dist: 37.5, size: 2.9, color: 0xd6c08a, speed: 0.065, spin: 0.5, ring: true },
    ];

    defs.forEach((d, idx) => {
      const mat = d.bands
        ? new THREE.MeshStandardMaterial({ map: makeBandTexture(d.bands), roughness: 0.85, metalness: 0.05 })
        : new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.88, metalness: 0.05 });

      const pivot = new THREE.Group();
      pivot.rotation.y = Math.random() * TAU;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(d.size, 36, 36), mat);
      mesh.rotation.z = (Math.random() - 0.5) * 0.3;
      mesh.position.x = d.dist;
      pivot.add(mesh);
      g.add(pivot);

      if (d.ring) {
        const ringTex = makeRadialTexture(128, [
          [0.55, "rgba(210,190,140,0)"],
          [0.62, "rgba(210,190,140,0.55)"],
          [0.72, "rgba(190,165,115,0.22)"],
          [0.8, "rgba(225,205,160,0.6)"],
          [0.92, "rgba(200,175,120,0.3)"],
          [1, "rgba(200,175,120,0)"],
        ]);
        const ringGeo = new THREE.RingGeometry(d.size * 1.35, d.size * 2.1, 96);
        const ringMat = new THREE.MeshBasicMaterial({
          map: ringTex,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          opacity: 0.9,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2 - 0.3;
        mesh.add(ring);
      }

      // Orbit line
      const orbitGeo = new THREE.RingGeometry(d.dist - 0.04, d.dist + 0.04, 128);
      const orbitMat = new THREE.MeshBasicMaterial({
        color: 0x3a4a63,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const orbit = new THREE.Mesh(orbitGeo, orbitMat);
      orbit.rotation.x = -Math.PI / 2;
      g.add(orbit);

      this.planets.push({ pivot, mesh, speed: d.speed, spin: d.spin });
    });

    this.scene.add(g);
  }

  /* ---------------------------------------------------------------- */

  _buildEarth() {
    const R = 9;
    const g = new THREE.Group();
    g.position.set(0, 0, EARTH_Z);
    this.earthGroup = g;

    const dayTex = this.loader.load("assets/textures/earth_atmos_2048.jpg");
    const normalTex = this.loader.load("assets/textures/earth_normal_2048.jpg");
    const specTex = this.loader.load("assets/textures/earth_specular_2048.jpg");
    const cloudTex = this.loader.load("assets/textures/earth_clouds_2048.jpg");
    const lightsTex = this.loader.load("assets/textures/earth_lights_2048.png");

    [dayTex, lightsTex].forEach((t) => (t.colorSpace = THREE.SRGBColorSpace));
    [dayTex, normalTex, specTex, cloudTex].forEach((t) => (t.anisotropy = this.maxAniso));

    // Direction from the Earth toward the sun light, in world space
    const sunDir = new THREE.Vector3(-48, 58, 100).normalize();
    this.sunDir = sunDir;

    this.earthMat = new THREE.ShaderMaterial({
      uniforms: {
        uDay: { value: dayTex },
        uNight: { value: lightsTex },
        uSpec: { value: specTex },
        uNormal: { value: normalTex },
        uClouds: { value: cloudTex },
        uSunDir: { value: sunDir },
        uCloudShift: { value: 0 },
      },
      vertexShader: EARTH_VERT,
      fragmentShader: EARTH_FRAG,
    });
    this.earthMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), this.earthMat);
    g.add(this.earthMesh);

    // Clouds shell, lit by the same sun
    this.cloudsMesh = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.008, 96, 72),
      new THREE.ShaderMaterial({
        uniforms: { uClouds: { value: cloudTex }, uSunDir: { value: sunDir } },
        vertexShader: EARTH_VERT,
        fragmentShader: CLOUD_FRAG,
        transparent: true,
        depthWrite: false,
      })
    );
    g.add(this.cloudsMesh);

    // Thin outer atmosphere
    g.add(new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.12, 96, 72),
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: sunDir } },
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_FRAG,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
        transparent: true,
      })
    ));

    // Moon
    const moonTex = this.loader.load("assets/textures/moon_1024.jpg");
    moonTex.colorSpace = THREE.SRGBColorSpace;
    this.moonPivot = new THREE.Group();
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(2.3, 32, 32),
      new THREE.MeshStandardMaterial({ map: moonTex, roughness: 1, metalness: 0 })
    );
    moon.position.set(-21, 6, 10);
    this.moonPivot.add(moon);
    g.add(this.moonPivot);

    // --- Shiraz beacon --------------------------------------------------
    const mLocal = latLonToLocal(HOME.lat, HOME.lon, R);
    const nLocal = mLocal.clone().normalize();

    // Rotate the planet so Shiraz faces the final camera approach
    const dirToCam = new THREE.Vector3(7, 2.5, 13).normalize();
    const desiredYaw = Math.atan2(dirToCam.x, dirToCam.z);
    const currentYaw = Math.atan2(mLocal.x, mLocal.z);
    g.rotation.y = desiredYaw - currentYaw;
    this.earthMesh.rotation.y += 0.35;
    this.cloudsMesh.rotation.y = this.earthMesh.rotation.y;

    this.marker = new THREE.Group();
    this.marker.position.copy(nLocal.clone().multiplyScalar(R * 1.001));

    const gold = 0x5ad8ff; // beacon accent (cyan reads clearly on desert terrain)

    // --- Hairline beacon: ultra-thin pulsing "code stream" line -----------
    const BEACON_H = 1.1;
    this.pillarMat = new THREE.MeshBasicMaterial({
      color: gold, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const hairGeo = new THREE.CylinderGeometry(0.006, 0.006, BEACON_H, 6, 1, true);
    hairGeo.translate(0, BEACON_H / 2, 0);
    const hairLine = new THREE.Mesh(hairGeo, this.pillarMat);
    hairLine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nLocal);
    this.marker.add(hairLine);

    // Tiny glyph-like dashes streaming upward along the hairline
    this.beaconDashes = [];
    const DASHES = 6;
    for (let i = 0; i < DASHES; i++) {
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(0.03, 0.009),
        new THREE.MeshBasicMaterial({
          color: i % 4 === 0 ? 0xffeccb : gold,
          transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        })
      );
      dash.position.copy(nLocal).multiplyScalar(((i + 0.5) / DASHES) * BEACON_H + 0.06);
      this.marker.add(dash);
      this.beaconDashes.push({ mesh: dash, base: 0.5 + Math.random() * 0.5 });
    }

    // Dark halo under the core keeps the pin readable on bright land
    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 40),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false })
    );
    halo.position.copy(nLocal).multiplyScalar(0.015);
    halo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nLocal);
    this.marker.add(halo);

    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.085, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    dot.position.copy(nLocal).multiplyScalar(0.03);
    dot.quaternion.copy(halo.quaternion);
    this.marker.add(dot);

    this.markerRings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.2, 0.235, 48),
        new THREE.MeshBasicMaterial({
          color: gold, transparent: true, opacity: 0.7,
          depthWrite: false, side: THREE.DoubleSide,
        })
      );
      // marker already sits on the surface; rings hug it, not 2R out
      ring.position.copy(nLocal.clone().multiplyScalar(0.04));
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nLocal);
      this.markerRings.push({ mesh: ring, offset: i * 1.1 });
      this.marker.add(ring);
    }


    this.earthMesh.add(this.marker);

    // --- Great-circle arcs: Shiraz → places the work has reached ----------
    this.arcMats = [];
    this.arcEnds = [];
    for (const dest of ROUTES) {
      const a = nLocal.clone();
      const b = latLonToLocal(dest.lat, dest.lon, 1).normalize();
      const angle = a.angleTo(b);
      const pts = [];
      const SEG = 64;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG;
        const p = new THREE.Vector3()
          .copy(a).multiplyScalar(Math.sin((1 - t) * angle))
          .addScaledVector(b, Math.sin(t * angle))
          .divideScalar(Math.sin(angle));
        const lift = 1.004 + Math.sin(Math.PI * t) * (0.012 + angle * 0.05);
        pts.push(p.multiplyScalar(R * lift));
      }
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uReveal: { value: 0 },
          uColor: { value: new THREE.Color(gold) },
        },
        vertexShader: ARC_VERT,
        fragmentShader: ARC_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.011, 6, false),
        mat
      );
      this.earthMesh.add(tube);
      this.arcMats.push(mat);

      const end = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })
      );
      end.position.copy(b).multiplyScalar(R * 1.004);
      this.earthMesh.add(end);
      this.arcEnds.push(end);
    }

    // World-space marker position for the final camera keyframes
    g.updateMatrixWorld(true);
    const mw = new THREE.Vector3();
    this.marker.getWorldPosition(mw);
    this.markerWorld = mw;
    const eq = new THREE.Quaternion();
    this.earthMesh.getWorldQuaternion(eq);
    this.markerNormalWorld = nLocal.clone().applyQuaternion(eq);

    this.scene.add(g);
  }

  _buildFinalKeyframes() {
    const mw = this.markerWorld;
    const n = this.markerNormalWorld;

    // Close orbit just off the surface at Shiraz (outside radius 9)
    const closePos = [
      mw.x + n.x * 7.5 + 2.4,
      Math.max(-4, mw.y + n.y * 7.5 + 1.2),
      mw.z + n.z * 7.5 + 3.0,
    ];
    const far = [7.5, 3, -436];

    this.finalClosePos = closePos;
    const look = (this.finalLook = [0, 0, 0]);
    this._aimFinalLook();
    this.finalKeyframes = [
      { t: 0.86, pos: far, look },
      {
        t: 0.94,
        pos: [
          far[0] + (closePos[0] - far[0]) * 0.55,
          far[1] + (closePos[1] - far[1]) * 0.55,
          far[2] + (closePos[2] - far[2]) * 0.55,
        ],
        look,
      },
      { t: 1.0, pos: closePos, look },
    ];
  }

  // Frame Shiraz where the contact content leaves room: the right third on
  // wide screens, the lower strip below the stacked tiles on tall ones.
  // Mutates the shared look target, so it can be re-run on resize.
  _aimFinalLook() {
    const mw = this.markerWorld;
    const c = this.finalClosePos;
    const look = this.finalLook;
    look[0] = mw.x;
    look[1] = mw.y;
    look[2] = mw.z;
    const fwd = new THREE.Vector3(mw.x - c[0], mw.y - c[1], mw.z - c[2]);
    const dist = fwd.length();
    fwd.normalize();
    const right = fwd.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
    const up = right.clone().cross(fwd).normalize();
    const aspect = this.width / this.height;
    let sx = 0;
    let sy = 0;
    if (aspect > 1.1) {
      sx = -0.2;
      sy = -0.07;
    } else if (aspect < 0.8) {
      sy = 0.2;
    }
    look[0] += right.x * sx * dist + up.x * sy * dist;
    look[1] += right.y * sx * dist + up.y * sy * dist;
    look[2] += right.z * sx * dist + up.z * sy * dist;
  }

  /* ---------------------------------------------------------------- */

  setProgress(t) {
    this.progress = THREE.MathUtils.clamp(t, 0, 1);
    const kfs = this.cameraKeyframes;

    let i = 0;
    while (i < kfs.length - 1 && kfs[i + 1].t < this.progress) i++;

    const a = kfs[i];
    const b = kfs[Math.min(i + 1, kfs.length - 1)];
    const localT = b.t === a.t ? 0 : (this.progress - a.t) / (b.t - a.t);
    const s = localT * localT * (3 - 2 * localT);

    this._tempPos.set(
      a.pos[0] + (b.pos[0] - a.pos[0]) * s,
      a.pos[1] + (b.pos[1] - a.pos[1]) * s,
      a.pos[2] + (b.pos[2] - a.pos[2]) * s
    );
    this._tempLook.set(
      a.look[0] + (b.look[0] - a.look[0]) * s,
      a.look[1] + (b.look[1] - a.look[1]) * s,
      a.look[2] + (b.look[2] - a.look[2]) * s
    );

    this.camera.position.lerp(this._tempPos, 0.09);
    this._currentLook.lerp(this._tempLook, 0.09);
  }

  update(dt) {
    this.elapsed += dt;
    const t = this.elapsed;

    // Pointer smoothing → parallax
    this.pointerSmooth.x += (this.pointerTarget.x - this.pointerSmooth.x) * Math.min(1, dt * 3);
    this.pointerSmooth.y += (this.pointerTarget.y - this.pointerSmooth.y) * Math.min(1, dt * 3);

    this.camera.position.x += this.pointerSmooth.x * this.parallaxStrength * 0.016;
    this.camera.position.y += this.pointerSmooth.y * this.parallaxStrength * 0.01;
    this.camera.lookAt(this._currentLook);

    // Galaxy idle motion
    this.galaxyGroup.rotation.y += dt * 0.012;
    this.galaxyCore.material.opacity = 0.85 + Math.sin(t * 0.8) * 0.1;

    // Code rain
    this.codeRain.material.uniforms.uTime.value = t;

    // Solar system orbits + spin
    this.planets.forEach((p) => {
      p.pivot.rotation.y += dt * p.speed;
      p.mesh.rotation.y += dt * p.spin;
    });
    this.sun.rotation.y += dt * 0.02;
    this.corona.scale.setScalar(34 + Math.sin(t * 0.9) * 1.6);

    // Earth + clouds + moon
    // clouds stay registered with their shadows on the surface
    this.moonPivot.rotation.y += dt * 0.02;

    // Arcs draw in during the final approach, then pulse outward
    const reveal = THREE.MathUtils.smoothstep(this.progress, 0.8, 0.97);
    for (const m of this.arcMats) {
      m.uniforms.uTime.value = t;
      m.uniforms.uReveal.value = reveal;
    }
    for (const e of this.arcEnds) e.material.opacity = reveal > 0.98 ? 1 : 0;

    // Shiraz beacon pulses — hairline + code-stream dashes
    this.markerRings.forEach((r, i) => {
      const f = ((t * 0.42 + r.offset) % 1 + 1) % 1;
      r.mesh.scale.setScalar(0.8 + f * 3.4);
      r.mesh.material.opacity = (1 - f) * 0.65;
    });
    this.pillarMat.opacity = 0.18 + Math.sin(t * 2.4) * 0.12;
    if (this.beaconDashes) {
      for (let i = 0; i < this.beaconDashes.length; i++) {
        const d = this.beaconDashes[i];
        const cyc = (((t * 0.4) % 1) + i * 0.062) % 1;
        d.mesh.material.opacity =
          Math.pow(Math.sin(Math.PI * cyc), 2.6) * d.base;
        d.mesh.lookAt(this.camera.position);
      }
    }

    // Bloom: lush in deep space, restrained near Earth so land stays crisp
    if (this.bloomPass) {
      const k = THREE.MathUtils.smoothstep(this.progress, 0.6, 0.8);
      this.bloomPass.strength = 0.8 - 0.55 * k;
      this.bloomPass.threshold = 0.3 + 0.55 * k;
    }

    // Starfield drift
    this.starfield.rotation.y += dt * 0.002;
  }

  render() {
    this.composer.render();
  }

  /** Screen position (px) of the Shiraz beacon, or null when behind the camera. */
  getHomeScreenPosition() {
    const v = this._homeScreen || (this._homeScreen = new THREE.Vector3());
    this.marker.getWorldPosition(v);
    // Only once the camera has actually arrived over Shiraz
    if (v.distanceTo(this.camera.position) > 24) return null;
    v.project(this.camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height,
    };
  }

  _setupPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.setSize(this.width, this.height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.8, 0.85, 0.3
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  _setupPointer() {
    window.addEventListener(
      "pointermove",
      (e) => {
        this.pointerTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
        this.pointerTarget.y = -((e.clientY / window.innerHeight) * 2 - 1);
      },
      { passive: true }
    );
  }

  _onResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    if (this.finalLook) this._aimFinalLook();
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxDpr));
    this.composer.setSize(this.width, this.height);
  }

  dispose() {
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        Array.isArray(obj.material)
          ? obj.material.forEach((m) => m.dispose())
          : obj.material.dispose();
      }
    });
    this.composer.dispose?.();
    this.renderer.dispose();
  }
}
