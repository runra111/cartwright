// Runs one diagnosis: choose a question, take an answer, decide when to stop. Also builds the retest and share codes.
import { makeItem, TEMPLATES } from './items.js';
import { prior, update, expectedInfo, top, scopeOf, intended } from './belief.js';
import { rng } from './rng.js';

export const LIMITS = { min: 5, max: 14, sure: 0.9, perTemplate: 2, retest: 4 };
const VARIANTS = 6;

export function buildPool(seed, variants = VARIANTS) {
  const r = rng(seed), pool = [];
  for (let t = 0; t < TEMPLATES.length; t++) for (let k = 0; k < variants; k++) pool.push(makeItem(t, r.int(0, 65535)));
  return pool;
}

export function allowed(pool, log) {
  const used = new Set(log.map((e) => e.item.uid)), count = {};
  for (const e of log) count[e.item.tpl] = (count[e.item.tpl] || 0) + 1;
  const last = log.length ? log[log.length - 1].item.tpl : -1;
  // Start gently: the first question is never one with five graphs to compare.
  if (!log.length) return pool.filter((it) => it.options[0].type === 'text');
  return pool.filter((it) => !used.has(it.uid) && it.tpl !== last && (count[it.tpl] || 0) < LIMITS.perTemplate);
}

export function chooseNext(joint, pool, log) {
  let best = null, score = -1;
  for (const it of allowed(pool, log)) {
    const e = expectedInfo(joint, it);
    if (e > score + 1e-12) { score = e; best = it; }
  }
  return { item: best, info: score };
}

export const finished = (joint, n) => n >= LIMITS.max || (n >= LIMITS.min && top(joint).best.p >= LIMITS.sure);

export function replay(log) {
  let j = prior();
  const steps = [j];
  for (const e of log) { j = update(j, e.item, e.answer); steps.push(j); }
  return { joint: j, steps };
}

// What the evidence supports, in one word the interface can act on.
export function verdict(log) {
  const { joint, steps } = replay(log);
  const t = top(joint);
  const kind = t.best.p >= LIMITS.sure ? 'sure' : t.best.p >= 0.6 ? 'likely' : 'open';
  const where = scopeOf(joint, t.best.id);
  const scope = where.x >= 0.7 ? 'x' : where.v >= 0.7 ? 'v' : 'all';
  const says = (e) => intended(e.item, t.best.id, scope);
  const settled = log.filter((e) => says(e) !== null);
  const fits = settled.filter((e) => says(e) === e.answer).length;
  const right = log.filter((e) => e.answer === e.item.correct).length;
  return { ...t, kind, scope, fits, settled: settled.length, right, n: log.length, steps };
}

// Fresh questions on which the rule and the correct reading give different answers, one per template.
export const tells = (item, ruleId, scope = 'all') => { const p = intended(item, ruleId, scope); return p !== null && p !== item.correct; };
export function buildRetest(ruleId, log, seed, scope = 'all', n = LIMITS.retest) {
  const r = rng(seed ^ 0x5bd1e995), used = new Set(log.map((e) => e.item.uid)), out = [];
  const order = r.shuffle(TEMPLATES.map((_, i) => i));
  for (let pass = 0; pass < 3 && out.length < n; pass++) {
    for (const t of order) {
      if (out.length >= n) break;
      if (pass === 0 && out.some((i) => i.tpl === t)) continue;
      for (let k = 0; k < 12; k++) {
        const it = makeItem(t, r.int(0, 65535));
        const useful = ruleId === 'correct' || ruleId === 'guess' || tells(it, ruleId, scope);
        if (useful && !used.has(it.uid)) { out.push(it); used.add(it.uid); break; }
      }
    }
  }
  return out;
}

// Share code: the questions (template and seed) and the chosen options. No name, no date, no device data.
const VERSION = 1;
const checksum = (bytes) => { let c = 0x1d0f; for (const b of bytes) c = ((c << 5) + c + b) & 0xffff; return c; };
export function encode(log, retest = []) {
  const bytes = [VERSION, log.length, retest.length];
  for (const e of [...log, ...retest]) bytes.push((e.item.tpl << 4) | e.answer, e.item.seed >> 8, e.item.seed & 255);
  const c = checksum(bytes);
  bytes.push(c >> 8, c & 255);
  return 'CW1-' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(text) {
  const m = /^CW1-([A-Za-z0-9_-]+)$/.exec(text.trim());
  if (!m) throw new Error('This is not a Cartwright code. Codes start with CW1-.');
  let bin;
  try { bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')); } catch { throw new Error('This code is damaged. Copy it again in full.'); }
  const b = [...bin].map((c) => c.charCodeAt(0));
  const n = b[1] + b[2];
  if (b.length !== 3 + n * 3 + 2 || checksum(b.slice(0, -2)) !== b[b.length - 2] * 256 + b[b.length - 1]) throw new Error('This code is incomplete or was changed. Copy it again in full.');
  if (b[0] !== VERSION) throw new Error('This code comes from a different version of Cartwright.');
  const all = [];
  for (let i = 0; i < n; i++) {
    const [h, s1, s0] = b.slice(3 + i * 3, 6 + i * 3);
    const item = makeItem(h >> 4, s1 * 256 + s0), answer = h & 15;
    if (answer >= item.options.length) throw new Error('This code contains an answer that does not exist.');
    all.push({ item, answer });
  }
  return { log: all.slice(0, b[1]), retest: all.slice(b[1]) };
}
