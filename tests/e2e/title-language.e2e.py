# Regression: changing the title language redraws an already-open list, and a list background leaves no tinted band behind the status chips.
import json
from harness import *
R = []
def check(n, c, d=""): R.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" :: " + str(d)) if d and not c else ""))
BG = "data:image/svg+xml;utf8," + "<svg xmlns='http://www.w3.org/2000/svg' width='40' height='80'><rect width='40' height='80' fill='%23d9a441'/></svg>"
def main(page, out):
    page.click('#tabs [data-v="anime"]'); page.wait_for_selector("#listBody .lcard:not(.skel)"); page.wait_for_timeout(500)
    titles = lambda: page.eval_on_selector_all("#listBody .lcard .lt", "e => e.slice(0, 3).map(x => x.textContent)")
    before = titles()
    check("English titles to begin with", before[0] == "English Title 129", before)
    page.evaluate("localStorage.setItem('wn_tlang', 'ROMAJI'); renderList();"); page.wait_for_timeout(300)
    after = titles()
    check("switching to Romaji redraws the cards", after[0] == "Romaji Title 129", after)
    page.evaluate("setApp({ naming: Object.assign(appCfg().naming, { JP: 'NATIVE' }) }); renderList();"); page.wait_for_timeout(300)
    check("a per-country naming choice redraws them too", titles()[0] == "x", titles())
    page.evaluate("localStorage.setItem('wn_lybg', %s); lyBg = localStorage.getItem('wn_lybg'); applyListBg();" % json.dumps(BG)); page.wait_for_timeout(300)
    s = page.evaluate("(() => { const c = getComputedStyle(document.querySelector('#listStatus')); return [c.backgroundColor, c.backdropFilter]; })()")
    check("with a background picture the status chip row has no tint and no blur", s[0] in ("rgba(0, 0, 0, 0)", "transparent") and s[1] == "none", s)
run(main)
print("%d checks, %d failed" % (len(R), R.count(False)))
import sys; sys.exit(1 if False in R else 0)
