import { $, $$, html, put, calm } from '../dom.js';
import { session } from '../store.js';
import { questionView, bindAnswers } from '../quiz.js';
import { buildRetest, verdict } from '../../core/session.js';

export default async function check(main, { go }) {
  if (!session.done) { go('#/find'); return; }
  const v = verdict(session.log), items = buildRetest(v.best.id, session.log, session.seed, v.scope);
  if (session.retest.length >= items.length) { go('#/done'); return; }
  let unbind = null, timer = 0, busy = false;
  const next = () => {
    const n = session.retest.length;
    if (n >= items.length) return go('#/done');
    put(main, questionView(items[n], { count: `New question ${n + 1} of ${items.length}`, foot: html`<p class="under">None of these graphs has been shown to you before. Answers at the end.</p>` }));
    unbind?.(); busy = false; if (n) $('#prompt').focus({ preventScroll: true });
    unbind = bindAnswers(main, items[n], (o) => {
      if (busy) return; busy = true; $$('[data-o]', main)[o].classList.add('chosen');
      timer = setTimeout(() => { session.retest.push({ item: items[n], answer: o }); session.save(); if (innerWidth < 900) scrollTo(0, 0); next(); }, calm() ? 0 : 220);
    });
  };
  next();
  return () => { clearTimeout(timer); unbind?.(); };
}
