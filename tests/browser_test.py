"""Browser test of the main flow at 390 and 1440 px.
Usage: python tests/browser_test.py [base-url]   default http://127.0.0.1:8103/"""
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8103/'
passed = 0
errors = []


def ok(cond, name):
    global passed
    if not cond:
        raise AssertionError(name)
    passed += 1


def flow(browser, width):
    ctx = browser.new_context(viewport={'width': width, 'height': 900 if width > 900 else 844}, has_touch=width < 900, accept_downloads=True)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))

    def fits(name):
        ok(page.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'{name} overflows at {width}')

    page.goto(BASE)
    page.wait_for_selector('.stage canvas')
    fits('start')
    ok(page.locator('.stage[data-flat]').count() == 0, '3D stage is running')
    page.click('.opt >> nth=0')
    page.wait_for_function("document.querySelector('#note').textContent.includes('stands still')", timeout=20000)
    ok(page.locator('.opt[aria-pressed=true]').count() == 1, 'the chosen answer is marked')

    # A round answered by a strict follower of "Final speed times time", through the real buttons.
    page.goto(BASE + '#/find')
    page.wait_for_selector('.quiz')
    fits('question')
    asked = 0
    while page.evaluate("location.hash") == '#/find' and asked < 20:
        n = page.evaluate("""async () => {
          const {session} = await import('./js/ui/store.js'); const s = await import('./js/core/session.js');
          const {joint} = s.replay(session.log); const {item} = s.chooseNext(joint, s.buildPool(session.seed), session.log);
          if (item.prompt !== document.querySelector('#prompt').textContent) throw new Error('screen shows another question');
          return item.pred.box }""")
        if asked % 2:
            page.keyboard.press(str(n + 1))
        else:
            page.click(f'[data-o="{n}"]')
        asked += 1
        page.wait_for_function(f"location.hash !== '#/find' || document.querySelector('.count')?.textContent.startsWith('Question {asked + 1}.')")
    page.wait_for_selector('.report h1')
    ok('multiply the final speed' in page.inner_text('.report h1'), 'the rule is named')
    ok(5 <= asked <= 14, 'the round has 5 to 14 questions')
    ok(page.locator('.answers tbody tr').count() == asked, 'every answer is listed')
    fits('report')
    page.reload()
    page.wait_for_selector('.report h1')
    ok('multiply the final speed' in page.inner_text('.report h1'), 'the result survives a reload')

    page.click('text=See where it breaks')
    page.wait_for_selector('#guess')
    fits('lab')
    ok(page.is_disabled('#go'), 'no run without a prediction')
    page.focus('#guess')
    page.keyboard.press('ArrowRight')
    page.wait_for_function("!document.querySelector('#go').disabled")
    page.click('#go')
    page.wait_for_selector('.outcome', timeout=25000)
    ok('obeys your rule' in page.inner_text('.outcome'), 'the outcome compares both carts')
    before = page.inner_text('#gap')
    page.locator('.knob').last.focus()
    for _ in range(4):
        page.keyboard.press('ArrowUp')
    ok(page.inner_text('#gap') != before, 'keyboard moves a point and the gap changes')
    before = page.inner_text('#gap')
    page.wait_for_timeout(1700)
    knob = page.locator('.knob .dot').first
    knob.scroll_into_view_if_needed()
    if width < 900:
        page.evaluate("document.querySelector('.knob').scrollIntoView({block:'end'})")
    box = knob.bounding_box()
    page.mouse.move(box['x'] + 11, box['y'] + 11)
    page.mouse.down()
    page.mouse.move(box['x'] + 11, box['y'] - 30, steps=5)
    page.mouse.up()
    ok(page.inner_text('#gap') != before, 'dragging a point changes the gap')

    page.click('text=Check with new questions')
    for i in range(4):
        page.wait_for_function(f"document.querySelector('.count')?.textContent.startsWith('New question {i + 1} ')")
        o = page.evaluate("""async (i) => { const {session} = await import('./js/ui/store.js'); const s = await import('./js/core/session.js');
          const v = s.verdict(session.log); return s.buildRetest(v.best.id, session.log, session.seed, v.scope)[i].correct }""", i)
        page.click(f'[data-o="{o}"]')
    page.wait_for_selector('#code')
    ok('differently' in page.inner_text('.report h1'), 'the change is reported')
    fits('before and after')
    code = page.inner_text('#code')
    with page.expect_download() as d:
        page.click('#save')
    ok(open(d.value.path()).read().strip() == code, 'the saved file holds the code')

    page.goto(BASE + '#/class')
    page.wait_for_selector('#codes')
    page.fill('#codes', f'Robin {code}\nbroken line')
    page.click('text=Add codes')
    page.wait_for_selector('.classmap')
    ok('Robin' in page.inner_text('.classmap') and 'Final speed times time' in page.inner_text('.classmap'), 'teacher page reads the code')
    ok(page.locator('.bad li').count() == 1, 'a bad line is reported')
    page.click('#clear')
    page.click('#sample')
    page.wait_for_selector('.classmap')
    ok('simulated' in page.inner_text('.sim'), 'simulated class is labelled')
    fits('class')

    page.goto(BASE + '#/evidence')
    page.wait_for_selector('#curves svg')
    fits('evidence')
    page.click('#run')
    page.wait_for_function("document.querySelector('#live-out').textContent.startsWith('') && !document.querySelector('#run').disabled && document.querySelector('#run').textContent.includes('more')", timeout=60000)
    ok('of 200' in page.inner_text('#live-out'), 'live simulation finishes')

    page.goto(BASE + '#/find?as=height')
    page.wait_for_selector('.script-bar')
    page.wait_for_selector('.verdict-lite', timeout=60000)
    ok('That is the rule this scripted student was following' in page.inner_text('.verdict-lite'), 'scripted student is diagnosed')
    page.goto(BASE + '#/nowhere')
    page.wait_for_selector('.missing')
    ctx.close()


def special(browser):
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    page = ctx.new_page()
    page.goto(BASE + '?2d#/lab/picture')
    page.wait_for_selector('.stage[data-flat] canvas')
    ok(True, '2D stage is used when 3D is off')
    page.focus('#guess'); page.keyboard.press('ArrowRight'); page.click('#go')
    page.wait_for_selector('.outcome', timeout=3000)
    ok(True, 'reduced motion goes straight to the result')
    page.goto(BASE); page.wait_for_selector('.stage canvas')
    page.wait_for_function('navigator.serviceWorker.ready.then(r => !!r.active)')
    page.wait_for_function("caches.keys().then(async k => (await (await caches.open(k[0])).keys()).length > 25)")
    page.reload(); page.wait_for_selector('.stage canvas')
    ctx.set_offline(True)
    page.goto(BASE + '#/evidence'); page.reload()
    page.wait_for_selector('#curves svg', timeout=20000)
    ok(True, 'opens offline')
    ctx.close()


with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    for w in (1440, 390):
        flow(b, w)
        print(f'{w} px: main flow passed')
    special(b)
    print('fallbacks passed')
    b.close()
if errors:
    print('Console errors:', *errors, sep='\n  ')
    sys.exit(1)
print(f'{passed} checks passed, no console errors')
