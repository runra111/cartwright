// Owns the stage: loads the 3D one, falls back to the 2D one, and plays runs.
import { calm } from './dom.js';
import { Stage2D } from './stage2d.js';

const T = 6;
const no3d = () => new URLSearchParams(location.search).has('2d');
export class Player {
  constructor(host, opts = {}) {
    this.host = host; this.opts = opts; this.t = opts.t ?? T; this.view = opts.view ?? 1; this.run = null; this.flag = null; this.playing = false;
    this.ready = this.#open();
  }
  async #open() {
    try { await document.fonts.load('500 40px "Anek Latin"'); } catch { /* the fallback font is fine */ }
    if (this.dead) return;
    try {
      if (no3d()) throw new Error('2d requested');
      const { Stage3D } = await import('./stage3d.js');
      if (this.dead) return;
      this.stage = new Stage3D(this.host, this.opts);
      this.stage.onlost = () => { this.stage.dispose(); this.#use2d(); this.#sync(); };
    } catch { this.host.replaceChildren(); this.#use2d(); }
    this.#sync();
  }
  #use2d() { this.stage = new Stage2D(this.host, this.opts); this.host.dataset.flat = '1'; }
  #sync() { this.stage.setView(this.view, true); if (this.run) this.stage.setRun(this.run); this.stage.setTime(this.t); this.stage.setFlag(this.flag); }
  get flat() { return !!this.stage?.flat; }
  setRun(run) { this.run = run; this.stage?.setRun(run); this.stage?.setTime(this.t); }
  setTime(t) { this.t = t; this.stage?.setTime(t); this.ontime?.(t); }
  setView(v, instant = calm()) { this.view = v; this.stage?.setView(v, instant); }
  setFlag(p) { this.flag = p; this.stage?.setFlag(p); }
  setPad(p) { this.opts.pad = p; this.stage?.setPad(p); }
  pause() { this.playing = false; cancelAnimationFrame(this.raf); this.onstate?.(false); }
  // Rewinds the paper, then runs the six seconds in real time. With reduced motion it goes straight to the end.
  async play({ from = 0, rewind = true } = {}) {
    await this.ready; this.pause(); const token = this.token = {};
    if (calm()) { this.setTime(T); return true; }
    this.playing = true; this.onstate?.(true);
    if (rewind && this.t > from) {
      const a = this.t; let s = null;
      if (!await new Promise((ok) => { const f = (n) => { if (!this.playing || token !== this.token) return ok(false); s ??= n; const k = Math.min(1, (n - s) / 900), e = k * k * (3 - 2 * k); this.setTime(a + (from - a) * e); k < 1 ? this.raf = requestAnimationFrame(f) : ok(true); }; this.raf = requestAnimationFrame(f); })) return false;
    }
    let last = null; this.setTime(from);
    return new Promise((ok) => {
      const f = (n) => {
        if (!this.playing || token !== this.token) return ok(false);
        const dt = last === null ? 0 : Math.min(0.05, (n - last) / 1000); last = n;
        const t = Math.min(T, this.t + dt); this.setTime(t);
        if (t < T) this.raf = requestAnimationFrame(f); else { this.playing = false; this.onstate?.(false); ok(true); }
      };
      this.raf = requestAnimationFrame(f);
    });
  }
  dispose() { this.dead = true; this.pause(); this.token = null; this.stage?.dispose(); }
}
