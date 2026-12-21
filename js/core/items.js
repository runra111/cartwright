// Question generators. Every wrong option is the answer some rule gives, computed by running that rule.
// All items are generated here from parameters; none is taken from a published test.
import { rng } from './rng.js';
import { Line, round, fmt } from './motion.js';
import { RULES } from './rules.js';

const T = 6;
const near = (a, b) => Math.abs(a - b) < 1e-6;
const clean = (v, step) => near(v / step, Math.round(v / step));
const argmax = (arr) => arr.indexOf(Math.max(...arr));
// True when the largest entry beats the runner-up by at least `gap`.
const clear = (arr, gap) => { const s = arr.slice().sort((a, b) => b - a); return s[0] - s[1] >= gap - 1e-9; };

const AXIS = {
  x: { name: 'Position', unit: 'm', sym: 'x' },
  v: { name: 'Velocity', unit: 'm/s', sym: 'v' },
  a: { name: 'Acceleration', unit: 'm/s\u00b2', sym: 'a' }
};
export { AXIS };

// Random line with integer corners.
function randomLine(r, { segs, lo, hi, minLen = 1 }) {
  let t;
  do {
    const cuts = Array.from({ length: segs - 1 }, () => r.int(minLen, T - minLen)).sort((a, b) => a - b);
    t = [0, ...cuts, T];
  } while (t.some((v, i) => i && v - t[i - 1] < minLen));
  return new Line(t, t.map(() => r.int(lo, hi)));
}

// Fill in default predictions: a rule answers correctly wherever it has nothing special to say.
function predictions(correct, special) {
  const p = {};
  for (const rule of RULES) p[rule.id] = rule.id in special ? special[rule.id] : correct;
  p.correct = correct;
  return p;
}

// Numeric question: options are the distinct values the rules give, plus fillers no rule gives.
function numeric(r, item, correct, special, { step, unit, minDistinct = 3 }) {
  const preds = predictions(correct, special);
  const vals = [];
  for (const v of Object.values(preds)) if (v !== null && !vals.some((u) => near(u, v))) vals.push(v);
  if (vals.length < minDistinct || vals.length > 5) return null;
  for (let i = 0; i < vals.length; i++) for (let j = 0; j < i; j++) if (Math.abs(vals[i] - vals[j]) < step - 1e-9) return null;
  let guard = 0;
  while (vals.length < 4 && guard++ < 60) {
    const f = round(correct + r.pick([-3, -2, -1, 1, 2, 3]) * Math.max(step, 0.5), 2);
    if (!vals.some((u) => Math.abs(u - f) < step - 1e-9)) vals.push(f);
  }
  if (vals.length < 4) return null;
  vals.sort((a, b) => a - b);
  item.options = vals.map((v) => ({ type: 'text', text: `${fmt(v)} ${unit}` }));
  const ix = (v) => (v === null ? null : vals.findIndex((u) => near(u, v)));
  item.pred = Object.fromEntries(Object.entries(preds).map(([k, v]) => [k, ix(v)]));
  item.correct = item.pred.correct;
  return item;
}

// Choice question: options come with keys, predictions refer to keys.
function choice(r, item, options, correct, special, shuffle) {
  const preds = predictions(correct, special);
  const opts = shuffle ? r.shuffle(options) : options;
  const ix = (k) => (k === null ? null : opts.findIndex((o) => o.key === k));
  item.options = opts;
  item.pred = Object.fromEntries(Object.entries(preds).map(([k, v]) => [k, ix(v)]));
  item.correct = item.pred.correct;
  if (Object.values(item.pred).some((v) => v === -1)) return null;
  return item;
}

const LETTERS = ['K', 'L', 'M', 'N'];

// "How fast at t?" asked of a position or a velocity graph.
function rateValue(given) {
  return (r) => {
    const g = randomLine(r, { segs: r.int(2, 3), lo: 0, hi: given === 'x' ? 10 : 9, minLen: 2 });
    const tau = r.int(1, 5);
    if (g.t.includes(tau)) return null;
    const s = g.slope(tau), y = g.at(tau), q = y / tau;
    if (!clean(s, 0.5) || !clean(y, 0.5) || !clean(q, 0.25) || s === 0 || y === 0) return null;
    const ask = given === 'x' ? 'velocity' : 'acceleration', u = given === 'x' ? 'm/s' : 'm/s\u00b2';
    const i = g.seg(tau);
    const item = {
      given, graphs: [{ line: g }], marks: [{ t: tau, label: '' }],
      prompt: `What is the cart\u2019s ${ask} at t = ${tau} s?`,
      why: `Between ${g.t[i]} s and ${g.t[i + 1]} s the line goes from ${fmt(g.y[i])} to ${fmt(g.y[i + 1])}. The change divided by the time is (${fmt(g.y[i + 1])} \u2212 ${fmt(g.y[i])}) / ${g.t[i + 1] - g.t[i]} = ${fmt(s)} ${u}.`
    };
    return numeric(r, item, s, { height: y, sameshape: y, origin: q, sign: Math.abs(s), picture: null }, { step: 0.5, unit: u });
  };
}

