// Turns a pile of share codes into something a teacher can act on.
import { decode, encode, verdict, buildPool, tells } from './session.js';
import { prior, expectedInfo, answerDist, marginal } from './belief.js';
import { H } from './rules.js';
import { student, runLive } from './simulate.js';
import { rng } from './rng.js';

export function parseLines(text) {
  const good = [], bad = [];
  text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((line) => {
    const m = /^(.*?)[\s,;:]*?(CW1-\S+)$/.exec(line);
    if (!m) { bad.push({ line, why: 'No Cartwright code on this line.' }); return; }
    try { decode(m[2]); good.push({ name: m[1].trim().slice(0, 40), code: m[2] }); } catch (e) { bad.push({ line, why: e.message }); }
  });
  return { good, bad };
}
export function readStudent({ name, code }, i) {
  const { log, retest } = decode(code), v = verdict(log);
  const before = log.filter((e) => tells(e.item, v.best.id, v.scope));
  return {
    name: name || `Student ${i + 1}`, code, v, rule: v.kind === 'open' ? 'guess' : v.best.id, open: v.kind === 'open',
    before: { right: v.right, n: v.n, rule: before.filter((e) => e.answer === e.item.pred[v.best.id]).length },
    after: retest.length ? { right: retest.filter((e) => e.answer === e.item.correct).length, n: retest.length } : null,
    weights: marginal(v.steps[v.steps.length - 1])
  };
}
// The question that splits this class best: expected information with the class as the prior.
export function discussion(students, seed = 77) {
  const w = H.map((_, i) => students.reduce((a, s) => a + s.weights[i], 0) / students.length);
  const joint = prior(w);
  let best = null;
  for (const item of buildPool(seed, 4)) { const info = expectedInfo(joint, item); if (!best || info > best.info) best = { item, info }; }
  const split = new Array(best.item.options.length).fill(0);
  H.forEach((_, i) => { if (w[i] > 0) answerDist(joint, best.item, i).forEach((p, o) => { split[o] += p * w[i] * students.length; }); });
  return { ...best, split };
}
// Invented students for trying the page out.
export function sampleClass(seed = 31) {
  const r = rng(seed), mix = { correct: 5, sameshape: 4, height: 4, heightarea: 3, origin: 3, picture: 2, sign: 1, box: 1, guess: 1 };
  const rules = r.shuffle(Object.entries(mix).flatMap(([k, n]) => Array(n).fill(k)));
  return rules.map((rule, i) => ({ name: `Simulated ${String(i + 1).padStart(2, '0')}`, code: encode(runLive(student({ rule, slip: 0.1 }, r), buildPool(seed * 100 + i)).log) }));
}
