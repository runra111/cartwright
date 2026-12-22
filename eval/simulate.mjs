// Evaluation on simulated students. Run: node eval/simulate.mjs   (writes data/eval.json, about a minute)
import { writeFileSync } from 'node:fs';
import { H, RULES, buildPool, rng, student, choosePolicy, trace, runLive, seedOf } from '../js/core/simulate.js';
import { LIMITS, allowed, finished, chooseNext } from '../js/core/session.js';
import { prior, update, expectedInfo, top, CELLS, SCOPED } from '../js/core/belief.js';

const PER = Number(process.argv[2] || 300), N = 16;
const POLICIES = ['adaptive', 'random', 'fixed', 'planned'];
const wrongRules = H.filter((h) => h !== 'correct' && h !== 'guess');
const pct = (k, n) => Math.round((k / n) * 1000) / 1000;
// 95% Wilson interval
const ci = (k, n) => { const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), w = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - w) / d, (c + w) / d].map((v) => Math.round(v * 1000) / 1000); };
const pools = Array.from({ length: 40 }, (_, i) => buildPool(9000 + i));
const started = Date.now();

// A strong non-adaptive rival: one fixed list for everyone, chosen in advance. At each place we take the
// question with the highest average expected information over separate training students (slip 15%).
function planForm() {
  const pool = pools[0], form = [];
  const crowd = H.flatMap((rule, hi) => Array.from({ length: 12 }, (_, s) => ({ answer: student({ rule, slip: 0.15 }, rng(seedOf(77, hi, s))), joint: prior() })));
  while (form.length < N) {
    const log = form.map((item) => ({ item }));
    let best = null, score = -1;
    for (const item of allowed(pool, log)) { const e = crowd.reduce((a, c) => a + expectedInfo(c.joint, item), 0); if (e > score) { score = e; best = item; } }
    form.push(best);
    for (const c of crowd) c.joint = update(c.joint, best, c.answer(best));
  }
  return form;
}
const PLAN = planForm();
const policy = (name, r) => (name === 'planned' ? (j, p, log) => PLAN[log.length] : choosePolicy(name, r));

// 1. Accuracy against number of questions, three ways of choosing the next one, three slip rates.
const curves = {};
for (const slip of [0.05, 0.15, 0.3]) {
  curves[slip] = {};
  POLICIES.forEach((pol, pi) => {
    const hit = new Array(N).fill(0); let total = 0;
    H.forEach((rule, hi) => {
      for (let s = 0; s < PER; s++) {
        const r = rng(seedOf(1, slip * 100, hi, s)); // the same students face every policy
        const r2 = rng(seedOf(2, pi, hi, s, slip * 100));
        const { tops } = trace(student({ rule, slip }, r), policy(pol, r2), pools[s % pools.length], N);
        tops.forEach((t, q) => { if (t.best.id === rule) hit[q]++; });
        total++;
      }
    });
    curves[slip][pol] = { acc: hit.map((k) => pct(k, total)), ci: hit.map((k) => ci(k, total)), n: total };
  });
}

// 2. The live procedure with its stopping rule: length, accuracy, coverage, confusion, calibration.
function live(make, truthOf, label, start = prior(), reps = PER) {
  const lens = [], bins = Array.from({ length: 10 }, () => ({ n: 0, k: 0, p: 0 }));
  const conf = {}; let k = 0, n = 0, sure = 0, sureOk = 0;
  H.forEach((rule, hi) => {
    if (!make(rule)) return;
    for (let s = 0; s < reps; s++) {
      const r = rng(seedOf(3, hi, s, label.length, label.charCodeAt(0)));
      const spec = make(rule, r); const truth = truthOf(spec);
      const out = runLive(student(spec, r), pools[s % pools.length], start);
      const ok = truth.includes(out.best.id);
      n++; if (ok) k++;
      lens.push(out.log.length);
      if (out.best.p >= LIMITS.sure) { sure++; if (ok) sureOk++; }
      const b = bins[Math.min(9, Math.floor(out.best.p * 10))]; b.n++; b.p += out.best.p; if (ok) b.k++;
      (conf[rule] ??= {})[out.best.id] = (conf[rule][out.best.id] || 0) + 1;
    }
  });
  lens.sort((a, b) => a - b);
  const cal = bins.filter((b) => b.n).map((b) => ({ said: pct(b.p, b.n), was: pct(b.k, b.n), n: b.n }));
  return {
    label, n, accuracy: pct(k, n), ci: ci(k, n), meanQuestions: Math.round(lens.reduce((a, b) => a + b, 0) / n * 10) / 10, median: lens[n >> 1],
    sureShare: pct(sure, n), sureAccuracy: sure ? pct(sureOk, sure) : null, sureCi: sure ? ci(sureOk, sure) : null,
    calibration: cal, ece: Math.round(cal.reduce((a, c) => a + c.n * Math.abs(c.said - c.was), 0) / n * 1000) / 1000, confusion: conf
  };
}
const self = (s) => [s.rule];
const main = live((rule) => ({ rule, slip: 0.15 }), self, 'plain');
const varied = live((rule, r) => ({ rule, slip: r ? r() * 0.4 : 0.1 }), self, 'varied slip');
const pickOther = (rule, r) => { let o; do o = r.pick(wrongRules); while (o === rule); return o; };