// "At which moment is the rate largest?"
function rateMoment(given) {
  return (r) => {
    const g = randomLine(r, { segs: 5, lo: 0, hi: given === 'x' ? 10 : 9, minLen: 1 });
    const idx = r.shuffle([0, 1, 2, 3, 4]).slice(0, 4).sort();
    const times = idx.map((i) => (g.t[i] + g.t[i + 1]) / 2);
    const s = times.map((t) => g.slope(t)), y = times.map((t) => g.at(t)), q = times.map((t, i) => y[i] / t);
    const mag = s.map(Math.abs), fall = s.map((v) => -v);
    if (!clear(mag, 1) || !clear(y, 1) || !clear(q, 0.4) || !clear(fall, 1) || Math.max(...fall) <= 0) return null;
    const c = argmax(mag), h = argmax(y), o = argmax(q), p = argmax(fall);
    if (new Set([c, h, o, p]).size < 3 || h === c || o === c || p === c) return null;
    const options = LETTERS.map((L, i) => ({ key: i, type: 'text', text: `At ${L}, ${fmt(times[i])} s` }));
    const item = {
      given, graphs: [{ line: g }], marks: times.map((t, i) => ({ t, label: LETTERS[i] })),
      prompt: given === 'x' ? 'At which moment is the cart moving fastest?' : 'At which moment is the cart\u2019s velocity changing fastest?',
      why: `The line is steepest at ${LETTERS[c]}, where it changes by ${fmt(mag[c])} ${given === 'x' ? 'm' : 'm/s'} every second. ${LETTERS[h]} is the highest point, not the steepest.`
    };
    return choice(r, item, options, c, { height: h, sameshape: h, origin: o, picture: p }, false);
  };
}

// Two carts on one position graph: which is faster at the marked time?
function twoRate(r) {
  const a0 = r.int(0, 9), b0 = r.int(0, 9), a1 = r.int(0, 10), b1 = r.int(0, 10);
  const A = new Line([0, T], [a0, a1]), B = new Line([0, T], [b0, b1]);
  const tau = r.int(2, 4);
  const sa = A.slope(tau), sb = B.slope(tau), ya = A.at(tau), yb = B.at(tau);
  if (sa < 0 || sb < 0 || Math.abs(sa - sb) < 0.5 || Math.max(sa, sb) < 0.8) return null;
  const c = sa > sb ? 'A' : 'B';
  const h = near(ya, yb) ? '=' : ya > yb ? 'A' : 'B';
  if (h === c || (h !== '=' && Math.abs(ya - yb) < 1.5)) return null;
  const item = {
    given: 'x', graphs: [{ line: A, label: 'A' }, { line: B, label: 'B' }], marks: [{ t: tau, label: '' }],
    prompt: `Which cart is moving faster at t = ${tau} s?`,
    why: `Cart ${c} has the steeper line. ${h === '=' ? 'Where the lines cross the carts are at the same place, not at the same speed.' : `Cart ${h} is only further along the track.`}`
  };
  const options = [{ key: 'A', type: 'text', text: 'Cart A' }, { key: 'B', type: 'text', text: 'Cart B' }, { key: '=', type: 'text', text: 'Both at the same speed' }];
  return choice(r, item, options, c, { height: h, sameshape: h, origin: h, picture: null }, false);
}

