// The experiment: one graph, two carts. One obeys the graph, the other obeys the student's rule.
import { Line, fmt } from './motion.js';
import { byId } from './rules.js';

export const TRACK = 10, T = 6, FPS = 60;
export const RANGE = { x: [0, 10], v: [-4, 6] };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const START = { height: 'x', origin: 'x', picture: 'x', slopearea: 'v', heightarea: 'v', box: 'v', sameshape: 'v', sign: 'v', correct: 'v', guess: 'v' };
const DEFAULTS = {
  height: [[0, 3, 6], [0, 4, 6]], origin: [[0, 3, 6], [2, 5, 8]], picture: [[0, 2, 4, 6], [1, 6, 6, 2]],
  slopearea: [[0, 3, 6], [0, 2, 4]], heightarea: [[0, 3, 6], [3, 2, 1]], box: [[0, 3, 6], [1, 2, 3]],
  sameshape: [[0, 2, 4, 6], [1, 2, 2, 1]], sign: [[0, 3, 6], [3, 2, 0]], correct: [[0, 2, 4, 6], [0, 3, 3, -1]], guess: [[0, 2, 4, 6], [0, 3, 3, -1]]
};
export const defaultGraph = (rule) => new Line(...DEFAULTS[rule].map((a) => a.slice()));

// Positions of both carts, 60 per second. `lift` raises the rule cart off the track (picture rule only).
export function run(rule, given, line, n = T * FPS) {
  const dt = T / n, truth = [], ghost = [], lift = [], rate = [], ruleRate = [];
  let g = given === 'x' ? line.at(0) : 0, smooth = null;
  for (let i = 0; i <= n; i++) {
    const t = i * dt, y = line.at(Math.min(t, T - 1e-9));
    truth.push(given === 'x' ? y : line.area(t));
    rate.push(given === 'x' ? line.slope(Math.min(t, T - 1e-9)) : y);
    let v = null, p = null, up = 0;
    if (given === 'x') {
      if (rule === 'height' || rule === 'sameshape') v = y;
      else if (rule === 'origin') v = t > 0 ? y / Math.max(t, 0.25) : y / 0.25;
      else if (rule === 'sign') v = Math.abs(rate[i]);
      else if (rule === 'picture') { p = (t / T) * TRACK; up = y; }
      else p = truth[i];
    } else if (rule === 'slopearea') {
      const s = line.slope(Math.min(t, T - 1e-9));
      smooth = smooth === null ? 0 : smooth + (s - smooth) * (1 - Math.exp(-dt / 0.18));
      p = smooth;
    } else if (rule === 'heightarea' || rule === 'sameshape') p = y;
    else if (rule === 'box') p = y * t;
    else if (rule === 'sign') p = line.area(t, true);
    else if (rule === 'picture') { p = (t / T) * TRACK; up = Math.max(0, y); }
    else p = truth[i];
    if (v !== null) { if (i) g += v * dt; p = g; ruleRate.push(v); } else ruleRate.push(null);
    ghost.push(p); lift.push(up);
  }
  return { n, dt, truth, ghost, lift, rate, ruleRate, truthAt: held(truth), ghostAt: held(ghost), hasGhost: rule !== 'correct' && rule !== 'guess' };
}

// Where the cart can really be: once it runs off an end of the track it stays there.
function held(arr) {
  let out = null;
  return arr.map((p) => { if (out === null && (p > TRACK + 1e-6 || p < -1e-6)) out = p > 0 ? TRACK + 0.45 : -0.45; return out ?? p; });
}

// Moment at which a cart first runs into an end of the track, or null.
export function endStop(arr, dt) {
  const i = arr.findIndex((p) => p > TRACK + 1e-6 || p < -1e-6);
  return i < 0 ? null : { t: i * dt, end: arr[i] > 0 ? 'far' : 'near' };
}
export const onTrack = (p) => clamp(p, 0, TRACK);

// How far apart the two carts get while both are on the track.
export function gap(r) {
  let m = 0;
  for (let i = 0; i <= r.n; i++) m = Math.max(m, Math.abs(onTrack(r.truthAt[i]) - onTrack(r.ghostAt[i])), r.lift[i]);
  return m;
}

