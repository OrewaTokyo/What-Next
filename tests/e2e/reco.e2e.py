# Recommendations on a title's page: left out what is already on your lists, downvoted and 18+ ones; heading follows what you think of the title.
import harness
from harness import *
R = []
def check(n, c, d=""): R.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" :: " + str(d)) if d and not c else ""))
def main(page, out):
    t = lambda sel: page.inner_text(sel)
    mid = harness.DATA["ANIME"][0]["mediaId"]
    page.evaluate("openMedia(%d)" % mid); page.wait_for_selector("#mediaBody .msec, .msec", timeout=15000); page.wait_for_timeout(800)
    heads = page.eval_on_selector_all(".msec h3", "hs => hs.map(h => h.textContent)")
    reco = [h for h in heads if h.startswith("Because you") or h.startswith("More like") or h == "Recommendations"]
    check("there is one recommendations row, named after your entry", len(reco) == 1 and reco[0] != "Recommendations", heads)
    sec = page.locator(".msec", has=page.locator("h3", has_text=reco[0] if reco else "x")).first
    txt = sec.inner_text()
    check("the two good ones are shown", "Reco Show 8001" in txt and "Reco Show 8005" in txt, txt)
    check("the one on your list, the downvoted one and the 18+ one are not", "Reco Show 8002" not in txt and "Reco Show 8004" not in txt and "Reco Show 8003" not in txt, txt)
    check("it says how many were left out because they are on your lists", "1 more is already on your lists" in txt, txt)
    sec.locator("button.relc >> nth=0").click(); page.wait_for_timeout(800)
    check("a recommendation opens its own page", page.evaluate("document.body.innerText.includes('Other title 8001')"))
out = run(main)
real = [c for c in out["console"] if "Failed to load resource" not in c[1]]
check("no console errors", not real and not out["errors"], (real[:2], out["errors"][:2]))
print("%d checks, %d failed" % (len(R), R.count(False)))
import sys; sys.exit(1 if False in R else 0)
