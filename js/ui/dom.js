// Tiny helpers. `html` escapes every interpolated value unless it is wrapped in raw().
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s));
const show = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(show).join('') : v === null || v === undefined || v === false ? '' : esc(v));
export const html = (parts, ...vals) => new Raw(parts.reduce((out, p, i) => out + p + (i < vals.length ? show(vals[i]) : ''), ''));
export const put = (el, content) => { el.innerHTML = show(content); return el; };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const say = (text) => { const el = document.getElementById('live'); el.textContent = ''; setTimeout(() => { el.textContent = text; }, 30); };
// Never claims certainty: 99.6% is shown as "over 99%".
export const pct = (p) => (p > 0.995 && p < 1 ? 'over 99%' : `${Math.round(p * 100)}%`);
