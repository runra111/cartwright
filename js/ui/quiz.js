// One question on screen: the sheet on the left, the answers on the right. Used by the diagnosis and the check.
import { $, $$, html, put } from './dom.js';
import { graph, mini, yRange, describeGraph } from './graph.js';

const KEYS = 'ABCDE';
export function questionView(item, { count, aside = '', foot = '' }) {
  const graphs = item.options[0].type === 'graph';
  const [lo, hi] = item.graphs.length ? yRange(item) : [0, 1];
  const sheet = item.graphs.length ? html`<div class="sheet">${graph({ ...(innerWidth < 900 ? { w: 440, h: 370 } : aside ? { w: 500, h: 430 } : {}), given: item.given, graphs: item.graphs, marks: item.marks, lo, hi, label: describeGraph(item) })}</div>` : '';
  return html`
  <section class="quiz ${graphs ? `has-minis m${item.options.length}` : ''} ${item.graphs.length ? '' : 'no-sheet'}">
    ${sheet}
    <div class="answer">
      <p class="count">${count}</p>
      <h1 class="prompt" id="prompt" tabindex="-1">${item.prompt}</h1>
      <div class="${graphs ? 'minis' : 'opts'}" role="group" aria-labelledby="prompt">
        ${item.options.map((o, i) => html`<button class="${graphs ? 'opt mini-opt' : 'opt'}" data-o="${i}" aria-label="${graphs ? `Answer ${KEYS[i]}: ${describeOption(o)}` : ''}"><span class="key">${KEYS[i]}</span>${graphs ? (aside && innerWidth >= 1240 && !o.ticks ? mini(o, 210, 150) : mini(o)) : html`<span>${o.text}</span>`}</button>`)}
      </div>
      ${foot}
    </div>
    ${aside}
  </section>`;
}
function describeOption(o) {
  const f = (v) => (o.ticks ? String(Math.round(v * 100) / 100) : v > 0.05 ? `${Math.round(v * 100)}% above zero` : v < -0.05 ? `${Math.round(-v * 100)}% below zero` : 'zero');
  return o.paths.map((p) => (p.length > 6 ? [0, 10, 20, 30, 40, 50, 60].map((i) => p[i]) : p).map(([t, y]) => `${f(y)} at ${Math.round(t * 10) / 10} s`).join(', ')).join('; ');
}
export function bindAnswers(main, item, pick) {
  $$('[data-o]', main).forEach((b) => { if (!b.getAttribute('aria-label')) b.removeAttribute('aria-label'); b.onclick = () => pick(Number(b.dataset.o)); });
  const key = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    const i = /^[1-5]$/.test(e.key) ? Number(e.key) - 1 : KEYS.toLowerCase().indexOf(e.key.toLowerCase());
    if (e.key.length === 1 && i >= 0 && i < item.options.length) pick(i);
  };
  addEventListener('keydown', key);
  return () => removeEventListener('keydown', key);
}
export const letter = (i) => KEYS[i];
export { put, $ };
