// Drawn from above on a plain canvas. Used when WebGL is not available. Same interface as Stage3D.
const C = { ink: '#12302a', paper: '#f9fbf6', g1: '#8db89d', g2: '#cfe0d3', cart: '#ffc21a', rule: '#c4125c', alu: '#b4c0b9' };
export class Stage2D {
  constructor(host, { pad = {} } = {}) {
    this.host = host; this.pad = pad; this.time = 6; this.run = null; this.flag = null; this.flat = true;
    this.cv = document.createElement('canvas'); this.cv.setAttribute('aria-hidden', 'true'); host.append(this.cv);
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(host);
  }
  setRun(run) { this.run = run; this.draw(); }
  setTime(t) { this.time = t; this.draw(); }
  setFlag(p) { this.flag = p; this.draw(); }
  setView() {}
  setPad(pad) { this.pad = pad; this.draw(); }
  draw() {
    const { left = 0, right = 0, bottom = 0 } = this.pad, top = this.pad.topAbove ?? this.pad.top ?? 0, W = this.host.clientWidth, H = this.host.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    if (!W || !H) return;
    this.cv.width = W * d; this.cv.height = H * d;
    const g = this.cv.getContext('2d'); g.scale(d, d); g.clearRect(0, 0, W, H);
    const s = Math.min((W - left - right) / 14.4, (H - top - bottom) / 12.8), ox = left + (W - left - right) / 2 + 3.4 * s, oy = top + (H - top - bottom) / 2 + 5 * s, K = 1.6;
    const X = (x) => ox + x * s, Y = (p) => oy - p * s, now = this.time;
    g.fillStyle = C.paper; g.fillRect(X(-10.4), Y(11), 12.6 * s, 12.3 * s);
    g.save(); g.beginPath(); g.rect(X(-10.4), Y(11), 12.6 * s, 12.3 * s); g.clip();
    for (let t = -8; t < 16; t += 0.5) { g.fillStyle = t % 1 ? C.g2 : C.g1; g.fillRect(X((t - now) * K), Y(11), 1, 12.3 * s); }
    for (let p = -1; p <= 11; p += 0.5) { g.fillStyle = p % 1 ? C.g2 : C.g1; g.fillRect(X(-10.4), Y(p), 12.6 * s, 1); }
    g.fillStyle = C.ink; g.font = `500 ${Math.max(11, 0.5 * s)}px "Anek Latin",sans-serif`; g.textAlign = 'center';
    for (let t = 0; t <= 6; t++) g.fillText(t === 6 ? '6 s' : t, X((t - now) * K), Y(-0.85));
    g.fillRect(X(-now * K), Y(0) - 1, 6 * K * s, 2);
    const r = this.run, lim = (p) => p;
    if (r) {
      const n = Math.min(r.n, Math.round(now / r.dt));
      const tr = (arr, c, dash, w) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(X((i * r.dt - now) * K), Y(lim(arr[i]))); g.stroke(); g.setLineDash([]); };
      if (r.hasGhost) tr(r.ghostAt, C.rule, [9, 7], 3.5); tr(r.truthAt, C.ink, [], 4);
    }
    g.restore();
    g.fillStyle = C.alu; g.fillRect(X(0.35), Y(11.3), 0.55 * s, 12.8 * s);
    g.fillStyle = C.ink; g.textAlign = 'left'; for (let p = 0; p <= 10; p++) g.fillText(p, X(1.5), Y(p) + 0.17 * s);
    if (r) {
      const n = Math.min(r.n, Math.round(now / r.dt));
      const car = (p, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.roundRect(X(0.3), Y(lim(p) + 0.55), 0.65 * s, 1.1 * s, 4); g.fill(); g.globalAlpha = 1; g.strokeStyle = c; g.beginPath(); g.moveTo(X(0), Y(lim(p))); g.lineTo(X(0.4), Y(lim(p))); g.stroke(); };
      g.lineWidth = 3; car(r.truthAt[n], C.cart, 1); if (r.hasGhost) car(r.ghostAt[n], C.rule, 0.55);
    }
    if (this.flag !== null && this.flag !== undefined) { g.fillStyle = C.ink; g.beginPath(); g.moveTo(X(1.05), Y(this.flag)); g.lineTo(X(1.45), Y(this.flag + 0.22)); g.lineTo(X(1.45), Y(this.flag - 0.22)); g.fill(); }
  }
  dispose() { this.ro.disconnect(); this.cv.remove(); }
}