// "Where is it / how much did it change" asked of a velocity or an acceleration graph.
function accumValue(given) {
  return (r) => {
    const wantSign = r() < 0.5;
    const g = randomLine(r, { segs: r.int(1, 2), lo: wantSign ? -4 : 0, hi: 5, minLen: 2 });
    const tau = r.int(3, 6);
    const i = g.segBefore(tau);
    const v = g.at(tau), s = g.slopeOf(i), area = g.area(tau), abs = g.area(tau, true), box = v * tau;
    if (![v, s, area, abs, box].every((k) => clean(k, 0.5)) || area < 0) return null;
    if (wantSign === near(abs, area)) return null;
    const item = {
      given, graphs: [{ line: g }], marks: [{ t: tau, label: '' }],
      prompt: given === 'v'
        ? `The cart starts at the 0 m mark. Where is it at t = ${tau} s?`
        : `The cart starts from rest. What is its velocity at t = ${tau} s?`,
      why: `The area between the line and zero, from 0 to ${tau} s, is ${fmt(area)}${near(abs, area) ? '' : ' once the part below zero is subtracted'}. ${given === 'v' ? 'That area is the distance covered from the start.' : 'That area is the change in velocity.'}`
    };
    return numeric(r, item, area, { slopearea: s, heightarea: v, sameshape: v, box, sign: abs, picture: null },
      { step: 0.5, unit: given === 'v' ? 'm' : 'm/s', minDistinct: 4 });
  };
}

// Four velocity graphs: which cart ends furthest along?
function accumPick(r) {
  const neg = r() < 0.4;
  const lines = [0, 1, 2, 3].map((k) => randomLine(r, { segs: r.int(1, 2), lo: neg && k === 0 ? -5 : 0, hi: 6, minLen: 2 }));
  const area = lines.map((l) => l.area(T)), abs = lines.map((l) => l.area(T, true)), end = lines.map((l) => l.at(T));
  const steep = lines.map((l) => (l.at(T) - l.at(0)) / T + 0.001 * l.slopeOf(l.t.length - 2));
  if (!clear(area, 4) || !clear(abs, 3) || !clear(end, 1) || !clear(steep, 0.3) || Math.min(...area) < -12) return null;
  const c = argmax(area), h = argmax(end), s = argmax(steep), n = argmax(abs);
  if (c === h || c === s || h === s) return null;
  if (neg && (n === c)) return null;
  const item = {
    given: 'v', graphs: [], marks: [], pick: true,
    prompt: 'Four carts start at the same mark. Which one is furthest forward after 6 s?',
    why: 'The furthest cart has the largest area under its velocity line, counting area below zero as motion backwards.'
  };
  const options = lines.map((l, i) => ({ key: i, type: 'graph', q: 'v', paths: [l.points()], lo: neg ? -5 : 0, hi: 6, ticks: true }));
  return choice(r, item, options, c, { heightarea: h, sameshape: h, box: h, slopearea: s, sign: n, picture: null }, false);
}

// Two velocity lines that cross: who is ahead at the crossing?
function twoAccum(r) {
  const cross = r.int(3, 5), v = r.int(2, 5), a0 = r.int(0, 6), b0 = r.int(0, 6);
  const A = new Line([0, T], [a0, a0 + (v - a0) / cross * T]), B = new Line([0, T], [b0, b0 + (v - b0) / cross * T]);
  if (Math.abs(a0 - b0) < 2 || [...A.y, ...B.y].some((y) => y < 0 || y > 8 || !clean(y, 0.5))) return null;
  const c = a0 > b0 ? 'A' : 'B', s = c === 'A' ? 'B' : 'A';
  const item = {
    given: 'v', graphs: [{ line: A, label: 'A' }, { line: B, label: 'B' }], marks: [{ t: cross, label: '' }],
    prompt: `The carts start side by side. Who is ahead at t = ${cross} s, where the lines cross?`,
    why: `Cart ${c} was faster all the way up to the crossing, so it has covered more ground. At the crossing only their speeds are equal.`
  };
  const options = [{ key: 'A', type: 'text', text: 'Cart A is ahead' }, { key: 'B', type: 'text', text: 'Cart B is ahead' }, { key: '=', type: 'text', text: 'They are side by side' }];
  return choice(r, item, options, c, { heightarea: '=', sameshape: '=', box: '=', slopearea: s, picture: null }, false);
}

const norm = (paths) => {
  const m = Math.max(...paths.flat().map((p) => Math.abs(p[1]))) || 1;
  return paths.map((p) => p.map(([t, y]) => [t, y / m]));
};
const steps = (g, f = (s) => s) => g.t.slice(0, -1).map((t, i) => [[t, f(g.slopeOf(i))], [g.t[i + 1], f(g.slopeOf(i))]]);
const graphOpt = (key, q, paths) => ({ key, type: 'graph', q, paths: norm(paths), lo: -1.15, hi: 1.15, ticks: false });

