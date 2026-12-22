import { $, $$, html, put, say, calm } from '../dom.js';
import { session } from '../store.js';
import { Player } from '../player.js';
import { graph, bindKnobs } from '../graph.js';
import { RULES, byId } from '../../core/rules.js';
import { experimentFor, run, question, gap, endStop, RANGE, T } from '../../core/lab.js';
import { Line, fmt, round } from '../../core/motion.js';
import { AXIS } from '../../core/items.js';

export default async function lab(main, { arg, query, go }) {
  const rule = byId[arg] && arg !== 'guess' ? arg : 'height', mine = query.get('mine') === '1' && session.log.length;
  const R = byId[rule], ex = experimentFor(rule, mine ? session.log : []), given = ex.given;
  let line = ex.line, stage = 'predict', guess = null, busy = false;
  const [lo, hi] = RANGE[given];
  const q = question(rule, given, line), free = rule === 'correct', who = mine ? 'your' : 'the';
  const origin = mine && ex.from >= 0
    ? `This is the graph from your question ${ex.from + 1}${ex.moved.length ? `, with ${ex.moved.map((m) => `the point at ${fmt(ex.base.t[m.i])} s moved from ${fmt(m.from)} to ${fmt(m.to)}`).join(' and ')}` : ''}.`
    : '';
  put(main, html`
  <section class="lab">
    <div class="stage" id="stage"></div>
    <div class="panel">
      <label class="pickrule"><span>Rule on trial</span><select id="rule">${RULES.map((r) => html`<option value="${r.id}" ${r.id === rule ? 'selected' : ''}>${r.id === 'correct' ? 'No rule, just the graph' : r.short}</option>`)}</select></label>
      <div class="sheet small" id="sheet"></div>
      <div id="talk"></div>
    </div>
    <div class="transport">
      <button class="btn sq" id="play" aria-label="Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M7 4v16l13-8z"/><path class="i-pause" d="M7 4h4v16H7zM14 4h4v16h-4z"/></svg></button>
      <label class="scrub"><span class="vh">Time</span><input type="range" id="time" min="0" max="6" step="0.02" value="0"></label><output id="clock">0.0 s</output>
      <div class="views" role="group" aria-label="Camera"><button data-v="0" aria-pressed="true">Side</button><button data-v="1" aria-pressed="false">Above</button></div>
    </div>
    <dl class="dials" id="dials"></dl>
  </section>`);
  const wide = () => innerWidth >= 900;
  const pad = () => (wide() ? { left: innerWidth * 0.36 + 70, right: 14, top: 96, topAbove: 176, bottom: 92 } : { left: 4, right: 4, top: 4, bottom: 4 });
  const player = new Player($('#stage'), { pad: pad(), view: 0, t: 0 });
  let R0 = run(rule, given, line); player.setRun(R0);
  const onsize = () => player.setPad(pad()); addEventListener('resize', onsize);
  $('#rule').onchange = (e) => go(`#/lab/${e.target.value}`);

  const drawSheet = (edit) => {
    put($('#sheet'), graph({ given, graphs: [{ line }], lo, hi, w: innerWidth < 900 ? 430 : 560, h: innerWidth < 900 ? 360 : 400, edit, marks: stage === 'predict' && q.kind === 'speed' ? [{ t: q.t, label: '' }] : [], area: edit && given === 'v', label: `${AXIS[given].name} against time: ` + line.points().map(([t, y]) => `${fmt(y)} at ${t} s`).join(', ') }));
    if (edit) bindKnobs($('#sheet'), (i, v) => { line = new Line(line.t, line.y.map((y, k) => (k === i ? v : y))); refresh(); }, () => { if (player.t < T) player.setTime(T); });
  };
  const place = (arr, i) => { const e = endStop(arr, R0.dt); return e && e.t <= player.t ? 'off the end' : `${fmt(round(arr[i], 1))} m`; };
  const dials = () => {
    const i = Math.min(R0.n, Math.round(player.t / R0.dt)), hide = stage === 'predict' && !busy;
    const spd = (r) => (r === null || r === undefined ? null : round(r, 1));
    const ghostRate = R0.ruleRate[i];
    put($('#dials'), hide ? '' : html`<div><dt class="k truth">obeys the graph</dt><dd>${place(R0.truth, i)}<small>${fmt(spd(R0.rate[i]))} m/s</small></dd></div>
      ${R0.hasGhost ? html`<div><dt class="k rule">obeys ${who} rule</dt><dd>${place(R0.ghost, i)}<small>${ghostRate !== null ? `${fmt(spd(ghostRate))} m/s` : '\u00a0'}</small></dd></div>` : ''}`);
  };
  player.ontime = (t) => { $('#time').value = t; $('#clock').textContent = `${t.toFixed(1)} s`; dials(); };
  player.onstate = (on) => { $('#play').classList.toggle('on', on); $('#play').setAttribute('aria-label', on ? 'Pause' : 'Play'); };
  $('#play').onclick = () => { if (stage === 'predict') return void (guess === null ? nudge() : test()); player.playing ? player.pause() : player.play({ from: player.t >= T ? 0 : player.t, rewind: player.t >= T }); };
  $('#time').oninput = (e) => { player.pause(); player.setTime(Number(e.target.value)); };
  $$('.views button').forEach((b) => { b.onclick = () => view(Number(b.dataset.v)); });
  const view = (v) => { player.setView(v); $$('.views button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === v))); };
  const nudge = () => { $('#guess')?.focus(); say('Set your prediction first.'); };
  const lock = (on) => { $('#time').disabled = on; };

  const predict = () => {
    lock(true); drawSheet(false); dials();
    put($('#talk'), html`${origin ? html`<p class="from">${origin}</p>` : ''}
      <label class="predict"><span class="ask-line">${q.text}</span>
      <span class="slide"><input type="range" id="guess" min="${q.min}" max="${q.max}" step="0.5" value="${(q.min + q.max) / 2}" class="unset"><output id="gv">?</output></span></label>
      <div class="acts"><button class="btn" id="go" disabled>Run it</button><span class="hint" id="hint">Commit to a prediction first.</span></div>`);
    const set = (e) => { guess = Number(e.target.value); e.target.classList.remove('unset'); $('#gv').textContent = `${fmt(guess)} ${q.unit}`; $('#go').disabled = false; $('#hint').textContent = ''; if (q.kind === 'place') player.setFlag(guess); };
    $('#guess').oninput = set; $('#guess').onpointerdown = (e) => requestAnimationFrame(() => set(e)); $('#guess').onkeydown = (e) => { if (e.key === 'Enter' && guess !== null) test(); };
    $('#go').onclick = test;
  };
  const test = async () => {
    if (busy) return; busy = true; view(0); $('#go').disabled = true; $('#guess').disabled = true; $('#hint').textContent = 'Running.';
    const full = await player.play(); busy = false; if (!full && !player.dead && player.t < T) player.setTime(T); if (player.dead) return;
    stage = 'result'; lock(false); result();
  };
  const near = (a, b) => Math.abs(a - b) <= (q.kind === 'place' ? 0.75 : 0.5);
  const result = () => {
    const t = fmt(round(q.truth, 1)), r = fmt(round(q.rule, 1)), hitT = near(guess, q.truth), hitR = near(guess, q.rule);
    const off = endStop(R0.ghost, R0.dt), rulePart = q.kind === 'place' && rule !== 'picture' && off ? `runs off the track after ${fmt(round(off.t, 1))} s` : q.kind === 'place' ? `ends at ${r} m` : `is doing ${r} m/s`;
    const text = free ? `You said ${fmt(guess)} ${q.unit}. The cart ${q.kind === 'place' ? 'ended at' : 'was doing'} ${t} ${q.unit}.`
      : `You said ${fmt(guess)} ${q.unit}. The cart that obeys the graph ${q.kind === 'place' ? 'ends at' : 'is doing'} ${t} ${q.unit}. The one that obeys ${who} rule ${rulePart}.${hitR && !hitT ? ' Your prediction followed the rule.' : hitT && !hitR ? ' Your prediction followed the graph.' : ''}`;
    say(text); drawSheet(true);
    put($('#talk'), html`<p class="outcome">${text}</p>${free ? '' : html`<p>${R.fails}</p>`}
      <div class="mission"><p class="ask-line">${free ? 'Drag the points and predict the motion before you press play.' : 'Now drag the points. Can you make both carts agree?'}</p><p class="gapline" id="gap" aria-live="polite"></p></div>
      <div class="acts">${mine && !free ? html`<a class="btn" href="#/check">Check with new questions</a>` : html`<a class="btn" href="#/find">Find my rule</a>`}<button class="lnk" id="reset">Put the graph back</button></div>`);
    $('#reset').onclick = () => { line = ex.line; refresh(); };
    refresh(); if (!player.flat) setTimeout(() => { if (!player.dead && rule !== 'picture') view(1); }, calm() ? 0 : 900);
  };
  const refresh = () => {
    R0 = run(rule, given, line); player.setRun(R0); drawSheet(true); dials();
    const g = gap(R0), e = endStop(R0.truth, R0.dt);
    put($('#gap'), html`${free ? '' : g < 0.3 ? html`<b>They agree.</b> ${R.works.replace(/^It /, 'The rule ')}` : html`Widest gap between them: <b>${fmt(round(g, 1))} m</b>`}${e ? html` <span class="warn">This graph sends the real cart off the ${e.end} end at ${fmt(round(e.t, 1))} s.</span>` : ''}`);
  };
  predict();
  return () => { removeEventListener('resize', onsize); player.dispose(); };
}
