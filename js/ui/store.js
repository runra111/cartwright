// Progress lives in this browser only. Nothing is ever sent anywhere.
import { makeItem } from '../core/items.js';
const KEY = 'cartwright.session.1', CLASS = 'cartwright.class.1';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: keep going without saving */ } };
const pack = (log) => log.map((e) => [e.item.tpl, e.item.seed, e.answer]);
const unpack = (rows) => (rows || []).map(([t, s, answer]) => ({ item: makeItem(t, s), answer }));

export const session = {
  seed: 1, log: [], retest: [], limit: null, done: false,
  load() { try { const s = read(KEY); if (s) Object.assign(this, { seed: s.seed, log: unpack(s.log), retest: unpack(s.retest), done: !!s.done, limit: s.limit ?? null }); } catch { this.reset(); } },
  save() { write(KEY, { seed: this.seed, log: pack(this.log), retest: pack(this.retest), done: this.done, limit: this.limit }); },
  reset() { Object.assign(this, { seed: (Math.random() * 2 ** 31) | 0, log: [], retest: [], done: false, limit: null }); this.save(); }
};
export const classroom = { load: () => read(CLASS) || [], save: (rows) => write(CLASS, rows.length ? rows : null) };