// Match a graph with the graph of its rate for the same motion.
function matchRate(given) {
  const q = given === 'x' ? 'v' : 'a';
  return (r) => {
    const g = randomLine(r, { segs: 3, lo: 0, hi: 8, minLen: 1 });
    const s = [0, 1, 2].map((i) => g.slopeOf(i));
    if (!s.some((k) => k < 0) || !s.some((k) => k > 0) || new Set(s.map((k) => round(k))).size < 3) return null;
    if (Math.max(...s.map(Math.abs)) < 1.5 || s.some((k) => k !== 0 && Math.abs(k) < 0.6)) return null;
    const item = {
      given, graphs: [{ line: g }], marks: [],
      prompt: `Which ${AXIS[q].name.toLowerCase()} graph shows the same motion?`,
      why: `Each straight piece has one steepness, so the ${AXIS[q].name.toLowerCase()} is constant during that piece. Where the line falls, it is below zero.`
    };
    const options = [
      graphOpt('c', q, steps(g)), graphOpt('same', q, [g.points()]),
      graphOpt('abs', q, steps(g, Math.abs)), graphOpt('flip', q, steps(g, (k) => -k))
    ];
    return choice(r, item, options, 'c', { height: 'same', sameshape: 'same', picture: 'same', sign: 'abs', origin: null }, true);
  };
}

// Match a velocity graph with the position graph of the same motion.
function matchAccum(r) {
  const g = randomLine(r, { segs: 2, lo: -4, hi: 5, minLen: 2 });
  const area = g.area(T);
  if (g.zero() === null || g.y.filter((y) => y === 0).length || Math.abs(g.slopeOf(0)) < 0.5 || Math.abs(g.slopeOf(1)) < 0.5) return null;
  if (g.area(T, true) - Math.abs(area) < 5 || Math.abs(g.slopeOf(0) - g.slopeOf(1)) < 1) return null;
  const item = {
    given: 'v', graphs: [{ line: g }], marks: [],
    prompt: 'The cart starts at the 0 m mark. Which position graph shows the same motion?',
    why: 'Position climbs while the velocity is above zero and falls while it is below zero. It turns round exactly where the velocity line crosses zero.'
  };
  const options = [
    graphOpt('c', 'x', [g.sample((t) => g.area(t))]), graphOpt('same', 'x', [g.points()]),
    graphOpt('abs', 'x', [g.sample((t) => g.area(t, true))]), graphOpt('slope', 'x', steps(g)),
    graphOpt('box', 'x', [g.sample((t) => g.at(t) * t)])
  ];
  return choice(r, item, options, 'c', { heightarea: 'same', sameshape: 'same', picture: 'same', sign: 'abs', slopearea: 'slope', box: 'box' }, true);
}

const join = (parts) => {
  const s = parts.join(', then ');
  return s[0].toUpperCase() + s.slice(1);
};

// Words for a position graph.
function storyX(r) {
  const shape = r.pick([['up', 'flat', 'down'], ['up', 'down', 'flat'], ['up', 'flat', 'down'], ['flat', 'up', 'down'], ['down', 'flat', 'up']]);
  const g = randomLine(r, { segs: 3, lo: 0, hi: 9, minLen: 1 });
  const kind = (s) => (s > 0 ? 'up' : s < 0 ? 'down' : 'flat');
  const s = [0, 1, 2].map((i) => g.slopeOf(i));
  if (s.some((k, i) => kind(k) !== shape[i] || (k !== 0 && Math.abs(k) < 1))) return null;
  const say = (m) => join(shape.map((k) => m[k]));
  const item = {
    given: 'x', graphs: [{ line: g }], marks: [], prompt: 'What does the cart do?',
    why: 'The height of a position graph is where the cart is on the track. Rising means it moves forward, flat means it stands still, falling means it moves backward.'
  };
  const options = [
    { key: 'c', type: 'text', text: say({ up: 'moves forward', flat: 'stands still', down: 'moves backward' }) },
    { key: 'pic', type: 'text', text: say({ up: 'climbs a slope', flat: 'crosses level ground', down: 'rolls downhill' }) },
    { key: 'speed', type: 'text', text: say({ up: 'speeds up', flat: 'holds a steady speed', down: 'slows down' }) },
    { key: 'abs', type: 'text', text: say({ up: 'moves forward', flat: 'stands still', down: 'keeps moving forward' }) }
  ];
  return choice(r, item, options, 'c', { picture: 'pic', height: 'speed', sameshape: 'speed', sign: 'abs' }, true);
}

