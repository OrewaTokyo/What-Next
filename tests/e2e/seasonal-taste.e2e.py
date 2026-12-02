# Seasonal chart: the "For my taste" sort reads your taste once, ranks shows by how well their themes suit you, and shows a fit chip.
from harness import *
R = []
def check(n, c, d=""): R.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" :: " + str(d)) if d and not c else ""))
def titles(page): return page.evaluate("[...document.querySelectorAll('#szList .szcard b')].map(b => b.textContent)")
def main(page, out):
    t = lambda sel: page.inner_text(sel)
    page.evaluate("showTab('seasonal')"); page.wait_for_selector("#szList .szcard"); page.wait_for_function("document.querySelector('#szCount').textContent === '5 titles'")
    check("no fit chips before you ask for them", "% fit" not in t("#szList"))
    page.click("#szSort"); page.wait_for_selector(".dsheet")
    check("the sort sheet offers For my taste", "For my taste" in t(".dsheet"))
    page.click('.dsheet .dopt:has-text("For my taste")')
    page.wait_for_function("document.querySelectorAll('#szList .szfit').length > 0", timeout=20000)
    check("every show gets a fit chip", page.locator("#szList .szfit").count() == 5, page.locator("#szList .szfit").count())
    fits = page.evaluate("[...document.querySelectorAll('#szList .szcard')].map(c => [c.querySelector('b').textContent, parseInt(c.querySelector('.szfit').textContent)])")
    byname = dict(fits)
    check("a show with a theme you love (Isekai) fits better than a School one", byname["Charlie Season"] > byname["Alpha Season"], byname)
    tv = [n for n in titles(page) if n in ("Alpha Season", "Bravo Season", "Charlie Season")]
    check("within TV the best fit is first", tv[0] == "Charlie Season", tv)
    check("the sort button says For my taste and the count line is clean", "For my taste" in t("#szSort") and "Reading" not in t("#szCount") and "Finish and rate" not in t("#szCount"), t("#szCount"))
    page.click("#szSort"); page.click('.dsheet .dopt:has-text("Popularity")'); page.wait_for_timeout(200)
    check("back to popularity: the order is the popular one again", titles(page)[:3] == ["Alpha Season", "Bravo Season", "Charlie Season"], titles(page))
    check("the fit chips stay once your taste is known", page.locator("#szList .szfit").count() == 5)
    # a chart saved before shows carried their themes is not used (it could not be ranked): it is loaded again
    page.evaluate("sz.cache.clear(); cacheSet('card', 'season_2025-WINTER', [{ id: 1, type: 'ANIME', format: 'TV', status: 'FINISHED', title: { romaji: 'Old saved chart', english: null }, coverImage: { large: '' }, popularity: 1, mediaListEntry: null }]); sz.year = 2025; sz.season = 'WINTER'; szLoad(); true")
    page.wait_for_function("document.querySelectorAll('#szList .szcard').length === 5", timeout=15000)
    check("an old saved chart without themes is replaced by a fresh one", "Old saved chart" not in t("#szList") and "Alpha Season" in t("#szList"), titles(page))
out = run(main)
real = [c for c in out["console"] if "Failed to load resource" not in c[1]]
check("no console errors", not real and not out["errors"], (real[:2], out["errors"][:2]))
print("%d checks, %d failed" % (len(R), R.count(False)))
import sys; sys.exit(1 if False in R else 0)
