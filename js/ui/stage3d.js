// The recorder: a cart on a level track, a pen on the cart, and paper fed underneath at constant speed.
// Because the paper moves evenly, the ink line IS the position-time graph. Seen from above it reads as one.
import * as THREE from '../../vendor/three/three.bundle.js';

export const K = 1.7;            // paper speed: scene units per second
const T = 6, TRACK_X = 0.62, RAIL_Y = 0.98, LIFT = 0.42;
const zOf = (p) => 5 - p;        // position in metres to scene z
const C = { ink: '#12302a', paper: '#f9fbf6', grid: '#8db89d', grid2: '#cfe0d3', cart: '#ffc21a', rule: '#c4125c' };

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Stage3D {
  constructor(host, { pad = { left: 0, bottom: 0 } } = {}) {
    this.host = host; this.pad = pad; this.time = T; this.view = 0; this.viewTarget = 0; this.run = null; this.flag = null;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping; r.localClippingEnabled = true;
    r.domElement.setAttribute('aria-hidden', 'true');
    host.append(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(24, 1, 1, 200);
    this.#light(); this.#bench(); this.#paper(); this.#track();
    this.cart = this.#cart(C.cart, false); this.ghost = this.#cart(C.rule, true);
    this.scene.add(this.cart, this.ghost);
    this.feed = new THREE.Group(); this.scene.add(this.feed); this.#timeLabels();
    this.trails = new THREE.Group(); this.feed.add(this.trails);
    this.road = new THREE.Group(); this.scene.add(this.road);
    this.#flag();
    this.dirty = true;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize();
    this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop);
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onlost?.(); });
  }

  #light() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight('#ffffff', '#a9c0b0', 0.95));
    const sun = new THREE.DirectionalLight('#fff8ec', 1.55);
    sun.position.set(-9, 15, 5); sun.target.position.set(-3, 0, 0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
    s.add(sun, sun.target);
    // A small softbox environment so the aluminium has something to reflect.
    const env = new THREE.Scene(); env.background = new THREE.Color('#cfdcd2');
    const box = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); env.add(m); };
    box('#ffffff', 5, 0, 9, 0, 9, 0.2, 5); box('#ffffff', 3, -9, 3, 3, 0.2, 5, 7); box('#3c5b50', 0.8, 9, 0, 0, 0.2, 9, 14); box('#58776a', 0.7, 0, -6, 0, 20, 0.2, 20);
    const pm = new THREE.PMREMGenerator(this.renderer);
    s.environment = pm.fromScene(env, 0.03).texture; s.environmentIntensity = 0.38; pm.dispose();
  }

  #bench() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: '#0d3a2c', opacity: 0.2 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; this.scene.add(m);
  }

  #paper() {
    this.gridTex = canvas(340, 200, (g, w, h) => {
      g.fillStyle = C.paper; g.fillRect(0, 0, w, h);
      g.fillStyle = C.grid2;
      for (let i = 1; i < 5; i++) { g.fillRect(i * w / 5 - 1, 0, 2.5, h); g.fillRect(0, i * h / 5 - 1, w, 2.5); }
      g.fillStyle = C.grid; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
    });
    this.gridTex.wrapS = this.gridTex.wrapT = THREE.RepeatWrapping;
    // Strip from the roll (right) to the free end (left), which curls up a little.
    const X0 = -12.1, X1 = 2.55, n = 60, w0 = -1.4, w1 = 11, pos = [], uv = [], ix = [];
    for (let i = 0; i <= n; i++) {
      const x = X0 + (X1 - X0) * i / n;
      const c = Math.max(0, X0 + 1.3 - x) / 1.3, y = 0.035 + 0.5 * c * c;
      const px = x + 0.12 * c * c;
      pos.push(px, y, zOf(w0), px, y, zOf(w1)); uv.push(x / K, w0, x / K, w1);
      if (i < n) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: this.gridTex, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.8 });
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; this.scene.add(m);
    // Roll
    const len = w1 - w0, mid = zOf((w0 + w1) / 2);
    const end = canvas(256, 256, (c, s) => { c.fillStyle = '#e9eee6'; c.fillRect(0, 0, s, s); c.strokeStyle = '#c3cfc4'; c.lineWidth = 1.5; for (let q = 30; q < 128; q += 5) { c.beginPath(); c.arc(128, 128, q, 0, 7); c.stroke(); } c.fillStyle = C.ink; c.beginPath(); c.arc(128, 128, 26, 0, 7); c.fill(); });
    const side = new THREE.MeshStandardMaterial({ color: '#f3f6ef', roughness: 0.95 }), cap = new THREE.MeshStandardMaterial({ map: end, roughness: 0.95 });
    this.roll = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, len, 64), [side, cap, cap]);
    this.roll.rotation.x = Math.PI / 2; this.roll.position.set(X1, 0.66, mid); this.roll.castShadow = true; this.roll.receiveShadow = true; this.scene.add(this.roll);
    const alu = this.alu = new THREE.MeshStandardMaterial({ color: '#aeb9b3', metalness: 0.7, roughness: 0.36, envMapIntensity: 2.2 });
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len + 1, 20), alu); axle.rotation.x = Math.PI / 2; axle.position.copy(this.roll.position); axle.castShadow = true; this.scene.add(axle);
    for (const e of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.95, 0.12), alu); b.position.set(X1, 0.47, mid + e * (len / 2 + 0.34)); b.castShadow = true; this.scene.add(b); }
  }

  #track() {
    const s = new THREE.Shape(), w = 0.27;
    // T-slot rail profile
    s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, 0.08); s.lineTo(w - 0.09, 0.1); s.lineTo(w - 0.09, 0.17); s.lineTo(w, 0.19); s.lineTo(w, 0.3); s.lineTo(-w, 0.3); s.lineTo(-w, 0.19); s.lineTo(-w + 0.09, 0.17); s.lineTo(-w + 0.09, 0.1); s.lineTo(-w, 0.08); s.closePath();
    const L = 13.2, rail = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }), this.alu);
    rail.position.set(TRACK_X, RAIL_Y - 0.3, zOf(11.6)); rail.castShadow = true; rail.receiveShadow = true; this.scene.add(rail);
    const scale = canvas(128, 2640, (g, cw, ch) => {
      const y = (p) => ch * (11.6 - p) / L;
      g.clearRect(0, 0, cw, ch); g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 62px "Anek Latin",sans-serif';
      for (let p = 0; p <= 100; p += 2) { const big = p % 10 === 0; g.fillRect(0, y(p / 10) - 1.5, big ? 34 : 16, 3); if (big) g.fillText(String(p / 10), 80, y(p / 10) + 4); }
    });
    this.scaleTex = scale;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.62, L), new THREE.MeshBasicMaterial({ map: scale, transparent: true }));
    top.rotation.x = -Math.PI / 2; top.position.set(TRACK_X + 0.72, 0.045, zOf(11.6) + L / 2); this.scene.add(top);
    const dark = this.dark = new THREE.MeshStandardMaterial({ color: '#17352e', roughness: 0.55, metalness: 0.1 });
    for (const p of [-0.62, 10.62]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.14), dark); b.position.set(TRACK_X, RAIL_Y + 0.2, zOf(p)); b.castShadow = true; this.scene.add(b); }
    for (const p of [-1.62 + 0.15, 11.6 - 0.15]) { const f = new THREE.Mesh(new THREE.BoxGeometry(1.5, RAIL_Y - 0.3, 0.22), dark); f.position.set(TRACK_X, (RAIL_Y - 0.3) / 2, zOf(p)); f.castShadow = true; this.scene.add(f); }
  }

  #cart(color, ghost) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const shape = new THREE.Shape(); // side view of the cart: z along the track, y up
    const a = 0.56, h = 0.34, c = 0.1;
    shape.moveTo(-a, 0); shape.lineTo(a, 0); shape.lineTo(a, h - c); shape.quadraticCurveTo(a, h, a - c, h); shape.lineTo(-a + c, h); shape.quadraticCurveTo(-a, h, -a, h - c); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 });
    geo.translate(0, 0, -0.31); geo.rotateY(Math.PI / 2);
    const paint = ghost
      ? new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.4, roughness: 0.6, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.6 });
    const m = new THREE.Mesh(geo, paint); m.position.y = 0.16; m.castShadow = !ghost; body.add(m);
    const line = new THREE.LineBasicMaterial({ color });
    if (ghost) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), line); e.position.y = 0.16; body.add(e); }
    const wm = ghost ? paint : new THREE.MeshStandardMaterial({ color: '#1b2b27', roughness: 0.6 });
    for (const x of [-0.3, 0.3]) for (const z of [-0.34, 0.34]) {
      const wg = new THREE.CylinderGeometry(0.16, 0.16, 0.1, 28), w = new THREE.Mesh(wg, wm); w.rotation.z = Math.PI / 2; w.position.set(x, 0.14, z); w.castShadow = !ghost; body.add(w);
    }
    if (!ghost) { const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 32), this.alu); weight.position.set(0.06, 0.6, 0); weight.castShadow = true; body.add(weight); }
    // Pen arm reaching over the edge of the rail down to the paper
    const am = ghost ? new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.75 }) : this.dark;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(TRACK_X, 0.06, 0.1), am); arm.position.set(-TRACK_X / 2, 0.36, 0); arm.castShadow = !ghost;
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, RAIL_Y + 0.2, 16), am); pen.position.set(-TRACK_X, -(RAIL_Y) / 2 + 0.36, 0); pen.castShadow = !ghost;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.012, 0.16, 16), am); tip.position.set(-TRACK_X, -RAIL_Y + 0.12, 0);
    g.add(arm, pen, tip); g.position.set(TRACK_X, RAIL_Y, 0);
    g.userData = { arm, pen, tip, paint };
    return g;
  }

  #timeLabels() {
    const clip = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1.75), new THREE.Plane(new THREE.Vector3(1, 0, 0), 10.75)];
    this.clip = clip;
    for (let t = 0; t <= T; t++) {
      const tex = canvas(160, 80, (g) => { g.fillStyle = C.ink; g.font = '500 54px "Anek Latin",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t === T ? `${t} s` : String(t), 80, 44); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), new THREE.MeshBasicMaterial({ map: tex, transparent: true, clippingPlanes: clip }));
      m.rotation.x = -Math.PI / 2; m.position.set(t * K, 0.05, zOf(-0.62)); this.feed.add(m);
    }
    const axis = new THREE.Mesh(new THREE.PlaneGeometry(T * K, 0.045), new THREE.MeshBasicMaterial({ color: C.ink, clippingPlanes: clip }));
    axis.rotation.x = -Math.PI / 2; axis.position.set(T * K / 2, 0.048, zOf(0)); this.feed.add(axis);
    const up = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 10), new THREE.MeshBasicMaterial({ color: C.ink, clippingPlanes: clip }));
    up.rotation.x = -Math.PI / 2; up.position.set(0, 0.048, zOf(5)); this.feed.add(up);
  }

  #flag() {
    const g = this.flagObj = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 12), this.dark); pole.position.y = 0.75;
    const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.7, 0.2); tri.lineTo(0, 0.42); tri.closePath();
    const cloth = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: false }), this.dark); cloth.position.y = 1.1; cloth.rotation.x = -0.9;
    pole.castShadow = cloth.castShadow = true; g.add(pole, cloth); g.position.set(TRACK_X + 1.05, 0.05, 0); g.visible = false; this.scene.add(g);
  }

  // Flat ribbon with even width along a list of points in (x, z).
  #ribbon(pts, width, y, mat, dash = 0) {
    let run = 0;
    const n = pts.length, pos = new Float32Array(n * 6), ix = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      pos.set([pts[i][0] - dz * width / 2, y, pts[i][1] + dx * width / 2, pts[i][0] + dz * width / 2, y, pts[i][1] - dx * width / 2], i * 6);
      if (i < n - 1) { const k = i * 2; run += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (!dash || run % dash < dash * 0.6) ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); else ix.push(k, k, k, k, k, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
  }

  setRun(run) {
    this.run = run;
    for (const g of [this.trails, this.road]) { g.traverse((o) => o.geometry?.dispose()); g.clear(); }
    this.pos = { truth: run.truthAt, ghost: run.ghostAt };
    const flat = (arr) => arr.map((p, i) => [i * run.dt * K, zOf(p)]);
    const ink = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, clippingPlanes: this.clip });
    this.ink = [this.#ribbon(flat(this.pos.truth), 0.11, 0.062, ink(C.ink))];
    this.dots = [];
    const dot = (arr, c, y, r) => { for (let s = 0; s <= T * 2; s++) { const i = Math.round(s / 2 / run.dt), m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), ink(c)); m.rotation.x = -Math.PI / 2; m.position.set(i * run.dt * K, y, zOf(arr[i])); m.userData.i = i; this.dots.push(m); } };
    if (run.hasGhost) { this.ink.push(this.#ribbon(flat(this.pos.ghost), 0.1, 0.057, ink(C.rule), 0.55)); }
    dot(this.pos.truth, C.ink, 0.066, 0.12);
    this.trails.add(...this.ink, ...this.dots);
    this.ghost.visible = run.hasGhost;
    if (run.lift.some((l) => l > 0)) { // the road a "graph is a picture" reader imagines
      const n = run.n, pos = [], ix = [];
      for (let i = 0; i <= n; i++) { const z = zOf(this.pos.ghost[i]), y = RAIL_Y + run.lift[i] * LIFT; pos.push(TRACK_X - 0.27, y, z, TRACK_X + 0.27, y, z); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals();
      this.road.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: C.rule, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })));
    }
    this.setTime(this.time);
  }

  setTime(t) {
    this.time = t; const r = this.run; if (!r) return;
    const f = Math.min(r.n, t / r.dt), i = Math.floor(f), j = Math.min(r.n, i + 1), u = f - i;
    const mix = (a) => a[i] + (a[j] - a[i]) * u;
    const p = mix(this.pos.truth), q = mix(this.pos.ghost), up = mix(r.lift) * LIFT;
    this.cart.position.z = zOf(p); this.ghost.position.z = zOf(q); this.ghost.position.y = RAIL_Y + up;
    this.ghost.rotation.x = up || r.lift[j] ? Math.atan2((r.lift[j] - r.lift[i]) * LIFT, Math.max(1e-6, this.pos.ghost[j] - this.pos.ghost[i])) : 0;
    this.ghost.userData.paint.opacity = 0.42 * Math.min(1, Math.abs(p - q) / 0.9 + up); // only an outline while the carts agree
    const { pen, tip } = this.ghost.userData; pen.visible = tip.visible = !r.lift.some((l) => l > 0);
    this.ghost.userData.arm.visible = pen.visible;
    this.feed.position.x = -t * K;
    this.gridTex.offset.x = t % 1; this.roll.rotation.y = t * K / 0.62;
    for (const m of this.ink) m.geometry.setDrawRange(0, i * 6);
    for (const d of this.dots) d.visible = d.userData.i <= f + 0.01;
    this.dirty = true;
  }

  setFlag(p) { this.flagObj.visible = p !== null && p !== undefined; if (this.flagObj.visible) this.flagObj.position.z = zOf(p); this.dirty = true; }
  // 0 = beside the bench, 1 = straight above, where the paper reads as a graph
  setView(v, instant = false) { this.viewTarget = v; if (instant) { this.view = v; } this.dirty = true; }
  setPad(pad) { this.pad = pad; this.resize(); }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.w = w; this.h = h; this.dirty = true;
  }
  #place() {
    const { left = 0, bottom = 0, right = 0 } = this.pad, w = this.w, h = this.h;
    const top = (this.pad.top ?? 0) + ((this.pad.topAbove ?? this.pad.top ?? 0) - (this.pad.top ?? 0)) * this.view;
    const iw = w - left - right, ih = h - top - bottom, cam = this.camera;
    const e = this.view < 0.5 ? 4 * this.view ** 3 : 1 - (-2 * this.view + 2) ** 3 / 2;
    const L = (a, b) => a + (b - a) * e, tan = Math.tan(cam.fov * Math.PI / 360);
    const need = (W, H) => Math.max(H / (2 * tan) * (h / ih), W / (2 * tan) / (w / h) * (w / iw));
    const narrow = iw / ih < 0.9;
    const dSide = need(narrow ? 13.5 : 18.6, narrow ? 12.5 : 10.4), dTop = need(15, 13.6);
    const d = L(dSide, dTop), pitch = L(0.56, Math.PI / 2 - 0.0005), turn = Math.min(1, this.view / 0.74);
    // The camera is square to the paper from 0.74 on, so a flat line looks flat even while the view is tilted.
    const yaw = (narrow ? -0.62 : -0.78) * (1 - turn * turn * (3 - 2 * turn));
    const tx = L(narrow ? -2.4 : -3.6, -4.3), tz = L(0.2, 0.1), ty = L(0.4, 0);
    cam.position.set(tx + d * Math.cos(pitch) * Math.sin(yaw), ty + d * Math.sin(pitch), tz + d * Math.cos(pitch) * Math.cos(yaw));
    cam.up.set(0, 1, 0); cam.lookAt(tx, ty, tz);
    cam.aspect = w / h; cam.setViewOffset(w, h, (right - left) / 2, (bottom - top) / 2, w, h); cam.updateProjectionMatrix();
  }
  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    if (this.view !== this.viewTarget) {
      const s = Math.sign(this.viewTarget - this.view); this.view += s * dt / 1.5;
      if ((this.viewTarget - this.view) * s <= 0) this.view = this.viewTarget;
      this.dirty = true;
    }
    if (!this.dirty || !this.w) return;
    this.dirty = false; this.#place(); this.renderer.render(this.scene, this.camera);
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.renderer.dispose(); this.renderer.forceContextLoss?.(); this.renderer.domElement.remove(); }
}