// Words for a velocity graph that stays above zero.
function storyV(r) {
  const shape = r.pick([['up', 'flat', 'down'], ['up', 'down', 'flat'], ['flat', 'down', 'up'], ['up', 'flat', 'up'], ['flat', 'up', 'down']]);
  const g = randomLine(r, { segs: 3, lo: 1, hi: 7, minLen: 1 });
  const kind = (s) => (s > 0 ? 'up' : s < 0 ? 'down' : 'flat');
  const s = [0, 1, 2].map((i) => g.slopeOf(i));
  if (s.some((k, i) => kind(k) !== shape[i] || (k !== 0 && Math.abs(k) < 1))) return null;
  const say = (m) => join(shape.map((k) => m[k]));
  const item = {
    given: 'v', graphs: [{ line: g }], marks: [], prompt: 'What does the cart do?',
    why: 'This line is always above zero, so the cart moves forward the whole time. Rising means it speeds up, flat means the speed stays the same, falling means it slows down.'
  };
  const options = [
    { key: 'c', type: 'text', text: say({ up: 'speeds up', flat: 'holds a steady speed', down: 'slows down' }) + ', moving forward throughout' },
    { key: 'pic', type: 'text', text: say({ up: 'climbs a slope', flat: 'crosses level ground', down: 'rolls downhill' }) },
    { key: 'pos', type: 'text', text: say({ up: 'moves forward', flat: 'stands still', down: 'moves backward' }) },
    { key: 'none', type: 'text', text: say({ up: 'speeds up', flat: 'stops', down: 'goes backwards' }) }
  ];
  return choice(r, item, options, 'c', { picture: 'pic', sameshape: 'pos', heightarea: 'pos' }, true);
}

// When does it turn back? Asked of velocity and of position graphs.
function turn(given) {
  return (r) => {
    const peakT = r.int(1, 3), peak = r.int(3, 6), start = r.int(1, peak - 1), end = r.int(-6, -2);
    const g = new Line([0, peakT, T], [start, peak, end]);
    const z = g.zero();
    if (!clean(z, 0.5) || T - z < 1 || z - peakT < 1) return null;
    const late = round((z + T) / 2, 2);
    const times = [round(peakT / 2, 2), peakT, z, late], L = LETTERS;
    const c = given === 'v' ? 2 : 1, wrong = given === 'v' ? 1 : 2;
    const item = {
      given, graphs: [{ line: g }], marks: times.map((t, i) => ({ t, label: L[i] })),
      prompt: 'When does the cart turn round and head back?',
      why: given === 'v'
        ? `It keeps moving forward while the velocity is above zero, even after the line starts to fall. It turns at ${L[2]}, where the velocity passes through zero.`
        : `It turns at ${L[1]}, where the position stops growing and starts to shrink. At ${L[2]} it is simply passing the 0 m mark.`
    };
    const options = [...times.map((t, i) => ({ key: i, type: 'text', text: `At ${L[i]}, ${fmt(t)} s` })), { key: 'never', type: 'text', text: 'It never turns round' }];
    const special = given === 'v'
      ? { sameshape: wrong, heightarea: wrong, picture: 'never', sign: 'never' }
      : { sameshape: wrong, height: wrong, picture: 'never', sign: 'never' };
    return choice(r, item, options, c, special, false);
  };
}

export const TEMPLATES = [
  { id: 'xt-velocity', make: rateValue('x') },
  { id: 'xt-fastest', make: rateMoment('x') },
  { id: 'xt-story', make: storyX },
  { id: 'xt-two', make: twoRate },
  { id: 'xt-turn', make: turn('x') },
  { id: 'xt-match', make: matchRate('x') },
  { id: 'vt-story', make: storyV },
  { id: 'vt-accel', make: rateValue('v') },
  { id: 'vt-changing', make: rateMoment('v') },
  { id: 'vt-position', make: accumValue('v') },
  { id: 'vt-furthest', make: accumPick },
  { id: 'vt-two', make: twoAccum },
  { id: 'vt-turn', make: turn('v') },
  { id: 'vt-match', make: matchAccum },
  { id: 'at-velocity', make: accumValue('a') },
  { id: 'vt-match-a', make: matchRate('v') }
];

// Deterministic: template index and seed fully define a question.
export function makeItem(tpl, seed) {
  const r = rng(((seed + 1) * 7919 + tpl * 104729) >>> 0);
  for (let n = 0; n < 20000; n++) {
    const item = TEMPLATES[tpl].make(r);
    if (item) { item.tpl = tpl; item.seed = seed; item.template = TEMPLATES[tpl].id; item.uid = `${tpl}.${seed}`; return item; }
  }
  throw new Error(`no item for template ${TEMPLATES[tpl].id}, seed ${seed}`);
}
