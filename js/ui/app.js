import { $, $$, html, put } from './dom.js';
import { session } from './store.js';

const PAGES = {
  '': () => import('./pages/home.js'), find: () => import('./pages/find.js'), rule: () => import('./pages/rule.js'),
  lab: () => import('./pages/lab.js'), check: () => import('./pages/check.js'), done: () => import('./pages/done.js'),
  class: () => import('./pages/class.js'), evidence: () => import('./pages/evidence.js')
};
const NAMES = { '': 'Cartwright', find: 'Find my rule', rule: 'Your rule', lab: 'Lab', check: 'New questions', done: 'Before and after', class: 'For teachers', evidence: 'Evidence' };
let leave = null, turn = 0;
export const go = (to) => { if (location.hash === to) route(); else location.hash = to; };

async function route() {
  const id = ++turn;
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, arg] = path.split('/');
  const known = name in PAGES, main = $('#main');
  leave?.(); leave = null;
  document.body.dataset.page = known ? name || 'home' : 'missing';
  document.title = name && known ? `${NAMES[name]} | Cartwright` : 'Cartwright: find the rule behind a wrong answer';
  $$('.top nav a').forEach((a) => { const on = a.getAttribute('href') === `#/${name}` || (a.getAttribute('href') === '#/find' && ['rule', 'check', 'done'].includes(name)); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (!known) return void put(main, html`<section class="wrap missing"><h1>This page does not exist</h1><p>The address may be mistyped.</p><a class="btn" href="#/">Go to the start page</a></section>`);
  try {
    const mod = await PAGES[name]();
    if (id !== turn) return;
    main.replaceChildren(); scrollTo(0, 0);
    leave = await mod.default(main, { arg, query: new URLSearchParams(query), go });
    if (id > 1) main.focus({ preventScroll: true });
  } catch (err) {
    console.error(err);
    put(main, html`<section class="wrap missing"><h1>This page did not load</h1><p>Check the connection and try again. Your answers are saved in this browser.</p><button class="btn" id="again">Try again</button></section>`);
    $('#again').onclick = () => location.reload();
  }
}
session.load();
addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !new URLSearchParams(location.search).has('nosw')) navigator.serviceWorker.register('sw.js').catch(() => {});
