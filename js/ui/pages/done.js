import { $, html, put, say } from '../dom.js';
import { session } from '../store.js';
import { verdict, encode, buildRetest, tells } from '../../core/session.js';
import { byId } from '../../core/rules.js';
import { thumb, optionCell } from '../graph.js';

export default async function done(main, { go }) {
  if (!session.done) { go('#/find'); return; }
  const v = verdict(session.log), rule = byId[v.best.id], R = session.retest;
  if (R.length < buildRetest(v.best.id, session.log, session.seed, v.scope).length) { go('#/check'); return; }
  const plain = ['correct', 'guess'].includes(rule.id);
  // Only questions on which the rule and the graph disagree say anything about a change.
  const split = session.log.filter((e) => tells(e.item, rule.id, v.scope));
  const a = { rule: split.filter((e) => e.answer === e.item.pred[rule.id]).length, right: split.filter((e) => e.answer === e.item.correct).length, n: split.length };
  const b = { rule: R.filter((e) => !plain && e.answer === e.item.pred[rule.id]).length, right: R.filter((e) => e.answer === e.item.correct).length, n: R.length };
  const code = encode(session.log, R);
  const title = plain ? `${b.right} of ${b.n} new questions correct` : b.right > b.n / 2 ? 'You read the new graphs differently' : b.rule > b.n / 2 ? 'The old rule is still at work' : 'You have left the old rule, but not settled on the new one';
  const row = (label, s) => html`<tr><th scope="row">${label}</th><td><span class="units">${Array.from({ length: s.n }, (_, i) => html`<i class="${i < s.rule ? 'u-rule' : i < s.rule + s.right ? 'u-right' : 'u-none'}"></i>`)}</span></td><td>${plain ? '' : `${s.rule} by the rule, `}${s.right} by the graph${s.n - s.rule - s.right ? `, ${s.n - s.rule - s.right} neither` : ''}</td></tr>`;
  put(main, html`
  <section class="wrap report"><h1>${title}</h1>
    <table class="ba"><tbody>${plain ? '' : row('Before', a)}${row(plain ? 'New' : 'After', b)}</tbody></table>
    <p class="lead">${plain ? 'These questions were new to you.' : 'Only questions where the rule and the graph give different answers are counted.'} ${['Zero', 'One', 'Two', 'Three', 'Four'][b.n] ?? b.n} questions are a check, not a proof. Try again in a week, when you have forgotten this page.</p>
    <div class="acts">${b.right <= b.n / 2 && !plain ? html`<a class="btn" href="#/lab/${rule.id}?mine=1">Back to the experiment</a>` : html`<a class="btn" href="#/lab">Explore the lab</a>`}<button class="lnk" id="fresh">Start a new round</button></div>
  </section>
  <section class="wrap"><h2>The new questions</h2><div class="tablewrap"><table class="answers"><thead><tr><th scope="col">Graph</th><th scope="col">Question</th><th scope="col">You said</th><th scope="col">The graph says</th></tr></thead><tbody>
    ${R.map((e, i) => { const ok = e.answer === e.item.correct, ru = !plain && e.answer === e.item.pred[rule.id]; return html`<tr><td>${thumb(e.item)}</td><td data-l="Question ${i + 1}">${e.item.prompt}<details ${ok ? '' : 'open'}><summary>Why</summary><p>${e.item.why}</p></details></td><td data-l="You said" class="${ok ? 'right' : ru ? 'ruled' : ''}">${optionCell(e.item.options[e.answer], e.answer)}</td><td data-l="The graph says" class="${ok ? 'right' : ''}">${optionCell(e.item.options[e.item.correct], e.item.correct)}</td></tr>`; })}
  </tbody></table></div></section>
  <section class="wrap give"><h2>Give this to your teacher</h2><p class="sub">The code holds the questions and your answers. It has no name, date or device in it, and nothing has been sent anywhere.</p>
    <div class="code"><output id="code">${code}</output><button class="btn" id="copy">Copy code</button><button class="btn alt" id="save">Save as file</button></div></section>`);
  $('#copy').onclick = async () => {
    try { await navigator.clipboard.writeText(code); $('#copy').textContent = 'Copied'; say('Code copied'); } catch { const r = document.createRange(); r.selectNodeContents($('#code')); getSelection().removeAllRanges(); getSelection().addRange(r); $('#copy').textContent = 'Selected, press Ctrl+C'; }
  };
  $('#save').onclick = () => { const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([code + '\n'], { type: 'text/plain' })); a2.download = 'cartwright-result.txt'; a2.click(); setTimeout(() => URL.revokeObjectURL(a2.href), 2000); };
  $('#fresh').onclick = () => { session.reset(); go('#/find'); };
}
