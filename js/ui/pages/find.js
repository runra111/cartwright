import { $, $$, html, put, pct, calm } from '../dom.js';
import { session } from '../store.js';
import { questionView, bindAnswers, letter } from '../quiz.js';
import { buildPool, chooseNext, finished, replay, LIMITS } from '../../core/session.js';
import { marginal, top, answerDist } from '../../core/belief.js';
import { HYPOTHESES, H, byId } from '../../core/rules.js';
import { student } from '../../core/simulate.js';
import { rng } from '../../core/rng.js';

export default async function find(main, { query, go }) {
  const as = byId[query.get('as')] ? query.get('as') : null;
  if (!as && session.done) return again(main, go);
  const S = as ? { seed: 20261222, log: [] } : session;
  const pool = buildPool(S.seed), act = as && student({ rule: as, slip: 0 }, rng(7));
  let open = !!as || sessionStorage.getItem('working') === '1', unbind = null, timer = 0, paused = false, busy = false, current = null;
  const limit = S.limit || LIMITS.max;

  const working = (joint, item, info) => {
    const m = marginal(joint);
    const rows = HYPOTHESES.map((h, i) => ({ h, p: m[i], d: answerDist(joint, item, i) })).sort((a, b) => b.p - a.p);
    return html`<aside class="working" aria-label="The working">
      <table><thead><tr><th scope="col">Rule</th><th scope="col">Probability</th><th scope="col">Would answer</th></tr></thead><tbody>
      ${rows.map(({ h, p, d }) => { const best = d.indexOf(Math.max(...d)), sharp = Math.max(...d) > 1.6 / d.length; return html`<tr class="${p < 0.05 ? 'low' : ''}"><th scope="row">${h.short}</th><td><i class="bar" style="--p:${p.toFixed(4)}"></i><span>${pct(p)}</span></td><td>${sharp ? letter(best) : 'any'}</td></tr>`; })}
      </tbody></table>
      <p>This question was chosen because it should settle the most: ${info.toFixed(2)} bits, the best of ${pool.length} candidates.</p></aside>`;
  };
  const next = () => {
    const { joint } = replay(S.log);
    const n = S.log.length, done = n >= limit || (n >= LIMITS.min && (S.limit ? n >= limit : true) && finished(joint, n));
    if (done) {
      if (as) return result(joint);
      session.done = true; session.save(); return go('#/rule');
    }
    const { item, info } = chooseNext(joint, pool, S.log); current = item;
    const alive = marginal(joint).filter((p) => p >= 0.05).length;
    put(main, html`
      ${as ? html`<div class="script-bar"><label>Scripted student who always follows <select id="as">${HYPOTHESES.filter((h) => h.id !== 'guess').map((h) => html`<option value="${h.id}" ${h.id === as ? 'selected' : ''}>${h.short}</option>`)}</select></label><button class="lnk" id="pause">${paused ? 'Play' : 'Pause'}</button><button class="lnk" id="step">Next answer</button><a class="lnk" href="#/find">Answer it myself</a></div>` : ''}
      ${questionView(item, {
        count: html`Question ${n + 1}. ${n === 0 ? `Stops as soon as it is sure, after ${limit} at most.` : alive === 1 ? 'One rule still fits.' : `${alive} rules still fit.`}`,
        foot: html`<p class="under">${as ? '' : html`No marks until the end, so your answers stay your own. `}<button class="lnk" id="show" aria-expanded="${open}">${open ? 'Hide the working' : 'Show the working'}</button></p>`,
        aside: open ? working(joint, item, info) : ''
      })}`);
    unbind?.(); unbind = bindAnswers(main, item, pick); busy = false;
    $('#show').onclick = () => { open = !open; if (!as) sessionStorage.setItem('working', open ? '1' : '0'); next(); $('#show').focus(); };
    if (as) {
      $('#as').onchange = (e) => go(`#/find?as=${e.target.value}`);
      $('#pause').onclick = () => { paused = !paused; $('#pause').textContent = paused ? 'Play' : 'Pause'; schedule(); };
      $('#step').onclick = () => pick(act(item));
      schedule();
    } else if (n) $('#prompt').focus({ preventScroll: true });
  };
  const schedule = () => { clearTimeout(timer); if (as && !paused) timer = setTimeout(() => pick(act(current)), 2300); };
  const pick = (o) => {
    if (busy) return; busy = true; clearTimeout(timer);
    $$('[data-o]', main)[o].classList.add('chosen');
    const item = current;
    timer = setTimeout(() => { S.log.push({ item, answer: o }); if (!as) session.save(); if (innerWidth < 900) scrollTo(0, 0); next(); }, as ? 750 : calm() ? 0 : 220);
  };
  const result = (joint) => {
    unbind?.(); const t = top(joint);
    put(main, html`<section class="wrap verdict-lite"><p class="count">${S.log.length} questions</p><h1>${byId[t.best.id].title.replace(/^You /, 'They ').replace(' your ', ' their ')}</h1>
      <p class="lead">Cartwright is ${pct(t.best.p)} sure. ${t.best.id === as ? 'That is the rule this scripted student was following.' : `The scripted student was following \u201c${byId[as].short}\u201d, so this is a miss.`}</p>
      <div class="acts"><a class="btn" href="#/lab/${t.best.id}">See where the rule breaks</a><a class="lnk" href="#/find">Find my rule</a><button class="lnk" id="re">Watch again</button></div></section>`);
    $('#re').onclick = () => go(`#/find?as=${as}`);
  };
  next();
  return () => { clearTimeout(timer); unbind?.(); };
}

function again(main, go) {
  put(main, html`<section class="wrap verdict-lite"><h1>You have already done this round</h1><p class="lead">Your result is saved in this browser. A new round replaces it.</p>
    <div class="acts"><a class="btn" href="#/rule">Open my result</a><button class="btn alt" id="fresh">Start a new round</button></div></section>`);
  $('#fresh').onclick = () => { session.reset(); go('#/find'); };
}
