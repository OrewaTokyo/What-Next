# Your taste over the years: a card in the taste report, from the list the report already read (no extra AniList request).
import harness
from harness import *
R = []
def check(n, c, d=""): R.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" :: " + str(d)) if d and not c else ""))
def main(page, out):
    t = lambda sel: page.inner_text(sel)
    page.click('#tabs [data-v="profile"]'); page.wait_for_selector("#tasteBtn", state="visible", timeout=8000)
    page.click("#tasteBtn"); page.wait_for_selector("#tzBody .tzhero", timeout=15000)
    page.wait_for_timeout(500)
    check("with no finish years in the list, the card explains what it needs", "A timeline appears once you have finished at least 4" in t("#tzBody"), t("#tzBody")[-300:])
    reqs = len(harness.TASTEREQ)
    # give the finished titles finish years (2021 to 2024) and draw the report again
    page.evaluate("""(() => { let i = 0; for(const e of tz.entries.anime){ if(e.status === 'COMPLETED' || e.status === 'REPEATING'){ e.completedAt = { year: 2021 + (i++ % 4) }; } } tzRender(tz.cache.anime); return true; })()""")
    page.wait_for_selector("#tzBody .ttrow", timeout=8000)
    check("the card shows a row for each year, newest first", page.eval_on_selector_all("#tzBody .ttyear", "e => e.map(x => x.textContent)") == ["2024", "2023", "2022", "2021"], page.eval_on_selector_all("#tzBody .ttyear", "e => e.map(x => x.textContent)"))
    check("each row says how many were finished and the average", all(" finished" in x for x in page.eval_on_selector_all("#tzBody .ttn", "e => e.map(x => x.textContent)")))
    check("each row has theme chips and a best title", page.locator("#tzBody .ttrow .tzchips").count() == 4 and page.locator("#tzBody .ttbest").count() >= 1)
    check("it sits before Compare with a friend", page.evaluate("(() => { const h = [...document.querySelectorAll('#tzBody h3')].map(x => x.textContent); return h.indexOf('Your taste over the years') >= 0 && h.indexOf('Your taste over the years') < h.indexOf('Compare with a friend'); })()"))
    check("drawing it asked AniList for nothing more", len(harness.TASTEREQ) == reqs, (reqs, len(harness.TASTEREQ)))
    page.click("#tzBody .ttbest >> nth=0"); page.wait_for_selector("#overlays .mposter", timeout=8000)
    check("a best title opens its page", page.locator("#overlays .mposter").count() == 1)
out = run(main)
real = [c for c in out["console"] if "Failed to load resource" not in c[1]]
check("no console errors", not real and not out["errors"], (real[:2], out["errors"][:2]))
print("%d checks, %d failed" % (len(R), R.count(False)))
import sys; sys.exit(1 if False in R else 0)