// 3. Students the model does not describe.
const stress = [
  live((rule) => ({ rule, slip: 0.05 }), self, 'Careful: 5% slips'),
  live((rule) => ({ rule, slip: 0.15 }), self, 'Typical: 15% slips'),
  live((rule) => ({ rule, slip: 0.3 }), self, 'Careless: 30% slips'),
  live((rule) => ({ rule, slip: 0.15, kind: 'lure' }), self, 'Slips always go to the same option'),
  live((rule, r) => wrongRules.includes(rule) && ({ rule, slip: 0.1, kind: 'mixed', mix: 0.7, rule2: r ? pickOther(rule, r) : 'height' }), self, 'Two rules, 70/30: finds the main one'),
  live((rule, r) => wrongRules.includes(rule) && ({ rule, slip: 0.1, kind: 'mixed', mix: 0.5, rule2: r ? pickOther(rule, r) : 'height' }), (s) => [s.rule, s.rule2], 'Two rules, 50/50: finds either one'),
  live((rule) => ['height', 'origin', 'picture', 'sameshape', 'sign'].includes(rule) && ({ rule, slip: 0.1, kind: 'partial-x' }), self, 'Rule used on position graphs only'),
  live((rule) => ['height', 'origin', 'picture', 'sameshape', 'sign'].includes(rule) && ({ rule, slip: 0.1, kind: 'partial-v' }), self, 'Rule used on velocity graphs only')
].map(({ calibration, confusion, ...s }) => ({ ...s, confusion: s.label.startsWith('Rule used') ? confusion : undefined }));

// 4. What the scope part of the model buys: the same students, diagnosed without it.
const noScope = H.map((h) => CELLS.map((c) => c.w0 / H.length));
const partial = (kind) => (rule) => SCOPED.includes(rule) && ({ rule, slip: 0.1, kind });
const ablation = ['partial-x', 'partial-v'].map((kind) => {
  const cut = (o) => ({ n: o.n, accuracy: o.accuracy, sureShare: o.sureShare, sureAccuracy: o.sureAccuracy, meanQuestions: o.meanQuestions });
  return { kind, with: cut(live(partial(kind), self, 'ab' + kind)), without: cut(live(partial(kind), self, 'ab' + kind, noScope)) };
});

const out = {
  generated: new Date().toISOString().slice(0, 10), perRule: PER, rules: H, limits: LIMITS, curves, live: main, varied: { ...varied, confusion: undefined }, stress, ablation, plan: PLAN.map((i) => i.template), seconds: Math.round((Date.now() - started) / 1000)
};
writeFileSync(new URL('../data/eval.json', import.meta.url), JSON.stringify(out));
const line = (a) => a.filter((_, i) => [2, 4, 6, 8, 11, 15].includes(i)).join('  ');
for (const s in curves) for (const p of POLICIES) console.log(`slip ${s} ${p.padEnd(9)} q3,5,7,9,12,16: ${line(curves[s][p].acc)}`);
for (const s of [main, varied, ...stress]) console.log(`${s.label.padEnd(40)} n=${s.n} acc=${s.accuracy} q=${s.meanQuestions} sure=${s.sureShare} accWhenSure=${s.sureAccuracy} ece=${s.ece}`);
console.log(JSON.stringify(ablation, null, 1)); console.log(PLAN.map((i) => i.template).join(' ')); console.log(JSON.stringify(main.calibration)); console.log(JSON.stringify(varied.calibration));
for (const r of H) console.log(r.padEnd(11), JSON.stringify(main.confusion[r]));
console.log(`${((Date.now() - started) / 1000).toFixed(0)} s`);
