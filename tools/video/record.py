"""Records submission/video.mp4 from the running app (1920x1080, captions burned in, no sound).
Usage: python tools/video/record.py   with the local server on port 8103. Needs playwright, Edge and imageio-ffmpeg."""
import base64, os, shutil, subprocess, sys, time
import imageio_ffmpeg
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'submission')
TMP = os.path.join(OUT, 'frames')
shutil.rmtree(TMP, ignore_errors=True)
os.makedirs(TMP)
frames = []
ZOOM = 1.12941  # frame.html shows the app enlarged; element boxes come back in the app's own pixels

with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    page = b.new_page(viewport={'width': 1920, 'height': 1080})
    page.goto('http://127.0.0.1:8103/tools/video/frame.html')
    app = page.frame_locator('#app')
    f = page.frames[1]
    f.wait_for_selector('.stage canvas')
    page.wait_for_timeout(1500)
    cdp = page.context.new_cdp_session(page)
    t0 = time.time()

    def on_frame(e):
        name = os.path.join(TMP, f'{len(frames):05d}.jpg')
        with open(name, 'wb') as fh:
            fh.write(base64.b64decode(e['data']))
        frames.append((e['metadata']['timestamp'], name))
        cdp.send('Page.screencastFrameAck', {'sessionId': e['sessionId']})

    pos = [960, 700]

    def cap(text):
        page.evaluate("t => { document.getElementById('cap').textContent = t }", text)
        print(f'{time.time() - t0:6.1f}  {text}')

    def wait(s):
        page.wait_for_timeout(int(s * 1000))

    def move(x, y, secs=0.55):
        x0, y0 = pos
        n = max(2, int(secs * 30))
        for i in range(1, n + 1):
            k = i / n
            k = k * k * (3 - 2 * k)
            cx, cy = x0 + (x - x0) * k, y0 + (y - y0) * k
            page.mouse.move(cx, cy)
            page.evaluate("([x,y]) => { const c = document.getElementById('cur').style; c.left = x + 'px'; c.top = y + 'px' }", [cx, cy])
            page.wait_for_timeout(secs * 1000 / n * 0.4)
        pos[:] = [x, y]

    def at(sel, fx=0.5, fy=0.5):
        loc = app.locator(sel).first
        box = loc.bounding_box()
        return (box['x'] + box['width'] * fx) * ZOOM, (box['y'] + box['height'] * fy) * ZOOM

    def click(sel, fx=0.5, fy=0.5):
        if at(sel, 0.5, 1)[1] > 950:
            scroll(sel, 640)
            wait(0.2)
        move(*at(sel, fx, fy))
        page.mouse.down(); wait(0.06); page.mouse.up()

    def scroll(sel, dy=30):
        app.locator(sel).first.evaluate("""(el, dy) => new Promise(done => { const a = scrollY, b = el.getBoundingClientRect().top + scrollY - dy; let t0;
          const go = t => { t0 ??= t; const k = Math.min(1, (t - t0) / 900), e = k * k * (3 - 2 * k); scrollTo(0, a + (b - a) * e); k < 1 ? requestAnimationFrame(go) : done() }; requestAnimationFrame(go) })""", dy)

    f.evaluate("""async () => { const {session} = await import('./js/ui/store.js'); session.reset(); session.seed = 11; session.save(); localStorage.removeItem('cartwright.class.1'); sessionStorage.setItem('working', '0') }""")
    cdp.on('Page.screencastFrame', on_frame)
    cap('A cart drew this position graph. What was it doing between 2 and 4 seconds?')
    cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'everyNthFrame': 1})
    wait(2.6)
    click('.opt >> nth=0', 0.3)
    cap('A common answer: racing along, because the line is high. The magenta cart obeys that rule, the yellow one obeys the graph.')
    f.wait_for_function("document.querySelector('#note').textContent.includes('stands still')")
    wait(3.4)
    cap('The answer was wrong, but it followed a rule. Cartwright finds the rule, then shows the student where it fails.')
    wait(3.6)
    click('#start')
    f.wait_for_selector('.quiz')
    cap('I will answer as a student who multiplies the final speed by the time.')
    n = 0
    while f.evaluate('location.hash') == '#/find':
        o = f.evaluate("""async () => { const {session} = await import('./js/ui/store.js'); const s = await import('./js/core/session.js');
          const {joint} = s.replay(session.log); return s.chooseNext(joint, s.buildPool(session.seed), session.log).item.pred.box }""")
        if n == 1:
            cap('Every wrong option is the answer one rule predicts. The next question is the one that separates the rules best.')
            click('#show')
            wait(4.2)
        wait(2.0 if n < 2 else 1.5)
        click(f'[data-o="{o}"]', 0.4)
        n += 1
        f.wait_for_function(f"location.hash !== '#/find' || document.querySelector('.count')?.textContent.startsWith('Question {n + 1}.')")
        wait(0.3)
    f.wait_for_selector('.river')
    cap(f'{["", "", "", "", "", "Five", "Six", "Seven", "Eight", "Nine"][n]} answers, and it names the rule.')
    wait(3.4)
    scroll('.river', 130)
    cap('This is how the probability moved, question by question.')
    wait(3.4)
    scroll('.report', 60)
    click('.report .btn')
    f.wait_for_selector('#guess')
    wait(1)
    cap('The experiment starts from a graph this student has already answered, changed until the rule fails.')
    wait(3.4)
    cap('First, a prediction. The student expects the cart back at the start.')
    x, y = at('#guess', 0.5)
    move(x, y)
    page.mouse.down()
    move(at('#guess', 0.0)[0] + 6, y, 0.9)
    page.mouse.up()
    wait(0.8)
    click('#go')
    cap('Yellow obeys the velocity graph. Magenta obeys the rule: final speed times time.')
    f.wait_for_selector('.outcome', timeout=25000)
    wait(2.6)
    cap('Seen from above, the ink the pen left on the moving paper is the position graph.')
    wait(3.6)
    cap('Now drag the points until both carts agree.')
    n = f.locator('.knob').count()
    goal = f.evaluate("""() => { const g = document.querySelector('#sheet svg'), d = g.dataset, y = +d.t + +d.ih * (1 - (1 - +d.lo) / (+d.hi - +d.lo));
      return new DOMPoint(0, y).matrixTransform(g.getScreenCTM()).y }""")  # the 1 m/s line
    goal *= ZOOM
    for i in range(n):
        move(*at(f'.knob[data-i="{i}"] .dot'), 0.5)
        page.mouse.down()
        move(pos[0], goal, 1.0)
        page.mouse.up()
        wait(0.25)
    wait(0.6)
    gap = f.inner_text('#gap')
    print('      ', gap)
    cap('They agree only when the speed never changes. That is why the rule felt reliable.')
    wait(3.4)
    click('text=Check with new questions')
    cap('Four new questions, on which the old rule and the graph give different answers.')
    for i in range(4):
        f.wait_for_function(f"document.querySelector('.count')?.textContent.startsWith('New question {i + 1} ')")
        o = f.evaluate("""async (i) => { const {session} = await import('./js/ui/store.js'); const s = await import('./js/core/session.js');
          const v = s.verdict(session.log), it = s.buildRetest(v.best.id, session.log, session.seed, v.scope)[i]; return i === 1 ? it.pred.box : it.correct }""", i)
        wait(1.1)
        click(f'[data-o="{o}"]', 0.4)
    f.wait_for_selector('#code')
    move(1500, 860, 0.4)
    cap('Before and after. In this demo I chose the answers; no real student has used it yet.')
    wait(3.8)
    scroll('.give', 500)
    cap('The result fits in a short code. No account, no name, nothing sent anywhere.')
    wait(3.2)
    f.evaluate("location.hash = '#/class'")
    f.wait_for_selector('#sample')
    cap('A teacher pastes the codes. These 24 students are simulated.')
    wait(1.2)
    click('#sample')
    f.wait_for_selector('.classmap')
    scroll('.classmap', 30)
    wait(4.2)
    scroll('.discuss', 20)
    cap('It also picks the question most likely to split this class, for a vote and a discussion.')
    wait(4.6)
    f.evaluate("location.hash = '#/evidence'")
    f.wait_for_selector('#curves svg')
    cap('Tested on simulated students: 97% named correctly, in 6.6 questions on average.')
    wait(3)
    scroll('#curves', 230)
    cap('Against random order, an ordinary test, and a strong fixed list. The page also shows where it fails.')
    wait(4.6)
    f.evaluate("location.hash = '#/'")
    f.wait_for_selector('.stage canvas')
    cap('Cartwright. Open source, free, works offline. Built with Claude Code by Arnur Kuyanov.')
    wait(3.6)
    cdp.send('Page.stopScreencast')
    end = time.time()
    b.close()

# Real timestamps in, constant 30 frames a second out.
lst = os.path.join(TMP, 'list.txt')
with open(lst, 'w') as fh:
    for i, (t, name) in enumerate(frames):
        nxt = frames[i + 1][0] if i + 1 < len(frames) else end
        fh.write(f"file '{os.path.basename(name)}'\nduration {max(0.001, nxt - t):.5f}\n")
    fh.write(f"file '{os.path.basename(frames[-1][1])}'\n")
out = os.path.join(OUT, 'video.mp4')
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-f', 'concat', '-i', 'list.txt', '-vf', 'fps=30,scale=1920:1080,format=yuv420p', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-threads', '4', '-movflags', '+faststart', os.path.abspath(out)], cwd=TMP, check=True)
print(len(frames), 'frames,', round(end - frames[0][0]), 's,', os.path.getsize(out) // 1024, 'KB')
shutil.rmtree(TMP)
