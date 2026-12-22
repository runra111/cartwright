import { $, $$, html, put, pct, say } from '../dom.js';
import { classroom } from '../store.js';
import { parseLines, readStudent, discussion, sampleClass } from '../../core/classroom.js';
import { HYPOTHESES, byId } from '../../core/rules.js';
import { questionView, letter } from '../quiz.js';

export default async function classPage(main) {
  let rows = classroom.load(), simulated = rows.length > 0 && rows.every((r) => /^Simulated \d+$/.test(r.name)), bad = [];
  const add = (list) => { const have = new Set(rows.map((r) => r.code)); const fresh = list.filter((r) => !have.has(r.code) && have.add(r.code)); rows = [...rows, ...fresh]; return fresh.length; };
  const draw = () => {
    let students = [];
    try { students = rows.map(readStudent); } catch { rows = []; classroom.save(rows); }
    put(main, html`
    <section class="wrap report"><h1>Which rules are in your class?</h1>
      <p class="lead">Students finish a round and give you a short code. Paste the codes here. There are no accounts and no server: the page works them out in your browser.</p>
      <form id="form" class="paste"><label for="codes">Codes, one per line. You can put a name in front.</label>
        <textarea id="codes" rows="4" spellcheck="false" placeholder="Name CW1-..."></textarea>
        <div class="acts"><button class="btn">Add codes</button><label class="btn alt file">Open result files<input type="file" id="files" multiple accept=".txt,text/plain"></label><button type="button" class="lnk" id="sample">Load a simulated class of 24</button></div>
        <div id="msg" role="status">${bad.length ? html`<ul class="bad">${bad.map((b) => html`<li><code>${b.line.slice(0, 48)}</code> ${b.why}</li>`)}</ul>` : ''}</div></form></section>
    ${students.length ? result(students) : html`<section class="wrap empty"><p>No codes yet. A student gets theirs at the end of a round, on the page \u201cBefore and after\u201d.</p></section>`}`);
    $('#form').onsubmit = (e) => { e.preventDefault(); const { good, bad: b } = parseLines($('#codes').value); bad = b; if (good.length) simulated = false; const n = add(good); classroom.save(rows); draw(); say(`${n} added`); if (!n && !b.length) $('#msg').textContent = good.length ? 'These codes are already in the list.' : 'Paste at least one code first.'; };
    $('#files').onchange = async (e) => { const text = (await Promise.all([...e.target.files].map(async (f) => { const t = (await f.text()).trim(); return /^CW1-/.test(t) && f.name !== 'cartwright-result.txt' ? `${f.name.replace(/\.[^.]+$/, '')} ${t}` : t; }))).join('\n'); const r = parseLines(text); bad = r.bad; add(r.good); simulated = false; classroom.save(rows); draw(); };
    $('#sample').onclick = () => { rows = sampleClass(); bad = []; simulated = true; classroom.save(rows); draw(); $('.classmap')?.scrollIntoView({ block: 'start' }); };
    if (!students.length) return;
    $('#clear').onclick = () => { rows = []; bad = []; classroom.save(rows); draw(); };
    $('#csv').onclick = () => {
      const cell = (s) => { const t = String(s); return `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
      const csv = ['Name,Rule,Probability,Correct in round,Questions,Correct in check,Check questions', ...students.map((s) => [s.name, s.open ? 'Undecided' : byId[s.rule].short, s.v.best.p.toFixed(2), s.before.right, s.before.n, s.after?.right ?? '', s.after?.n ?? ''].map(cell).join(','))].join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'cartwright-class.csv'; a.click();
    };
    $$('.quiz button', main).forEach((b) => { b.tabIndex = -1; });
  };
  const result = (students) => {
    const groups = HYPOTHESES.map((h) => ({ h, who: students.filter((s) => s.rule === h.id) })).filter((g) => g.who.length).sort((a, b) => (a.h.id === 'guess') - (b.h.id === 'guess') || b.who.length - a.who.length);
    const d = discussion(students), max = Math.max(...d.split);
    return html`
    <section class="wrap classmap"><div class="h-row"><h2>${students.length} ${students.length === 1 ? 'student' : 'students'}, ${groups.filter((g) => !['correct', 'guess'].includes(g.h.id)).length} different wrong rules</h2><div><button class="lnk" id="csv">Export table</button><button class="lnk" id="clear">Remove all</button></div></div>
      ${simulated ? html`<p class="sim">These 24 students are simulated. They are here so you can try the page.</p>` : ''}
      <div class="groups">${groups.map(({ h, who }) => html`<div class="group"><h3>${h.id === 'guess' ? 'Not settled' : h.short}</h3>
        <ul class="carts ${h.id}" aria-label="${who.length} students">${who.map((s) => html`<li title="${s.name}, ${pct(s.v.best.p)}"><svg viewBox="0 0 30 20" aria-hidden="true"><rect x="1" y="2" width="28" height="12" rx="3"/><circle cx="8" cy="16" r="3.500"/><circle cx="22" cy="16" r="3.500"/></svg><span>${s.name.replace(/^Simulated /, '')}</span></li>`)}</ul>
        <p>${h.teach}</p></div>`)}</div></section>
    <section class="wrap discuss"><h2>One question to start the lesson</h2><p class="sub">Out of 64 generated questions, this one should divide this class the most. Let students vote, then let the groups argue.</p>
      ${questionView(d.item, { count: '', foot: html`<div class="split"><h3>Expected votes</h3>${d.split.map((n, i) => html`<div><span class="key">${letter(i)}</span><i style="--p:${(n / max).toFixed(3)}" class="${i === d.item.correct ? 'right' : ''}"></i><span>${Math.round(n)}</span></div>`)}<p>The yellow bar is the correct answer. ${d.item.why}</p></div>` })}</section>
    <section class="wrap"><h2>Student by student</h2><div class="tablewrap"><table class="answers plain"><thead><tr><th scope="col">Name</th><th scope="col">Rule</th><th scope="col">Sure</th><th scope="col">Correct in the round</th><th scope="col">Correct in the check</th></tr></thead><tbody>
      ${students.map((s) => html`<tr><td data-l="Name">${s.name}</td><td data-l="Rule">${s.open ? `Undecided: ${byId[s.v.best.id].short.toLowerCase()}, or ${byId[s.v.second.id].short.toLowerCase()}` : byId[s.rule].short}${s.v.scope === 'x' && !s.open ? ' (position graphs)' : s.v.scope === 'v' && !s.open ? ' (velocity graphs)' : ''}</td><td data-l="Sure">${pct(s.v.best.p)}</td><td data-l="Correct in the round">${s.before.right} of ${s.before.n}</td><td data-l="Correct in the check">${s.after ? `${s.after.right} of ${s.after.n}` : 'Not taken'}</td></tr>`)}
    </tbody></table></div></section>`;
  };
  draw();
}
