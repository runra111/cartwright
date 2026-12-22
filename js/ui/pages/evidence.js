import { $, $$, html, raw, put, pct } from '../dom.js';
import { HYPOTHESES, H, RULES, byId } from '../../core/rules.js';
import { buildPool, runLive, student, rng, seedOf } from '../../core/simulate.js';

const REF = {
  beichner: ['Beichner 1994', 'https://doi.org/10.1119/1.17449'], maries: ['Maries and Singh 2013, Tables 3 to 6', 'https://arxiv.org/abs/1307.7179'],
  mcd: ['McDermott, Rosenquist and van Zee 1987', 'https://doi.org/10.1119/1.15104'], mokros: ['Mokros and Tinker 1987', 'https://doi.org/10.1002/tea.3660240408'],
  gold: ['Goldberg and Anderson 1989', 'https://doi.org/10.1119/1.2342748'], crouch: ['Crouch, Fagen, Callan and Mazur 2004', 'https://doi.org/10.1119/1.1707018'],
  brown: ['Brown and Burton 1978', 'https://doi.org/10.1207/s15516709cog0202_4']
};
const ref = (k) => html`<a href="${REF[k][1]}" rel="noopener">${REF[k][0]}</a>`;
const FOUND = {
  height: [html`Slope and height confused. 24% and 28% chose such an answer on two TUG-K questions.`, ['beichner', 'maries', 'mcd']],
  origin: [html`Slope found without looking at the starting value. 46% on each of two questions where the line does not pass through the origin.`, ['beichner', 'maries']],
  slopearea: [html`Slope or height used where area is needed. 23% to 70% across five questions; the published categories do not separate the two.`, ['beichner', 'maries']],
  heightarea: [html`Same published category as the row above. Split here because the two rules predict different answers.`, ['beichner', 'maries']],
  box: [html`Value multiplied by time instead of the area. 32% on one question.`, ['maries']],
  picture: [html`The graph taken for a picture of the motion or the road.`, ['beichner', 'mcd', 'mokros']],
  sameshape: [html`Graphs of different quantities expected to look the same, 24% to 28% on three questions. Axis label ignored when describing a motion, 20% to 73% on four.`, ['beichner', 'maries']],
  sign: [html`Trouble with negative velocity, reported in interviews. Leaving the sign out is a simplified version of it.`, ['mcd', 'gold']]
};
const SERIES = [['adaptive', 'Cartwright', 'ink'], ['planned', 'Fixed list, planned in advance', 'g3'], ['random', 'Random order', 'g2x'], ['fixed', 'Ordinary test, topic by topic', 'g1x']];

