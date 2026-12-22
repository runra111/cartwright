import { $, $$, html, put, say } from '../dom.js';
import { Player } from '../player.js';
import { run } from '../../core/lab.js';
import { Line } from '../../core/motion.js';

const LINE = new Line([0, 2, 4, 6], [1, 6, 6, 2]);
const HOME_VIEW = 0.74; // tilted enough to see the machine, flat enough to read the graph
const OPTIONS = [
  { rule: 'height', text: 'Racing along, because the line is high', before: 'If height meant speed, the magenta cart shows what would happen.', after: 'Your cart hits the end of the track after 2.3 seconds. The yellow cart obeys the graph: it stands still at the 6 m mark.' },
  { rule: 'picture', text: 'Driving along the top of a hill', before: 'If the graph were a picture of a hill, the magenta cart shows the drive.', after: 'Your cart drives over a hill that is not there. The track is level, and the yellow cart stands still for those two seconds.' },
  { rule: 'correct', text: 'Standing still', before: 'Flat means the position is not changing. Watch the pen.', after: 'Correct. Now pick one of the other answers and see the motion somebody else had in mind.' }
];

export default async function home(main) {
  put(main, html`
  <section class="hero">
    <div class="stage" id="stage"></div>
    <div class="hero-text">
      <h1>A wrong answer is the right answer to a different rule</h1>
      <div class="ask">
        <p id="q">This is a cart\u2019s position graph. What is the cart doing between 2 and 4 seconds?</p>
        <div class="opts" role="group" aria-labelledby="q">${OPTIONS.map((o, i) => html`<button class="opt" data-i="${i}" aria-pressed="false">${o.text}</button>`)}</div>
        <p class="note" id="note">Pick one. The machine will act it out.</p>
      </div>
      <div class="acts"><a class="btn" href="#/find" id="start">Find my rule</a><a class="lnk" href="#/find?as=height">Watch a scripted student</a></div>
    </div>
    <div class="legend" hidden><span class="k truth">obeys the graph</span><span class="k rule">obeys your answer</span></div>
  </section>
  <section class="wrap about">
    <h2>Marking tells a student that they are wrong. It does not tell them what they are doing.</h2>
    <div class="steps">
      <p><b>Find it.</b> Every wrong option is the answer one particular rule gives. Cartwright keeps a probability for each of nine rules and asks the question that will separate them best.</p>
      <p><b>Break it.</b> It takes a graph the student has already answered, changes it until their rule fails, asks for a prediction, and runs both carts.</p>
      <p><b>Check it.</b> New questions, on which the old rule and the correct reading give different answers.</p>
    </div>
  </section>`);
  const size = () => { const w = innerWidth; return w >= 900 ? { left: w * 0.42, right: 12, top: 76, bottom: 40 } : { left: 6, right: 6, top: 8, bottom: 8 }; };
  const player = new Player($('#stage'), { pad: size(), view: HOME_VIEW, t: 6 });
  player.setRun(run('correct', 'x', LINE));
  const onsize = () => player.setPad(size()); addEventListener('resize', onsize);
  $$('.opt').forEach((b) => b.addEventListener('click', async () => {
    const o = OPTIONS[b.dataset.i];
    $$('.opt').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $('.legend').hidden = false; $('.legend .rule').hidden = o.rule === 'correct';
    $('#note').textContent = o.before; $('#start').textContent = 'Find my rule';
    player.setRun(run(o.rule, 'x', LINE)); player.setView(0);
    if (await player.play() && b.getAttribute('aria-pressed') === 'true') { $('#note').textContent = o.after; say(o.after); player.setView(o.rule === 'picture' ? 0 : HOME_VIEW); }
  }));
  return () => { removeEventListener('resize', onsize); player.dispose(); };
}