// Search near the student's own graph for the version where their rule goes most visibly wrong:
// move one or two corners by whole units, keep the real cart on the track, prefer the fewest changes.
export function findBreak(rule, base) {
  const given = START[rule], [lo, hi] = given === 'x' ? [0, 9] : [rule === 'sign' ? -4 : 0, 5];
  const score = (line) => {
    const r = run(rule, given, line, 60);
    if (endStop(r.truth, r.dt)) return -1;
    const end = Math.abs(onTrack(r.truth[r.n]) - onTrack(r.ghost[r.n]));
    let s = rule === 'picture' ? Math.max(...line.y) - Math.abs(line.at(T) - line.at(0)) : 0.6 * end + 0.4 * gap(r);
    if (rule !== 'picture' && endStop(r.ghost, r.dt)) s -= 6; // keep the rule's cart in view when possible
    if (given === 'x' && rule !== 'picture' && Math.abs(line.slope(3)) < 0.01) s += 1; // a parked cart is the clearest case
    return s;
  };
  let best = { line: base, moved: [], score: score(base) };
  const n = base.y.length;
  const attempt = (idx, vals, cost) => {
    const y = base.y.slice(); idx.forEach((i, k) => { y[i] = vals[k]; });
    const line = new Line(base.t.slice(), y), s = score(line) - cost;
    if (s > best.score + 1e-9) best = { line, moved: idx.filter((i) => y[i] !== base.y[i]).map((i) => ({ i, from: base.y[i], to: y[i] })), score: s };
  };
  for (let i = 0; i < n; i++) for (let a = lo; a <= hi; a++) {
    attempt([i], [a], 0.4);
    for (let j = i + 1; j < n; j++) for (let b = lo; b <= hi; b++) attempt([i, j], [a, b], 1.2);
  }
  return { given, ...best };
}

// Pick the student's question to build on: one where they gave the rule's answer and it was wrong.
export function experimentFor(rule, log = []) {
  const given = START[rule];
  const usable = (e) => e.item.graphs.length === 1 && e.item.given === given && e.item.graphs[0].line.t.length <= 5 && e.item.graphs[0].line.y.every((y) => Number.isInteger(y) && y >= RANGE[given][0] && y <= RANGE[given][1]);
  const plain = (e) => rule === 'sign' || e.item.graphs[0].line.y.every((y) => y >= 0); // simpler to follow without negative values
  const build = (from) => {
    const g = from >= 0 ? log[from].item.graphs[0].line : defaultGraph(rule);
    const base = new Line(g.t.slice(), g.y.slice());
    return { rule, from, base, ...findBreak(rule, base) };
  };
  const mine = log.map((e, i) => i).filter((i) => usable(log[i]) && log[i].answer === log[i].item.pred[rule] && log[i].answer !== log[i].item.correct);
  mine.sort((a, b) => plain(log[b]) - plain(log[a]) || b - a);
  const tried = mine.map(build);
  const tidy = (e) => { const r = run(rule, given, e.line); return !endStop(r.ghost, r.dt); };
  return tried.find(tidy) || (given === 'x' && tried[0]) || build(-1);
}

// What to ask before the run, with the answers the graph and the rule give.
export function question(rule, given, line) {
  if (given === 'x' && rule !== 'picture') {
    // Ask at the moment, away from the corners, where the rule and the graph differ most.
    const r = run(rule, given, line), diff = (s) => { const k = Math.round(s / r.dt); return Math.min(12, Math.abs(r.rate[k] - r.ruleRate[k])); };
    const t = [3, 2.5, 3.5, 2, 4, 1.5, 4.5, 1, 5, 5.5].filter((s) => !line.t.includes(s)).reduce((a, b) => (diff(b) > diff(a) + 0.25 ? b : a));
    const i = Math.round(t / r.dt);
    return { kind: 'speed', t, text: `How fast will the cart be moving at t = ${fmt(t)} s?`, unit: 'm/s', min: -4, max: 10, truth: r.rate[i], rule: r.ruleRate[i] ?? r.rate[i] };
  }
  const r = run(rule, given, line);
  return { kind: 'place', t: T, text: 'Where on the track will the cart be after 6 s?', unit: 'm', min: 0, max: 10, truth: r.truth[r.n], rule: r.ghost[r.n] };
}
export const worksWhen = (rule) => byId[rule].works;
