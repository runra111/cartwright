// SVG graph paper: the question graph, small option graphs, and the draggable graph in the lab.
import { html, raw } from './dom.js';
import { AXIS } from '../core/items.js';
import { fmt } from '../core/motion.js';

const path = (pts, X, Y) => pts.map(([t, y], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(y).toFixed(1)}`).join('');

export function describeGraph(item) {
  const q = AXIS[item.given];
  return item.graphs.map((g) => `${q.name} against time${g.label ? ` for cart ${g.label}` : ''}: ` + g.line.points().map(([t, y]) => `${fmt(y)} ${q.unit} at ${fmt(t)} s`).join(', ')).join('. ') +
    (item.marks.some((m) => m.label) ? `. Marked moments: ${item.marks.map((m) => `${m.label} at ${fmt(m.t)} s`).join(', ')}` : '');
}

export function yRange(item) {
  const ys = item.graphs.flatMap((g) => g.line.y);
  return [Math.min(0, Math.floor(Math.min(...ys))), Math.max(4, Math.ceil(Math.max(...ys)) + 1)];
}

// Main graph. `edit` adds handles: { onmove(i, value), lo, hi }
export function graph({ given, graphs, marks = [], lo, hi, w = 760, h = 560, label = '', edit = false, area = false }) {
  const m = { l: 58, r: 40, t: 62, b: 58 }, iw = w - m.l - m.r, ih = h - m.t - m.b;
  const X = (t) => m.l + (t / 6) * iw, Y = (y) => m.t + ih - ((y - lo) / (hi - lo)) * ih;
  const q = AXIS[given]; let g = '';
  for (let t = 0; t <= 6; t += 0.5) g += `<path class="${t % 1 ? 'g2' : 'g1'}" d="M${X(t)} ${m.t}V${m.t + ih}"/>`;
  for (let y = lo; y <= hi; y += 0.5) g += `<path class="${y % 1 ? 'g2' : 'g1'}" d="M${m.l} ${Y(y)}H${m.l + iw}"/>`;
  g += `<path class="ax" d="M${m.l} ${m.t - 8}V${m.t + ih}M${m.l} ${Y(0)}H${m.l + iw + 8}"/>`;
  const step = hi - lo > 11 ? 2 : 1;
  for (let y = lo; y <= hi; y++) if (y % step === 0) g += `<text class="tick" x="${m.l - 12}" y="${Y(y) + 6}" text-anchor="end">${fmt(y)}</text>`;
  for (let t = 0; t <= 6; t++) g += `<text class="tick" x="${X(t)}" y="${m.t + ih + 26}" text-anchor="middle">${t}</text>`;
  g += `<text class="axis" x="${m.l - 40}" y="28">${q.name} <tspan class="var">${q.sym}</tspan>, ${q.unit}</text><text class="axis" x="${m.l + iw}" y="${h - 8}" text-anchor="end">Time <tspan class="var">t</tspan>, s</text>`;
  if (area) { const p = graphs[0].line.points(); g += `<path class="area" d="${path([[0, 0], ...p, [6, 0]], X, Y)}Z"/>`; }
  for (const mk of marks) {
    g += `<path class="mark" d="M${X(mk.t)} ${m.t}V${m.t + ih}"/>`;
    if (mk.label) g += `<g><rect class="flag" x="${X(mk.t) - 14}" y="${m.t - 26}" width="28" height="26"/><text class="flagt" x="${X(mk.t)}" y="${m.t - 6}" text-anchor="middle">${mk.label}</text></g>`;
  }
  graphs.forEach((gr, i) => {
    g += `<path class="line l${i}" d="${path(gr.line.points(), X, Y)}"/>`;
    if (gr.label) { const y = gr.line.at(5.999); g += `<text class="cartl l${i}" x="${X(6) + 10}" y="${Y(y) + 7}">${gr.label}</text>`; }
  });
  if (edit) {
    graphs[0].line.points().forEach(([t, y], i) => {
      g += `<g class="knob" tabindex="0" role="slider" data-i="${i}" aria-label="${q.name} at ${fmt(t)} seconds" aria-valuemin="${lo}" aria-valuemax="${hi}" aria-valuenow="${y}" aria-valuetext="${fmt(y)} ${q.unit}" aria-orientation="vertical"><circle class="hit" cx="${X(t)}" cy="${Y(y)}" r="30"/><circle class="dot" cx="${X(t)}" cy="${Y(y)}" r="11"/></g>`;
    });
  }
  return html`<svg class="graph" viewBox="0 0 ${w} ${h}" role="${edit ? 'group' : 'img'}" aria-label="${label}" data-lo="${lo}" data-hi="${hi}" data-t="${m.t}" data-ih="${ih}">${raw(g)}</svg>`;
}

// Small graph used as an answer option.
export function mini(o, w = 300, h = 190) {
  const m = { l: o.ticks ? 30 : 16, r: 12, t: 30, b: o.ticks ? 26 : 14 }, iw = w - m.l - m.r, ih = h - m.t - m.b;
  const X = (t) => m.l + (t / 6) * iw, Y = (y) => m.t + ih - ((y - o.lo) / (o.hi - o.lo)) * ih;
  let g = '';
  for (let t = 0; t <= 6; t++) g += `<path class="g1" d="M${X(t)} ${m.t}V${m.t + ih}"/>`;
  if (o.ticks) for (let y = o.lo; y <= o.hi; y++) g += `<path class="g1" d="M${m.l} ${Y(y)}H${m.l + iw}"/>` + (y % 2 === 0 ? `<text class="tick s" x="${m.l - 7}" y="${Y(y) + 5}" text-anchor="end">${fmt(y)}</text>` : '');
  else for (const y of [-1, -0.5, 0, 0.5, 1]) g += `<path class="g1" d="M${m.l} ${Y(y)}H${m.l + iw}"/>`;
  if (o.ticks) for (const t of [0, 2, 4, 6]) g += `<text class="tick s" x="${X(t)}" y="${h - 6}" text-anchor="middle">${t}</text>`;
  g += `<path class="ax" d="M${m.l} ${m.t - 4}V${m.t + ih}M${m.l} ${Y(0)}H${m.l + iw}"/><text class="axis s" x="${m.l - 2}" y="18">${AXIS[o.q].name} <tspan class="var">${AXIS[o.q].sym}</tspan>${o.ticks ? ', m/s' : ''}</text>`;
  if (!o.ticks) g += `<text class="tick s" x="${m.l - 5}" y="${Y(0) + 5}" text-anchor="end">0</text>`;
  const joined = o.paths.length > 1 ? o.paths.slice(1).map((p, i) => `M${X(p[0][0])} ${Y(o.paths[i][1][1])}V${Y(p[0][1])}`).join('') : '';
  if (joined) g += `<path class="jump" d="${joined}"/>`;
  g += `<path class="line" d="${o.paths.map((p) => path(p, X, Y)).join('')}"/>`;
  return html`<svg class="graph mini" viewBox="0 0 ${w} ${h}" aria-hidden="true">${raw(g)}</svg>`;
}

// An answer option as it appears in a table: words, or a small copy of the graph.
export function optionCell(o, i) {
  if (o.type !== 'graph') return o.text;
  const Y = (y) => 56 - (y - o.lo) / (o.hi - o.lo) * 52, X = (t) => 4 + t / 6 * 88;
  return html`<span class="oc"><b>${'ABCDE'[i]}</b><svg class="graph th" viewBox="0 0 96 60" role="img" aria-label="Graph ${'ABCDE'[i]}">${raw(`<path class="ax" d="M4 3V57M4 ${Y(0)}H92"/>` + `<path class="line" d="${o.paths.map((p) => path(p, X, Y)).join('')}"/>`)}</svg></span>`;
}

// Thumbnail for the answer table.
export function thumb(item) {
  if (!item.graphs.length) return html`<svg class="graph th" viewBox="0 0 96 60" aria-hidden="true">${raw(item.options.map((o, i) => { const x = 4 + (i % 2) * 47, y = 3 + (i >> 1) * 28; return `<path class="ax" d="M${x} ${y}v24h40"/><path class="line" d="${o.paths[0].map(([t, v], k) => `${k ? 'L' : 'M'}${(x + t / 6 * 40).toFixed(1)} ${(y + 24 - (v - o.lo) / (o.hi - o.lo) * 24).toFixed(1)}`).join('')}"/>`; }).join(''))}</svg>`;
  const [lo, hi] = yRange(item), Y = (y) => 56 - (y - lo) / (hi - lo) * 52, X = (t) => 4 + t / 6 * 88;
  return html`<svg class="graph th" viewBox="0 0 96 60" aria-hidden="true">${raw(`<path class="ax" d="M4 3V57M4 ${Y(0)}H92"/>` + item.graphs.map((g, i) => `<path class="line l${i}" d="${path(g.line.points(), X, Y)}"/>`).join(''))}</svg>`;
}

// Pointer and keyboard control for the draggable graph.
export function bindKnobs(root, onmove, ondone) {
  const svg = root.querySelector('svg.graph'); if (!svg) return;
  const { lo, hi, t, ih } = Object.fromEntries(Object.entries(svg.dataset).map(([k, v]) => [k, Number(v)]));
  const clamp = (v) => Math.min(hi, Math.max(lo, Math.round(v * 2) / 2));
  svg.addEventListener('pointerdown', (e) => {
    const k = e.target.closest('.knob'); if (!k) return;
    e.preventDefault(); k.focus({ preventScroll: true });
    const i = Number(k.dataset.i); let last = null;
    const move = (ev) => {
      const live = root.querySelector('svg.graph'), pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(live.getScreenCTM().inverse());
      const v = clamp(lo + (t + ih - pt.y) / ih * (hi - lo)); if (v !== last) { last = v; onmove(i, v); }
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); ondone?.(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  svg.addEventListener('keydown', (e) => {
    const k = e.target.closest('.knob'); if (!k) return;
    const d = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5, PageUp: 2, PageDown: -2 }[e.key]; if (!d) return;
    e.preventDefault(); const i = Number(k.dataset.i); onmove(i, clamp(Number(k.getAttribute('aria-valuenow')) + d)); root.querySelector(`.knob[data-i="${i}"]`)?.focus({ preventScroll: true }); ondone?.();
  });
}
