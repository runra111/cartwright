// Piecewise-linear graphs of a quantity against time. Everything else is built on these exact formulas.
export class Line {
  constructor(t, y) { this.t = t; this.y = y; }
  get T() { return this.t[this.t.length - 1]; }
  seg(time) {
    const n = this.t.length;
    for (let i = 0; i < n - 2; i++) if (time < this.t[i + 1]) return i;
    return n - 2;
  }
  // Segment that ends at or contains `time` when approached from the left.
  segBefore(time) {
    const n = this.t.length;
    for (let i = 0; i < n - 1; i++) if (time <= this.t[i + 1]) return i;
    return n - 2;
  }
  slopeOf(i) { return (this.y[i + 1] - this.y[i]) / (this.t[i + 1] - this.t[i]); }
  at(time) {
    const i = this.seg(time);
    return this.y[i] + this.slopeOf(i) * (time - this.t[i]);
  }
  slope(time) { return this.slopeOf(this.seg(time)); }
  // Signed area from 0 to `time`; with abs=true, the area with the minus sign ignored.
  area(time, abs = false) {
    let sum = 0;
    for (let i = 0; i < this.t.length - 1; i++) {
      const t0 = this.t[i];
      if (t0 >= time) break;
      const t1 = Math.min(this.t[i + 1], time);
      const y0 = this.y[i], y1 = y0 + this.slopeOf(i) * (t1 - t0);
      if (abs && y0 * y1 < 0) {
        const tz = (t1 - t0) * Math.abs(y0) / (Math.abs(y0) + Math.abs(y1));
        sum += Math.abs(y0) * tz / 2 + Math.abs(y1) * (t1 - t0 - tz) / 2;
      } else {
        const s = (y0 + y1) / 2 * (t1 - t0);
        sum += abs ? Math.abs(s) : s;
      }
    }
    return sum;
  }
  // First time the line passes through zero, or null.
  zero() {
    for (let i = 0; i < this.t.length - 1; i++) {
      const a = this.y[i], b = this.y[i + 1];
      if (a * b < 0) return this.t[i] + (this.t[i + 1] - this.t[i]) * a / (a - b);
    }
    return null;
  }
  points() { return this.t.map((t, i) => [t, this.y[i]]); }
  sample(f, n = 60) {
    const out = [];
    for (let i = 0; i <= n; i++) { const t = this.T * i / n; out.push([t, f(t)]); }
    return out;
  }
}
export const round = (v, d = 2) => { const k = 10 ** d; return Math.round(v * k) / k + 0; };
export const fmt = (v) => String(round(v, 2)).replace('-', '\u2212');