function lines(curves) {
  const small = innerWidth < 900, w = small ? 430 : 1120, h = small ? 360 : 460;
  const m = { l: 56, r: small ? 10 : 340, t: 16, b: 52 }, iw = w - m.l - m.r, ih = h - m.t - m.b, n = curves.adaptive.acc.length;
  const X = (q) => m.l + (q - 1) / (n - 1) * iw, Y = (v) => m.t + (1 - v) * ih; let g = '';
  for (let v = 0; v <= 1.001; v += 0.25) g += `<path class="g1" d="M${m.l} ${Y(v)}h${iw}"/><text class="tick" x="${m.l - 10}" y="${Y(v) + 5}" text-anchor="end">${Math.round(v * 100)}%</text>`;
  for (let q = 1; q <= n; q++) if (q === 1 || q % (small ? 4 : 2) === 0) g += `<text class="tick" x="${X(q)}" y="${h - 26}" text-anchor="middle">${q}</text>`;
  g += `<text class="axis" x="${m.l + iw}" y="${h - 4}" text-anchor="end">Questions asked</text>`;
  const ends = [];
  for (const [k, name, cls] of [...SERIES].reverse()) {
    const c = curves[k];
    g += `<path class="band ${cls}" d="${c.ci.map((d, i) => `${i ? 'L' : 'M'}${X(i + 1)} ${Y(d[1])}`).join('')}${c.ci.map((d, i) => `L${X(i + 1)} ${Y(d[0])}`).reverse().join('')}Z"/><path class="ser ${cls}" d="${c.acc.map((v, i) => `${i ? 'L' : 'M'}${X(i + 1)} ${Y(v)}`).join('')}"/>`;
    ends.push({ y: Y(c.acc[n - 1]), name, cls });
  }
  // Labels sit at question 16; spread them so they never overlap, keeping the order of question 7.
  ends.sort((a, b) => SERIES.findIndex((s) => s[1] === a.name) - SERIES.findIndex((s) => s[1] === b.name));
  if (!small) ends.forEach((e, i) => { const y = m.t + 14 + i * 30; g += `<path class="ser ${e.cls}" d="M${X(n) + 14} ${y - 5}h22"/><text class="lab" x="${X(n) + 44}" y="${y}">${e.name}</text>`; });
  return html`<svg class="graph chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Share of simulated students whose rule was named correctly, by number of questions. After 5 questions: ${SERIES.map(([k, name]) => `${name} ${pct(curves[k].acc[4])}`).join(', ')}.">${raw(g)}</svg>${small ? html`<ul class="rlist">${SERIES.map(([, name, cls]) => html`<li><svg viewBox="0 0 34 10" class="graph sw" aria-hidden="true"><path class="ser ${cls}" d="M2 5h30"/></svg>${name}</li>`)}</ul>` : ''}`;
}
function calibration(cal, w = 460, h = 430) {
  const m = { l: 54, r: 16, t: 34, b: 54 }, s = Math.min(w - m.l - m.r, h - m.t - m.b), X = (v) => m.l + v * s, Y = (v) => m.t + (1 - v) * s; let g = '';
  for (let v = 0; v <= 1.001; v += 0.25) g += `<path class="g1" d="M${m.l} ${Y(v)}h${s}M${X(v)} ${m.t}v${s}"/><text class="tick" x="${m.l - 8}" y="${Y(v) + 5}" text-anchor="end">${v * 100}%</text><text class="tick" x="${X(v)}" y="${m.t + s + 22}" text-anchor="middle">${v * 100}%</text>`;
  const max = Math.max(...cal.map((c) => c.n));
  g += `<path class="ideal" d="M${X(0)} ${Y(0)}L${X(1)} ${Y(1)}"/>` + cal.map((c) => `<circle class="pt" cx="${X(c.said)}" cy="${Y(c.was)}" r="${(4 + 14 * Math.sqrt(c.n / max)).toFixed(1)}"><title>Said ${Math.round(c.said * 100)}%, was right ${Math.round(c.was * 100)}% of ${c.n}</title></circle>`).join('');
  g += `<text class="axis" x="${m.l + s}" y="${h - 4}" text-anchor="end">How sure Cartwright said it was</text><text class="axis" x="${m.l - 46}" y="16">How often it was right</text>`;
  return html`<svg class="graph chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Stated certainty against how often it was right">${raw(g)}</svg>`;
}
const matrix = (conf) => html`<div class="tablewrap"><table class="matrix"><thead><tr><th scope="col">Student follows</th>${H.map((h, i) => html`<th scope="col" title="${byId[h].short}">${i + 1}</th>`)}</tr></thead><tbody>${H.map((r, i) => { const n = Object.values(conf[r]).reduce((a, b) => a + b, 0); return html`<tr><th scope="row">${i + 1}. ${byId[r].short}</th>${H.map((c) => { const v = (conf[r][c] || 0) / n; return html`<td style="--v:${v.toFixed(3)}" class="${v > 0.5 ? 'hi' : ''}">${v ? Math.round(v * 100) || '<1' : ''}</td>`; })}</tr>`; })}</tbody></table></div>`;

