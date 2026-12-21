// Bayesian belief over rules. Two things about the student are unknown and are carried along, then summed out:
//   slip   how often they depart from their own rule
//   scope  whether they use the rule on every graph, only on position graphs, or only on velocity and acceleration graphs
import { H } from './rules.js';

export const SLIPS = [0.05, 0.15, 0.3, 0.45];
const SLIP_PRIOR = [0.3, 0.35, 0.22, 0.13];
export const SCOPES = ['all', 'x', 'v'];
const SCOPE_PRIOR = [0.6, 0.2, 0.2];
// Rules that can show up on both kinds of graph. The area rules live on velocity and acceleration graphs anyway.
export const SCOPED = ['height', 'origin', 'picture', 'sameshape', 'sign'];

export const CELLS = SCOPES.flatMap((scope, a) => SLIPS.map((slip, b) => ({ scope, slip, w: SCOPE_PRIOR[a] * SLIP_PRIOR[b], w0: a === 0 ? SLIP_PRIOR[b] : 0 })));

const inScope = (item, scope) => scope === 'all' || (scope === 'x') === (item.given === 'x');
// The option this student means to choose, or null when the rule does not settle the question.
export function intended(item, h, scope = 'all') {
  if (h === 'guess') return null;
  return inScope(item, scope) ? item.pred[h] : item.pred.correct;
}
export function likelihood(item, h, cell, option) {
  const k = item.options.length, p = intended(item, h, cell.scope);
  if (p === null || p === undefined) return 1 / k;
  return option === p ? 1 - cell.slip : cell.slip / (k - 1);
}

export function prior(rules = null) {
  return H.map((h, i) => {
    const w = rules ? rules[i] : 1 / H.length;
    return CELLS.map((c) => w * (SCOPED.includes(h) ? c.w : c.w0));
  });
}
export function update(joint, item, option) {
  let z = 0;
  const next = H.map((h, i) => CELLS.map((c, j) => {
    if (joint[i][j] === 0) return 0;
    const v = joint[i][j] * likelihood(item, h, c, option); z += v; return v;
  }));
  return next.map((row) => row.map((v) => v / z));
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
export const marginal = (joint) => joint.map(sum);

const xlogx = (p) => (p > 0 ? p * Math.log2(p) : 0);
export const entropy = (p) => -p.reduce((a, b) => a + xlogx(b), 0);

// Chance of each option if the student holds rule i, given what has been seen so far.
export function answerDist(joint, item, i) {
  const k = item.options.length, ph = sum(joint[i]), row = new Array(k).fill(0);
  for (let j = 0; j < CELLS.length; j++) {
    const w = joint[i][j];
    if (w === 0) continue;
    for (let o = 0; o < k; o++) row[o] += w * likelihood(item, H[i], CELLS[j], o);
  }
  return row.map((v) => v / ph);
}
// Expected information (bits) about the rule from asking `item`: H(answer) - H(answer | rule).
export function expectedInfo(joint, item) {
  const total = new Array(item.options.length).fill(0);
  let conditional = 0;
  for (let i = 0; i < H.length; i++) {
    const ph = sum(joint[i]);
    if (ph < 1e-9) continue;
    const row = answerDist(joint, item, i);
    row.forEach((v, o) => { total[o] += v * ph; });
    conditional += ph * entropy(row);
  }
  return entropy(total) - conditional;
}
export function top(joint) {
  const order = marginal(joint).map((p, i) => ({ id: H[i], p })).sort((a, b) => b.p - a.p);
  return { best: order[0], second: order[1], order };
}
// Where the student uses `ruleId`: probabilities for each scope.
export function scopeOf(joint, ruleId) {
  const row = joint[H.indexOf(ruleId)], total = sum(row);
  return Object.fromEntries(SCOPES.map((s) => [s, sum(row.filter((_, j) => CELLS[j].scope === s)) / total]));
}
