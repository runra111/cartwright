import { $, html, put, pct } from '../dom.js';
import { session } from '../store.js';
import { verdict, LIMITS, replay } from '../../core/session.js';
import { intended } from '../../core/belief.js';
import { byId } from '../../core/rules.js';
import { river } from '../river.js';
import { thumb, optionCell } from '../graph.js';

const WHERE = { x: ' You use it on position graphs. On velocity and acceleration graphs you mostly read correctly.', v: ' You use it on velocity and acceleration graphs. On position graphs you mostly read correctly.', all: '' };
export default async function rulePage(main, { go }) {
  if (!session.log.length || !session.done) { go('#/find'); return; }
  const v = verdict(session.log), best = byId[v.best.id], second = byId[v.second.id];
  const open = v.kind === 'open' || (v.kind === 'likely' && v.best.id !== 'guess'), okay = v.best.id === 'correct', guess = v.best.id === 'guess';
  const more = open && session.log.length < 24;
  put(main, html`
  <section class="wrap report">
    <div class="r-head">
      <h1>${v.kind === 'open' ? 'Two rules are still possible' : best.title}</h1>
      ${v.kind === 'open' ? html`<p class="rulequote">${best.says}</p><p class="rulequote second">${second.says}</p>` : html`<p class="rulequote ${okay ? 'ok' : ''}">${best.says}</p>`}
      <p class="lead">${v.kind === 'open' ? `After ${v.n} questions the first is at ${pct(v.best.p)} and the second at ${pct(v.second.p)}. More questions would help.`
        : guess ? `The best single rule explains too few of your ${v.n} answers. That can mean you were deciding case by case.`
        : okay ? `You gave the correct answer to ${v.right} of ${v.n} questions. Cartwright is ${pct(v.best.p)} sure.`
        : `This rule accounts for ${v.fits} of the ${v.settled} answers it has something to say about. The correct reading accounts for ${v.right} of ${v.n}. Cartwright is ${pct(v.best.p)} sure${v.kind === 'likely' ? ', which is a guess, not a verdict' : ''}.`}${open || okay || guess ? '' : WHERE[v.scope]}</p>
      <div class="acts">${okay ? html`<a class="btn" href="#/lab/height">Break somebody else\u2019s rule</a>` : guess ? html`<a class="btn" href="#/lab/sameshape">Try the graphs in the lab</a>` : html`<a class="btn" href="#/lab/${best.id}?mine=1">See where it breaks</a>`}
        ${more ? html`<button class="lnk" id="more">Ask 4 more questions</button>` : ''}<button class="lnk" id="fresh">Start over</button></div>
    </div>
  </section>
  <section class="wrap">
    <h2>How your answers narrowed it down</h2>
    <p class="sub">Each step is one question. The height of a band is the probability of that rule.</p>
    <div class="scroll">${river(v.steps, v.best.id)}</div>
  </section>
  <section class="wrap">
    <h2>Your answers</h2>
    <div class="tablewrap"><table class="answers"><thead><tr><th scope="col">Graph</th><th scope="col">Question</th><th scope="col">You said</th>${okay || guess ? '' : html`<th scope="col">Your rule says</th>`}<th scope="col">The graph says</th></tr></thead><tbody>
    ${session.log.map((e, i) => {
      const says = intended(e.item, v.best.id, v.scope), right = e.answer === e.item.correct, fit = says === e.answer;
      return html`<tr><td>${thumb(e.item)}</td><td data-l="Question ${i + 1}">${e.item.prompt}<details><summary>Why</summary><p>${e.item.why}</p></details></td><td data-l="You said" class="${right ? 'right' : fit ? 'ruled' : ''}">${optionCell(e.item.options[e.answer], e.answer)}</td>
      ${okay || guess ? '' : html`<td data-l="Your rule says" class="${fit && !right ? 'ruled' : ''}">${says === null ? 'Nothing definite' : optionCell(e.item.options[says], says)}</td>`}<td data-l="The graph says" class="${right ? 'right' : ''}">${optionCell(e.item.options[e.item.correct], e.item.correct)}</td></tr>`;
    })}</tbody></table></div>
    <p class="key-line"><span class="right">matches the graph</span> ${okay || guess ? '' : html`<span class="ruled">matches the rule but not the graph</span>`}</p>
  </section>`);
  if (more) $('#more').onclick = () => { session.limit = Math.min(24, session.log.length + 4); session.done = false; session.save(); go('#/find'); };
  $('#fresh').onclick = () => { session.reset(); go('#/find'); };
}