export default async function evidence(main) {
  const res = await fetch('data/eval.json'); if (!res.ok) throw new Error('eval.json');
  const E = await res.json(), c15 = E.curves['0.15'], five = (k) => pct(c15[k].acc[4]);
  const P = E.ablation[0];
  put(main, html`
  <section class="wrap report"><h1>Does it name the right rule?</h1>
    <p class="lead">In simulation, yes: ${pct(E.live.accuracy)} of ${E.live.n.toLocaleString('en')} simulated students, using ${E.live.meanQuestions} questions on average. No real student has been tested yet. This page shows what the simulation says, where the method fails, and how it could be tested in a classroom.</p></section>
  <section class="wrap"><div class="h-row"><h2>Choosing the next question matters early</h2><div class="views" role="group" aria-label="How often students slip">${['0.05', '0.15', '0.3'].map((s) => html`<button data-s="${s}" aria-pressed="${s === '0.15'}">${pct(s)} slips</button>`)}</div></div>
    <p class="sub">Share of simulated students whose rule is named correctly after each question, with 95% intervals. After five questions at 15% slips: Cartwright ${five('adaptive')}, planned list ${five('planned')}, random order ${five('random')}, ordinary test ${five('fixed')}. The rival worth beating is the planned list: one fixed set of questions chosen in advance with the same mathematics. Adapting gains only a few points on it, more when students slip often. By question 16 all four are close, so the gain is time, not a better final answer.</p>
    <div class="scroll" id="curves">${lines(c15)}</div></section>
  <section class="wrap two"><div><h2>When it says 95%, is it right 95% of the time?</h2>${calibration(E.varied.calibration)}<p class="sub">Students with slip rates from 0 to 40%. Larger dots hold more students; on the dashed line, certainty and accuracy match. In the middle range it is right more often than it claims. Average distance from the line: ${(E.varied.ece * 100).toFixed(1)} points.</p></div>
    <div><h2>Which rules get mixed up?</h2>${matrix(E.live.confusion)}<p class="sub">Per cent of students in each row given each diagnosis, at 15% slips.</p></div></section>
  <section class="wrap"><h2>Harder kinds of student</h2>
    <div class="tablewrap"><table class="answers plain num"><thead><tr><th scope="col">Simulated student</th><th scope="col">Named correctly</th><th scope="col">Questions</th><th scope="col">Said \u201csure\u201d</th><th scope="col">Right when sure</th></tr></thead><tbody>${E.stress.map((s) => html`<tr><td data-l="Student">${s.label}</td><td data-l="Named correctly">${pct(s.accuracy)}</td><td data-l="Questions">${s.meanQuestions}</td><td data-l="Said sure">${pct(s.sureShare)}</td><td data-l="Right when sure">${pct(s.sureAccuracy)}</td></tr>`)}</tbody></table></div>
    <p class="sub">\u201cSure\u201d means a probability of 90% or more. Two mixed rules are the weak spot: the tool then claims more certainty than it has. The first version also failed on students who use a rule on position graphs only: it named ${pct(P.without.accuracy)} of them and was right ${pct(P.without.sureAccuracy)} of the time when sure. Adding \u201cwhere is the rule used\u201d to the model raised that to ${pct(P.with.accuracy)} and ${pct(P.with.sureAccuracy)}.</p></section>
  <section class="wrap"><h2>Run it yourself</h2><p class="sub">New random students, diagnosed in this browser by the same code that runs a round.</p><div class="acts"><button class="btn" id="run">Simulate 200 students</button><p id="live-out" role="status"></p></div></section>
  <section class="wrap"><h2>Where the rules come from</h2><p class="sub">The difficulties are documented in physics education research. Percentages are wrong answers chosen on Beichner\u2019s test (895 students), as tabulated by Maries and Singh. Turning each one into a strict rule is this project\u2019s own step, and all the questions were generated for it.</p>
    <div class="tablewrap"><table class="answers plain rules"><thead><tr><th scope="col">Rule</th><th scope="col">What was found</th><th scope="col">Source</th></tr></thead><tbody>${RULES.filter((r) => FOUND[r.id]).map((r) => html`<tr><td data-l="Rule"><a href="#/lab/${r.id}">${r.short}</a></td><td data-l="Found">${FOUND[r.id][0]}</td><td data-l="Source">${FOUND[r.id][1].map((k, i) => html`${i ? '; ' : ''}${ref(k)}`)}</td></tr>`)}</tbody></table></div>
    <p class="sub">The idea that errors follow executable rules goes back to ${ref('brown')}. Asking for a prediction before the run follows ${ref('crouch')}, who found that students who predicted a demonstration understood it better.</p></section>
  <section class="wrap two"><div><h2>What this does not show</h2><ul class="plainlist"><li>That real students hold one rule steadily. Research says context changes which rule they use.</li><li>That seeing the rule fail changes how a student reads graphs. The four new questions only check the next few minutes.</li><li>That these nine rules are all there is. A tenth rule would appear as \u201cno single rule fits\u201d, or be mistaken for a neighbour.</li><li>That slips are random. Real slips are probably not.</li></ul></div>
    <div><h2>A pilot plan</h2><ol class="plainlist"><li><b>Week 0.</b> Two physics classes, about 50 students aged 14 to 17, with consent from school and parents. Codes only, no names.</li><li><b>Week 1.</b> Every student does a round, then explains three answers aloud or in writing. Two teachers label the explanations without seeing the diagnosis.</li><li><b>Measure 1.</b> Agreement between diagnosis and label (Cohen\u2019s kappa). Continue only if it is 0.6 or higher.</li><li><b>Week 2.</b> Half the class gets the experiment for their own rule, half gets the correct solutions to the same questions, for equal time.</li><li><b>Measure 2.</b> New questions the same day and three weeks later. Difference in correct answers with a 95% interval, analysis written down before the start.</li></ol></div></section>`);
  $$('[data-s]').forEach((b) => { b.onclick = () => { $$('[data-s]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); put($('#curves'), lines(E.curves[b.dataset.s])); }; });
  let stop = false;
  $('#run').onclick = async () => {
    const btn = $('#run'), out = $('#live-out'), salt = (Math.random() * 2 ** 31) | 0; btn.disabled = true; let k = 0, q = 0;
    for (let i = 0; i < 200 && !stop; i++) {
      const rule = H[i % H.length], r = rng(seedOf(salt, i)), o = runLive(student({ rule, slip: 0.15 }, r), buildPool(seedOf(salt, i, 5)));
      k += o.best.id === rule; q += o.log.length;
      if (i % 5 === 4) { out.textContent = `${k} of ${i + 1} named correctly, ${(q / (i + 1)).toFixed(1)} questions on average`; await new Promise((s) => setTimeout(s)); }
    }
    btn.disabled = false; btn.textContent = 'Simulate 200 more';
  };
  return () => { stop = true; };
}
