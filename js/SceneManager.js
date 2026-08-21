/**
 * SceneManager.js
 * Fixed full-screen WebGL canvas + cinematic camera path
 * driven by normalized scroll progress (0 → 1).
 * Features: robotics assembly (explode), floating phones, code panels.
 */

import * as THREE from "three";

export class SceneManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.progress = 0;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05070a, 0.022);

    this.camera = new THREE.PerspectiveCamera(50, this.width / this.height, 0.1, 200);
    this.camera.position.set(0, 2.5, 12);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x05070a, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.clock = new THREE.Clock();
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.phones = [];
    this.codePanels = [];
    this.orbitRings = [];

    this._setupLights();
    this._buildEnvironment();
    this._buildRoboticsAssembly();
    this._buildMobileDevices();
    this._buildCodePanels();

    // Camera keyframes (progress → position + lookAt)
    this.cameraKeyframes = [
      { t: 0.0,  pos: [0, 2.8, 14],   look: [0, 1.2, 0] },      // Hero
      { t: 0.22, pos: [4.2, 2.4, 6.5], look: [0, 1.1, -1] },    // Robotics close-up
      { t: 0.38, pos: [-3.5, 2.0, 5.5], look: [0, 1.3, -0.5] }, // Mobile devices
      { t: 0.55, pos: [2.0, 3.8, 7],   look: [0, 0.8, -2] },    // Projects / code
      { t: 0.75, pos: [-1.5, 2.2, 9],  look: [0, 1.5, 0] },     // Skills
      { t: 1.0,  pos: [0, 4.5, 18],   look: [0, 1.0, 0] },      // Contact pull-back
    ];

    this._tempPos = new THREE.Vector3();
    this._tempLook = new THREE.Vector3();
    this._currentLook = new THREE.Vector3(0, 1.2, 0);

    window.addEventListener("resize", () => this._onResize());
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(0x3a4a6a, 0.4);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0x8ab4ff, 1.4);
    key.position.set(6, 12, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x3d8bfd, 0.6);
    rim.position.set(-8, 4, -6);
    this.scene.add(rim);

    const fill = new THREE.PointLight(0x5a7ab0, 0.45, 45);
    fill.position.set(0, 3, 4);
    this.scene.add(fill);

    this.accentLight = new THREE.PointLight(0x3d8bfd, 1.0, 28);
    this.accentLight.position.set(0, 2, 0);
    this.scene.add(this.accentLight);

    // Soft robotics glow
    this.robotGlow = new THREE.PointLight(0x40c080, 0.7, 12);
    this.robotGlow.position.set(0, 1.5, -1.5);
    this.scene.add(this.robotGlow);
  }

  _buildEnvironment() {
    const groundGeo = new THREE.PlaneGeometry(90, 90);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x080c12,
      roughness: 0.94,
      metalness: 0.04,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.group.add(ground);

    const grid = new THREE.GridHelper(70, 70, 0x1a2230, 0x101820);
    grid.position.y = 0.01;
    grid.material.opacity = 0.3;
    grid.material.transparent = true;
    this.group.add(grid);

    // Particles
    const particleCount = 520;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 55;
      positions[i * 3 + 1] = Math.random() * 22 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 55;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x6a9ad4,
      size: 0.055,
      transparent: true,
      opacity: 0.5,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.particles = new THREE.Points(pGeo, pMat);
    this.group.add(this.particles);

    // Horizon rings
    for (let i = 0; i < 4; i++) {
      const ringGeo = new THREE.RingGeometry(9 + i * 5.5, 9.12 + i * 5.5, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x1e2a3c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22 - i * 0.04,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04 + i * 0.015;
      this.group.add(ring);
      this.orbitRings.push(ring);
    }
  }

  /**
   * Stylized robotics / hardware assembly (explodable)
   */
  _buildRoboticsAssembly() {
    this.roboticsGroup = new THREE.Group();
    this.roboticsGroup.position.set(0, 1.15, -1.8);
    this.group.add(this.roboticsGroup);
    this.parts = [];

    const matBoard = new THREE.MeshStandardMaterial({
      color: 0x163528, roughness: 0.5, metalness: 0.3,
    });
    const matChip = new THREE.MeshStandardMaterial({
      color: 0x222230, roughness: 0.35, metalness: 0.65,
    });
    const matSensor = new THREE.MeshStandardMaterial({
      color: 0x3d8bfd, roughness: 0.3, metalness: 0.55,
      emissive: 0x1a3a6a, emissiveIntensity: 0.45,
    });
    const matMetal = new THREE.MeshStandardMaterial({
      color: 0x8a9aaa, roughness: 0.25, metalness: 0.9,
    });
    const matWire = new THREE.MeshStandardMaterial({
      color: 0xc04040, roughness: 0.55, metalness: 0.25,
    });
    const matGold = new THREE.MeshStandardMaterial({
      color: 0xc9a24a, roughness: 0.3, metalness: 0.8,
    });

    // Main PCB
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 1.7), matBoard);
    board.castShadow = true;
    board.receiveShadow = true;
    this.roboticsGroup.add(board);
    this.parts.push({ mesh: board, origin: board.position.clone(), explodeDir: new THREE.Vector3(0, -0.7, 0), explodeDist: 2.0 });

    // Secondary board layer
    const board2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 1.1), matBoard);
    board2.position.set(0, 0.08, 0);
    board2.castShadow = true;
    this.roboticsGroup.add(board2);
    this.parts.push({ mesh: board2, origin: board2.position.clone(), explodeDir: new THREE.Vector3(0, 0.3, 0), explodeDist: 0.9 });

    // MCU
    const mcu = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.2, 0.75), matChip);
    mcu.position.set(0, 0.2, 0);
    mcu.castShadow = true;
    this.roboticsGroup.add(mcu);
    this.parts.push({ mesh: mcu, origin: mcu.position.clone(), explodeDir: new THREE.Vector3(0, 1, 0), explodeDist: 1.6 });

    // MCU pins
    for (let i = 0; i < 6; i++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.12), matGold);
      pin.position.set(-0.28 + i * 0.11, 0.12, 0.42);
      this.roboticsGroup.add(pin);
      this.parts.push({ mesh: pin, origin: pin.position.clone(), explodeDir: new THREE.Vector3(0, 0.3, 1).normalize(), explodeDist: 1.0 + i * 0.08 });
    }

    // Sensors
    const sensorPositions = [
      [0.95, 0.14, 0.5], [-0.95, 0.14, 0.5],
      [0.95, 0.14, -0.5], [-0.95, 0.14, -0.5],
      [0, 0.14, 0.7], [0, 0.14, -0.7],
    ];
    sensorPositions.forEach((pos, i) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.26), matSensor);
      s.position.set(...pos);
      s.castShadow = true;
      this.roboticsGroup.add(s);
      const dir = new THREE.Vector3(pos[0], 0.5, pos[2]).normalize();
      this.parts.push({ mesh: s, origin: s.position.clone(), explodeDir: dir, explodeDist: 1.7 + i * 0.12 });
    });

    // Edge connectors
    for (let i = 0; i < 10; i++) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.38, 6), matMetal);
      pin.position.set(-1.15 + i * 0.25, 0.24, 0.78);
      pin.castShadow = true;
      this.roboticsGroup.add(pin);
      this.parts.push({ mesh: pin, origin: pin.position.clone(), explodeDir: new THREE.Vector3(0, 0.4, 1).normalize(), explodeDist: 1.2 + (i % 4) * 0.15 });
    }

    // Antenna
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.55, 8), matMetal);
    mast.position.set(-1.0, 0.85, -0.55);
    mast.castShadow = true;
    this.roboticsGroup.add(mast);
    this.parts.push({ mesh: mast, origin: mast.position.clone(), explodeDir: new THREE.Vector3(-0.7, 1, -0.3).normalize(), explodeDist: 2.2 });

    // Antenna tip glow
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x3d8bfd, emissive: 0x3d8bfd, emissiveIntensity: 1.2, roughness: 0.2 })
    );
    tip.position.set(-1.0, 1.65, -0.55);
    this.roboticsGroup.add(tip);
    this.parts.push({ mesh: tip, origin: tip.position.clone(), explodeDir: new THREE.Vector3(-0.7, 1.2, -0.3).normalize(), explodeDist: 2.4 });

    // OLED / display
    const display = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.65, 0.07),
      new THREE.MeshStandardMaterial({
        color: 0x061018, roughness: 0.15, metalness: 0.5,
        emissive: 0x0a2848, emissiveIntensity: 0.55,
      })
    );
    display.position.set(0.7, 0.95, -0.25);
    display.rotation.y = -0.35;
    display.castShadow = true;
    this.roboticsGroup.add(display);
    this.parts.push({ mesh: display, origin: display.position.clone(), explodeDir: new THREE.Vector3(0.9, 0.7, -0.4).normalize(), explodeDist: 2.0 });

    // Wires
    const curves = [
      new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.8, 0.15, 0.35), new THREE.Vector3(0, 0.9, 0.7), new THREE.Vector3(0.8, 0.15, 0.35)),
      new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.6, 0.15, -0.3), new THREE.Vector3(-0.2, 0.7, -0.6), new THREE.Vector3(0.5, 0.2, -0.4)),
    ];
    curves.forEach((curve, i) => {
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.022, 6, false), matWire);
      this.roboticsGroup.add(tube);
      this.parts.push({ mesh: tube, origin: tube.position.clone(), explodeDir: new THREE.Vector3(0, 1, 0.4).normalize(), explodeDist: 1.4 + i * 0.2 });
    });

    // Soft floor glow under assembly
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 32),
      new THREE.MeshBasicMaterial({ color: 0x3d8bfd, transparent: true, opacity: 0.07, side: THREE.DoubleSide })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.03;
    this.roboticsGroup.add(glow);
  }

  /**
   * Single floating smartphone (left of robotics) — Mobile Engineering
   */
  _buildMobileDevices() {
    this.mobileGroup = new THREE.Group();
    this.mobileGroup.position.set(-3.8, 1.5, 0.8);
    this.group.add(this.mobileGroup);

    const phoneMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e28, roughness: 0.25, metalness: 0.7,
    });
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x0a1525, roughness: 0.15, metalness: 0.3,
      emissive: 0x1a3a6a, emissiveIntensity: 0.55,
    });
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x0d1018, roughness: 0.4, metalness: 0.5,
    });

    const phone = new THREE.Group();
    phone.rotation.set(0.08, 0.32, 0.04);
    phone.scale.setScalar(1.15);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.45, 0.08), phoneMat);
    body.castShadow = true;
    phone.add(body);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.28, 0.02), screenMat);
    screen.position.z = 0.05;
    phone.add(screen);

    // UI bars on screen (app chrome)
    const uiMat = new THREE.MeshBasicMaterial({ color: 0x3d8bfd, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.4 - i * 0.04, 0.04, 0.01), uiMat);
      bar.position.set(-0.05, 0.35 - i * 0.18, 0.065);
      phone.add(bar);
    }

    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.025), bezelMat);
    notch.position.set(0, 0.58, 0.055);
    phone.add(notch);

    const indicator = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.025, 0.01),
      new THREE.MeshBasicMaterial({ color: 0x4a5a70 })
    );
    indicator.position.set(0, -0.62, 0.055);
    phone.add(indicator);

    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.04), phoneMat);
    btn.position.set(0.37, 0.2, 0);
    phone.add(btn);

    this.mobileGroup.add(phone);
    this.phones.push({ mesh: phone, baseY: 0, phase: 0 });
  }

  /**
   * Single realistic live code editor panel (right of robotics)
   */
  _buildCodePanels() {
    this.codeGroup = new THREE.Group();
    this.codeGroup.position.set(3.9, 1.9, 0.2);
    this.group.add(this.codeGroup);

    const panel = new THREE.Group();
    panel.rotation.set(0.06, -0.38, 0.02);

    const W = 2.1;
    const H = 1.45;

    // Editor chrome
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x0d1117,
      roughness: 0.35,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
      emissive: 0x0a1520,
      emissiveIntensity: 0.2,
    });
    const plane = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.05), panelMat);
    plane.castShadow = true;
    panel.add(plane);

    // Title bar
    const titleBar = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.14, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x161b22 })
    );
    titleBar.position.set(0, H / 2 - 0.07, 0.03);
    panel.add(titleBar);

    // Traffic lights
    const colors = [0xff5f56, 0xffbd2e, 0x27c93f];
    colors.forEach((c, i) => {
      const dot = new THREE.Mesh(
        new THREE.CircleGeometry(0.028, 12),
        new THREE.MeshBasicMaterial({ color: c })
      );
      dot.position.set(-W / 2 + 0.12 + i * 0.09, H / 2 - 0.07, 0.04);
      panel.add(dot);
    });

    // Realistic code lines (varied indent + syntax colors)
    const syntax = [
      { color: 0xc678dd, w: 0.55 }, // keyword
      { color: 0x61afef, w: 0.9 },  // function
      { color: 0x98c379, w: 0.7 },  // string
      { color: 0xe5c07b, w: 0.45 }, // type
      { color: 0xabb2bf, w: 1.1 },  // plain
      { color: 0x56b6c2, w: 0.65 }, // number / special
      { color: 0xc678dd, w: 0.5 },
      { color: 0x61afef, w: 0.85 },
      { color: 0x98c379, w: 0.6 },
      { color: 0xabb2bf, w: 0.95 },
      { color: 0xe5c07b, w: 0.4 },
      { color: 0x56b6c2, w: 0.75 },
    ];

    const indents = [0, 0.12, 0.12, 0.24, 0.12, 0, 0.12, 0.24, 0.24, 0.12, 0, 0.12];

    syntax.forEach((s, i) => {
      const mat = new THREE.MeshBasicMaterial({
        color: s.color,
        transparent: true,
        opacity: 0.75,
      });
      const line = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.038, 0.01), mat);
      const x = -W / 2 + 0.18 + indents[i] + s.w / 2;
      const y = H / 2 - 0.28 - i * 0.09;
      line.position.set(x, y, 0.035);
      panel.add(line);

      // Gutter line numbers (dim)
      const num = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.03, 0.008),
        new THREE.MeshBasicMaterial({ color: 0x4b5263, transparent: true, opacity: 0.5 })
      );
      num.position.set(-W / 2 + 0.1, y, 0.035);
      panel.add(num);
    });

    // Cursor blink block
    this.codeCursor = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.05, 0.012),
      new THREE.MeshBasicMaterial({ color: 0x3d8bfd })
    );
    this.codeCursor.position.set(-W / 2 + 0.55, H / 2 - 0.28 - 4 * 0.09, 0.04);
    panel.add(this.codeCursor);

    this.codeGroup.add(panel);
    this.codePanels.push({ mesh: panel, baseY: 0, phase: 0 });
  }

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

    this.camera.position.lerp(this._tempPos, 0.1);
    this._currentLook.lerp(this._tempLook, 0.1);
    this.camera.lookAt(this._currentLook);
  }

  update(dt) {
    const t = this.clock.getElapsedTime();

    // Particles
    if (this.particles) {
      this.particles.rotation.y = t * 0.01;
      const pos = this.particles.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i + 1] += Math.sin(t * 0.35 + i) * 0.0007;
      }
      this.particles.geometry.attributes.position.needsUpdate = true;
    }

    // Accent lights
    if (this.accentLight) {
      this.accentLight.position.x = Math.sin(t * 0.32) * 4.5;
      this.accentLight.position.z = Math.cos(t * 0.32) * 3.5 - 1;
      this.accentLight.position.y = 2.2 + Math.sin(t * 0.45) * 0.7;
    }
    if (this.robotGlow) {
      this.robotGlow.intensity = 0.55 + Math.sin(t * 1.8) * 0.25;
    }

    // Robotics idle rotation + subtle float
    if (this.roboticsGroup) {
      this.roboticsGroup.rotation.y = Math.sin(t * 0.12) * 0.12 + t * 0.03;
      this.roboticsGroup.position.y = 1.15 + Math.sin(t * 0.4) * 0.06;
    }

    // Phones float & gentle tilt
    this.phones.forEach((p) => {
      p.mesh.position.y = p.baseY + Math.sin(t * 0.55 + p.phase) * 0.12;
      p.mesh.rotation.y += Math.sin(t * 0.2 + p.phase) * 0.0015;
      p.mesh.rotation.x = Math.sin(t * 0.35 + p.phase) * 0.04;
    });

    // Code panels float
    this.codePanels.forEach((p) => {
      p.mesh.position.y = p.baseY + Math.sin(t * 0.45 + p.phase) * 0.1;
      p.mesh.rotation.y += 0.0006;
    });

    // Live cursor blink in code editor
    if (this.codeCursor) {
      this.codeCursor.visible = Math.floor(t * 2) % 2 === 0;
    }

    // Mobile group slow presence
    if (this.mobileGroup) {
      this.mobileGroup.rotation.y = Math.sin(t * 0.08) * 0.12;
    }
    if (this.codeGroup) {
      this.codeGroup.rotation.y = Math.sin(t * 0.07 + 1) * 0.1;
    }

    // Horizon rings slow spin
    this.orbitRings.forEach((r, i) => {
      r.rotation.z = t * 0.02 * (i % 2 === 0 ? 1 : -1);
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }

  dispose() {
    this.renderer.dispose();
  }
}
