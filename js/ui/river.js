// How the belief moved: one column per question, band height = probability of the rule.
import { html, raw, pct } from './dom.js';
import { marginal } from '../core/belief.js';
import { HYPOTHESES } from '../core/rules.js';

export function river(steps, bestId) {
  const small = innerWidth < 900, w = small ? 420 : 1080, h = small ? 300 : 340;
  const n = steps.length - 1, m = { l: 4, r: small ? 8 : 300, t: 8, b: 34 }, iw = w - m.l - m.r, ih = h - m.t - m.b;
  const P = steps.map(marginal), last = P[n];
  const order = HYPOTHESES.map((_, i) => i).sort((a, b) => last[b] - last[a]);
  const X = (s) => m.l + (n ? s / n : 1) * iw;
  const off = P.map(() => 0), greens = ['#8db89d', '#a9cab5', '#7aa88c', '#b9d5c2', '#96bfa5']; let g = '', labels = [];
  order.forEach((i, k) => {
    const lo = off.slice(); P.forEach((p, s) => { off[s] += p[i]; });
    const up = P.map((_, s) => [X(s), m.t + lo[s] * ih]), dn = P.map((_, s) => [X(s), m.t + off[s] * ih]).reverse();
    const curve = (pts) => pts.map(([x, y], j) => { if (!j) return `${x} ${y}`; const [px, py] = pts[j - 1], c = (px + x) / 2; return `C${c} ${py} ${c} ${y} ${x} ${y}`; }).join('');
    const id = HYPOTHESES[i].id, fill = id === bestId ? (id === 'correct' ? '#ffc21a' : '#c4125c') : id === 'correct' ? '#ffc21a' : greens[k % 5];
    g += `<path d="M${curve(up)}L${curve(dn)}Z" style="fill:${fill};stroke:#f9fbf6;stroke-width:1.5"/>`;
    if (last[i] > 0.055) labels.push([m.t + (lo[n] + off[n]) / 2 * ih, `${HYPOTHESES[i].short}, ${pct(last[i])}`]);
  });
  for (let s = 0; s <= n; s++) g += `<path d="M${X(s)} ${m.t}v${ih}" stroke="#f9fbf6" stroke-width="1" opacity=".55"/><text class="tick s" x="${X(s)}" y="${h - 10}" text-anchor="${s === 0 ? 'start' : 'middle'}">${s === 0 ? 'Start' : s}</text>`;
  if (!small) labels.forEach(([y, t]) => { g += `<text class="rl" x="${X(n) + 14}" y="${y + 6}">${t}</text>`; });
  return html`<svg class="graph river" viewBox="0 0 ${w} ${h}" role="img" aria-label="Probability of each rule after every question. At the end: ${labels.map((l) => l[1]).join('; ')}">${raw(g)}</svg>${small ? html`<ul class="rlist">${labels.map((l) => html`<li>${l[1]}</li>`)}</ul>` : ''}`;
}
