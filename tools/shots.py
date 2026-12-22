"""Takes submission/shots from the running app (3:2, 1800x1200). Usage: python tools/shots.py, server on port 8103."""
import os
from playwright.sync_api import sync_playwright

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'submission', 'shots')
os.makedirs(OUT, exist_ok=True)
U = 'http://127.0.0.1:8103/?nosw'
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    page = b.new_page(viewport={'width': 1440, 'height': 960}, device_scale_factor=1.25)
    shot = lambda n: (page.wait_for_timeout(700), page.screenshot(path=os.path.join(OUT, n + '.png')))
    page.goto(U)
    page.wait_for_selector('.stage canvas')
    page.click('.opt >> nth=0')
    page.wait_for_function("document.querySelector('#note').textContent.includes('stands still')")
    page.mouse.move(700, 940)
    shot('1-start')
    # A round answered by the rule "Final speed times time", so every later page has real content.
    page.evaluate("""async () => { const {session} = await import('./js/ui/store.js'); session.reset(); session.seed = 11; session.save(); sessionStorage.setItem('working', '1') }""")
    page.evaluate("location.hash = '#/find'")
    page.wait_for_selector('.quiz')
    n = 0
    while page.evaluate('location.hash') == '#/find':
        o = page.evaluate("""async () => { const {session} = await import('./js/ui/store.js'); const s = await import('./js/core/session.js');
          const {joint} = s.replay(session.log); return s.chooseNext(joint, s.buildPool(session.seed), session.log).item.pred.box }""")
        if n == 1:
            page.mouse.move(700, 940)
            shot('2-question')
        page.click(f'[data-o="{o}"]')
        n += 1
        page.wait_for_function(f"location.hash !== '#/find' || document.querySelector('.count')?.textContent.startsWith('Question {n + 1}.')")
    page.wait_for_selector('.river')
    page.click('text=See where it breaks')
    page.wait_for_selector('#guess')
    page.focus('#guess')
    page.keyboard.press('ArrowRight')
    page.click('#go')
    page.wait_for_function("document.querySelector('.transport, .player')?.textContent.match(/[45]\\.[0-9] s/) || document.querySelector('.outcome')", timeout=25000)
    page.screenshot(path=os.path.join(OUT, '3-lab.png'))
    page.wait_for_selector('.outcome', timeout=25000)
    page.mouse.move(700, 940)
    page.wait_for_timeout(1600)
    shot('4-lab-result')
    page.evaluate("location.hash = '#/class'")
    page.click('#sample')
    page.wait_for_selector('.classmap')
    page.evaluate("scrollTo(0, document.querySelector('.classmap').getBoundingClientRect().top + scrollY - 40)")
    shot('5-class')
    page.evaluate("location.hash = '#/evidence'")
    page.wait_for_selector('#curves svg')
    page.evaluate("scrollTo(0, document.querySelector('#curves').getBoundingClientRect().top + scrollY - 260)")
    shot('6-evidence')
    b.close()
