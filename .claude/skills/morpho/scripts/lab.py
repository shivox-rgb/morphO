#!/usr/bin/env python3
"""Check lab chapters (references/labs/labs.md) in Chromium and Firefox, at a laptop and a phone size.

    uv run --with playwright python lab.py http://localhost:8765/<book>/ ch03 [ch04 ...] [--out DIR] [--browsers chromium,firefox]

For each chapter, browser and size it opens the page and reports page errors, console errors and files the server lacks;
presses every button and moves every slider (to its ends and its middle) outside the questions; answers every question
(each option in turn until the right one, so the hint path runs too); and checks the chapter was saved as done in the
book's progress (lab.js's progress(), the key the contents page reads). With --out it saves a full-page screenshot of
each size from Chromium (chNN-laptop.png, chNN-phone.png) to look at. Exit status 1 on any error or a chapter not done.
"""
import argparse, asyncio, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from browsers import LOAD_FAILED, answers, exe, firefox, missing

SIZES = {'laptop': (1280, 800), 'phone': (390, 844)}

PLAY = """async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  if (typeof LAB !== 'object' || typeof progress !== 'function') return { error: 'lab.js is not loaded (window.LAB missing)' };
  const outside = el => !el.closest('.lab-quiz, .lab-top, a');
  let pressed = 0, slid = 0;
  for (const b of [...document.querySelectorAll('button')].filter(outside)) {
    if (!b.isConnected || b.disabled) continue;
    b.click(); pressed++; await wait(30);
  }
  for (const r of document.querySelectorAll('input[type=range]')) {
    const lo = +r.min || 0, hi = r.max === '' ? 100 : +r.max;
    for (const v of [lo, hi, (lo + hi) / 2]) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); await wait(30); }
    slid++;
  }
  let qs = 0;
  for (const q of document.querySelectorAll('.lab-q')) {
    qs++;
    for (const b of q.querySelectorAll('button')) { if (q.querySelector('.ok')) break; b.click(); await wait(20); }
  }
  await wait(300);
  const n = typeof CHAPTER === 'object' && CHAPTER ? CHAPTER.number : null;
  let done = [];
  try { done = JSON.parse(localStorage.getItem(BOOK_PROGRESS_KEY) || '{}').done || []; } catch {}
  const goals = [...document.querySelectorAll('.lab-goals li')];
  return { pressed, slid, qs, unanswered: [...document.querySelectorAll('.lab-q')].filter(q => !q.querySelector('.ok')).length,
    chapter: n, done: done.includes(n), goals: goals.length, reached: goals.filter(g => g.classList.contains('got')).length,
    wide: document.documentElement.scrollWidth > innerWidth + 1 };
}"""


async def run(a):
    from playwright.async_api import async_playwright
    url = a.url if a.url.endswith('/') else a.url + '/'
    out = Path(a.out) if a.out else None
    if out: out.mkdir(parents=True, exist_ok=True)
    bad = 0
    async with async_playwright() as p:
        for name in a.browsers.split(','):
            b = await (p.chromium.launch(**exe()) if name == 'chromium' else p.firefox.launch(**firefox()))
            for ch in a.chapters:
                answers(f'{url}{ch}/')
                for size, (w, h) in SIZES.items():
                    ctx = await b.new_context(viewport={'width': w, 'height': h})
                    pg = await ctx.new_page()
                    errs = []
                    pg.on('pageerror', lambda e, errs=errs: errs.append(f'page error: {e}'))
                    pg.on('console', lambda m, errs=errs: errs.append(f'console error: {m.text}') if m.type == 'error' and LOAD_FAILED not in m.text else None)
                    missing(pg, errs.append)
                    await pg.goto(f'{url}{ch}/', wait_until='load')
                    await pg.wait_for_timeout(800)
                    if out and name == 'chromium':
                        await pg.screenshot(path=str(out / f'{ch}-{size}.png'), full_page=True)
                    r = await pg.evaluate(PLAY)
                    await ctx.close()
                    tag = f'{ch} {name} {size}'
                    if 'error' in r:
                        errs.append(r['error'])
                    else:
                        if not r['done']: errs.append(f'not saved as done (CHAPTER.number {r["chapter"]}): every question answered right should finish it')
                        if r['unanswered']: errs.append(f'{r["unanswered"]} question(s) could not be answered')
                        if not r['qs']: errs.append('no questions (LAB.quiz)')
                        if r['wide']: errs.append('the page is wider than the screen (it scrolls sideways)')
                        print(f'{tag}: {r["pressed"]} buttons, {r["slid"]} sliders, {r["qs"]} questions, goals {r["reached"]}/{r["goals"]} reached by the robot')
                    for e in errs: print(f'  {tag}: {e}')
                    bad += bool(errs)
            await b.close()
    print('ok' if not bad else f'{bad} run(s) with errors')
    return 1 if bad else 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('url', help='the book, e.g. http://localhost:8765/<book>/')
    ap.add_argument('chapters', nargs='+', help='lab chapter folders, e.g. ch03')
    ap.add_argument('--out', help='folder for the screenshots')
    ap.add_argument('--browsers', default='chromium,firefox')
    sys.exit(asyncio.run(run(ap.parse_args())))
