import test from 'node:test';
import assert from 'node:assert/strict';
import { Line } from '../js/core/motion.js';
import { TEMPLATES, makeItem } from '../js/core/items.js';
import { H, RULES } from '../js/core/rules.js';
import { prior, update, marginal, expectedInfo, likelihood, answerDist, entropy, top, CELLS, scopeOf } from '../js/core/belief.js';
import { buildPool, chooseNext, encode, decode, verdict, buildRetest, tells, finished, LIMITS } from '../js/core/session.js';
import { run, findBreak, defaultGraph, experimentFor, question, endStop, gap, START } from '../js/core/lab.js';
import { student, runLive, rng } from '../js/core/simulate.js';
import { parseLines, readStudent, discussion, sampleClass } from '../js/core/classroom.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const each = (f, n = 40) => { for (let t = 0; t < TEMPLATES.length; t++) for (let s = 0; s < n; s++) f(makeItem(t, s * 131)); };

test('line: value, slope, area and unsigned area are exact', () => {
  const g = new Line([0, 2, 6], [2, -2, 6]);
  near(g.at(1), 0); near(g.slope(1), -2); near(g.slope(3), 2);
  near(g.area(2), 0); near(g.area(2, true), 2); near(g.area(6), 8); near(g.area(6, true), 2 + 1 + 9); near(g.zero(), 1);
});
test('line: area agrees with numerical integration', () => {
  const g = new Line([0, 1, 4, 6], [3, -4, 2, 5]);
  let s = 0, u = 0; const n = 60000;
  for (let i = 0; i < n; i++) { const y = g.at((i + 0.5) * 5 / n); s += y * 5 / n; u += Math.abs(y) * 5 / n; }
  near(g.area(5), s, 1e-6); near(g.area(5, true), u, 1e-6);
});
test('items: every rule predicts a listed option and options are distinct', () => each((it) => {
  const texts = it.options.map((o) => o.text ?? JSON.stringify(o.paths));
  assert.equal(new Set(texts).size, texts.length, it.uid);
  assert.ok(it.options.length >= 3 && it.options.length <= 5);
  for (const r of RULES) { const p = it.pred[r.id]; assert.ok(p === null || (p >= 0 && p < it.options.length), `${it.uid} ${r.id}`); }
  assert.equal(it.pred.correct, it.correct);
  assert.ok(RULES.some((r) => tells(it, r.id)), 'some rule must be caught by the item');
}));
test('items: numeric answers match an independent calculation', () => each((it) => {
  const num = (i) => Number(it.options[i].text.replace('\u2212', '-').split(' ')[0]);
  if (!['xt-velocity', 'vt-accel', 'vt-position', 'at-velocity'].includes(it.template)) return;
  const g = it.graphs[0].line, t = it.marks[0].t, h = 1e-6;
  if (it.template === 'xt-velocity' || it.template === 'vt-accel') {
    near(num(it.correct), (g.at(t + h) - g.at(t - h)) / (2 * h), 0.006);
    near(num(it.pred.height), g.at(t), 0.006); near(num(it.pred.origin), g.at(t) / t, 0.006);
  } else {
    let s = 0; const n = 6000; for (let i = 0; i < n; i++) s += g.at((i + 0.5) * t / n) * t / n;
    near(num(it.correct), s, 0.01); near(num(it.pred.heightarea), g.at(t), 0.006); near(num(it.pred.box), g.at(t) * t, 0.006);
  }
}));
test('items: same template and seed give the same question', () => {
  for (let t = 0; t < TEMPLATES.length; t++) assert.deepEqual(makeItem(t, 65535), makeItem(t, 65535));
});
test('items: every pair of rules is told apart by at least four templates', () => {
  for (let a = 0; a < RULES.length; a++) for (let b = 0; b < a; b++) {
    let n = 0;
    for (let t = 0; t < TEMPLATES.length; t++) for (let s = 0; s < 25; s++) { const p = makeItem(t, s).pred, x = p[RULES[a].id], y = p[RULES[b].id]; if (x !== null && y !== null && x !== y) { n++; break; } }
    assert.ok(n >= 4, `${RULES[a].id} / ${RULES[b].id}: ${n}`);
  }
});
test('belief: likelihoods and posteriors are proper probabilities', () => {
  each((it) => { for (const h of H) for (const c of CELLS) near(it.options.reduce((a, _, o) => a + likelihood(it, h, c, o), 0), 1, 1e-9); }, 3);
  let j = prior(); near(marginal(j).reduce((a, b) => a + b), 1);
  for (let k = 0; k < 6; k++) j = update(j, makeItem(k, k), 0);
  near(marginal(j).reduce((a, b) => a + b), 1);
  near(Object.values(scopeOf(j, 'height')).reduce((a, b) => a + b), 1);
});
test('belief: update equals Bayes worked out by hand', () => {
  const it = makeItem(0, 3), j = prior(), o = it.pred.height, i = H.indexOf('height');
  const joint = (h) => CELLS.reduce((a, c, k) => a + j[H.indexOf(h)][k] * likelihood(it, h, c, o), 0);
  near(marginal(update(j, it, o))[i], joint('height') / H.reduce((a, h) => a + joint(h), 0), 1e-12);
});
test('belief: expected information equals the average drop in entropy', () => {
  let j = prior(); j = update(j, makeItem(2, 9), 1); j = update(j, makeItem(9, 9), 0);
  for (const it of [makeItem(0, 1), makeItem(8, 5), makeItem(13, 2)]) {
    const m = marginal(j), before = entropy(m);
    let after = 0;
    it.options.forEach((_, o) => { const p = H.reduce((a, _h, i) => a + m[i] * answerDist(j, it, i)[o], 0); after += p * entropy(marginal(update(j, it, o))); });
    near(expectedInfo(j, it), before - after, 1e-9);
  }
});
test('session: a perfect follower of each rule is named, and the round stops in bounds', () => {
  for (const r of RULES) for (let s = 0; s < 8; s++) {
    const o = runLive(student({ rule: r.id, slip: 0 }, rng(s)), buildPool(300 + s));
    assert.equal(o.best.id, r.id); assert.ok(o.log.length >= LIMITS.min && o.log.length <= LIMITS.max);
  }
});
test('session: no question repeats, no template twice in a row, first question has words', () => {
  for (let s = 0; s < 10; s++) {
    const { log } = runLive(student({ rule: 'guess' }, rng(s)), buildPool(s));
    assert.equal(new Set(log.map((e) => e.item.uid)).size, log.length);
    log.forEach((e, i) => { if (i) assert.notEqual(e.item.tpl, log[i - 1].item.tpl); });
    assert.equal(log[0].item.options[0].type, 'text');
  }
});
test('session: chooses the most informative allowed question', () => {
  const pool = buildPool(5), { item, info } = chooseNext(prior(), pool, []);
  assert.ok(pool.filter((i) => i.options[0].type === 'text').every((i) => expectedInfo(prior(), i) <= info + 1e-12)); assert.ok(item);
  assert.equal(finished(prior(), LIMITS.max), true); assert.equal(finished(prior(), 0), false);
});
test('session: a rule used on position graphs only is reported with its scope', () => {
  for (const [kind, scope, never] of [['partial-x', 'x', 'v'], ['partial-v', 'v', 'x']]) {
    let ok = 0;
    for (let s = 0; s < 20; s++) { const v = verdict(runLive(student({ rule: 'height', slip: 0, kind }, rng(s)), buildPool(s)).log); if (v.best.id === 'height' && v.scope === scope) ok++; assert.notEqual(v.scope, never); }
    assert.ok(ok >= 15, `${kind}: ${ok} of 20`);
  }
});
test('session: retest questions are new and separate the rule from the correct reading', () => {
  for (const r of RULES) { const { log } = runLive(student({ rule: r.id, slip: 0 }, rng(1)), buildPool(1)); const rt = buildRetest(r.id, log, 1); assert.equal(rt.length, LIMITS.retest); if (r.id !== 'correct') rt.forEach((i) => assert.ok(tells(i, r.id))); rt.forEach((i) => assert.ok(!log.some((e) => e.item.uid === i.uid))); }
});
test('codes: round trip, and damage is caught', () => {
  const { log } = runLive(student({ rule: 'sign', slip: 0.1 }, rng(4)), buildPool(4)), rt = buildRetest('sign', log, 4).map((item) => ({ item, answer: 1 }));
  const code = encode(log, rt), back = decode(code);
  assert.deepEqual(back.log.map((e) => [e.item.uid, e.answer]), log.map((e) => [e.item.uid, e.answer])); assert.equal(back.retest.length, 4);
  let caught = 0, tried = 0;
  for (let i = 4; i < code.length - 1; i++) { const bad = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1); if (bad === code) continue; tried++; try { decode(bad); } catch { caught++; } }
  assert.equal(caught, tried); assert.throws(() => decode('hello')); assert.throws(() => decode(code.slice(0, -5)));
});
test('lab: the real cart obeys the graph for position and for velocity graphs', () => {
  const x = run('height', 'x', new Line([0, 3, 6], [1, 7, 4])); near(x.truth[180], 7, 1e-6); near(x.truth[360], 4, 1e-6);
  const v = run('box', 'v', new Line([0, 3, 6], [2, 2, 0])); near(v.truth[360], 9, 1e-9); near(v.ghost[360], 0, 1e-6);
});
test('lab: each rule cart does what the rule says', () => {
  const flat = new Line([0, 6], [2, 2]);
  near(run('height', 'x', flat).ruleRate[100], 2); near(run('origin', 'x', flat).ruleRate[120], 1); near(run('heightarea', 'v', flat).ghost[300], 2);
  near(run('slopearea', 'v', flat).ghost[300], 0); near(run('box', 'v', flat).ghost[360], 12, 1e-6);
  const s = run('sign', 'v', new Line([0, 6], [3, -3])); near(s.ghost[360], 9, 1e-9); near(s.truth[360], 0, 1e-9);
  near(gap(run('correct', 'v', flat)), 0); near(gap(run('box', 'v', new Line([0, 6], [1, 1]))), 0, 1e-6);
});
test('lab: the experiment always makes the rule fail visibly and keeps the real cart on the track', () => {
  for (const r of RULES.filter((q) => q.id !== 'correct')) for (let s = 0; s < 12; s++) {
    const { log } = runLive(student({ rule: r.id, slip: 0.05 }, rng(s)), buildPool(50 + s));
    const e = experimentFor(r.id, log), R = run(r.id, e.given, e.line), q = question(r.id, e.given, e.line);
    assert.equal(e.given, START[r.id]); assert.equal(endStop(R.truth, R.dt), null, r.id);
    assert.ok(Math.abs(q.truth - q.rule) >= 1, `${r.id} ${s}: ${q.truth} against ${q.rule}`); assert.ok(e.moved.length <= 2);
  }
  assert.ok(findBreak('box', defaultGraph('box')).line);
});
test('teacher page: parses names, reports bad lines, finds the discussion question', () => {
  const cls = sampleClass(); assert.equal(cls.length, 24);
  const { good, bad } = parseLines(`Dana, ${cls[0].code}\n${cls[1].code}\nnothing here\nLee CW1-AAAA`);
  assert.equal(good.length, 2); assert.equal(good[0].name, 'Dana'); assert.equal(bad.length, 2);
  const st = cls.map(readStudent), d = discussion(st); near(d.split.reduce((a, b) => a + b), 24, 1e-6); assert.ok(d.info > 0.5);
  assert.ok(st.filter((s) => s.rule !== 'guess').length > 15); assert.ok(top(prior()).best.p <= 0.1001);
});
