// Simulated students. They exist to test the method, not to stand in for a classroom.
import { H, RULES } from './rules.js';
import { prior, update, top } from './belief.js';
import { buildPool, allowed, chooseNext, finished } from './session.js';
import { makeItem, TEMPLATES } from './items.js';
import { rng } from './rng.js';

const other = (r, k, not) => { let o; do o = r.int(0, k - 1); while (o === not); return o; };

// kind: how the student behaves
//   plain     follows one rule, slips at random with probability `slip`
//   mixed     follows `rule` with probability `mix`, otherwise `rule2`, then slips
//   partial-x follows `rule` on position graphs only and reads the others correctly, then slips
//   partial-v the other way round
//   lure      slips, but to one favourite wrong option instead of a random one (breaks our slip model)
export function student({ rule, slip = 0.15, kind = 'plain', rule2 = null, mix = 0.7 }, r) {
  return (item) => {
    const k = item.options.length;
    if (rule === 'guess') return r.int(0, k - 1);
    let use = rule;
    if (kind === 'mixed' && r() > mix) use = rule2;
    if (kind === 'partial-x' && item.given !== 'x') use = 'correct';
    if (kind === 'partial-v' && item.given === 'x') use = 'correct';
    const p = item.pred[use];
    if (p === null) return r.int(0, k - 1);
    if (r() >= slip) return p;
    if (kind === 'lure') return p === 0 ? 1 : 0; // always the first option it did not mean
    return other(r, k, p);
  };
}

// A conventional paper test: the same questions in the same order for everyone.
export const FIXED = TEMPLATES.map((_, t) => makeItem(t, 4242 + t));

export function choosePolicy(name, r) {
  if (name === 'fixed') return (joint, pool, log) => FIXED[log.length % FIXED.length];
  if (name === 'random') return (joint, pool, log) => r.pick(allowed(pool, log));
  return (joint, pool, log) => chooseNext(joint, pool, log).item;
}

// Asks exactly n questions and returns the belief after each one.
export function trace(answer, policy, pool, n) {
  let joint = prior();
  const log = [], tops = [];
  for (let q = 0; q < n; q++) {
    const item = policy(joint, pool, log);
    const a = answer(item);
    log.push({ item, answer: a });
    joint = update(joint, item, a);
    tops.push(top(joint));
  }
  return { log, tops };
}

// Runs the diagnosis as the app runs it, including the stopping rule.
export function runLive(answer, pool, start = prior()) {
  let joint = start;
  const log = [];
  while (!finished(joint, log.length)) {
    const { item } = chooseNext(joint, pool, log);
    const a = answer(item);
    log.push({ item, answer: a });
    joint = update(joint, item, a);
  }
  return { log, ...top(joint) };
}

export const seedOf = (...parts) => parts.reduce((h, p) => Math.imul(h ^ p, 0x01000193) >>> 0, 0x811c9dc5);
export { H, RULES, buildPool, rng };
