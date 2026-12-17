# Year in Review: the entry on Profile, the screen, the year chips, an empty year, and the share sheet (shared with the taste report).
import harness
from harness import *
R = []
def check(n, c, d=""): R.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" :: " + str(d)) if d and not c else ""))
def main(page, out):
    t = lambda sel: page.inner_text(sel)
    y = harness.yir_year()
    page.click('#tabs [data-v="profile"]'); page.wait_for_selector("#yirBtn", state="visible", timeout=8000)
    check("Profile has the entry, named for the year", ("%d in review" % y) in t("#yirTitle"), t("#yirTitle"))
    page.click("#yirBtn"); page.wait_for_selector("#yirBody .yirhero", timeout=15000)
    check("the screen opens on the right year", t("#yirBody .yiryear") == str(y), t("#yirBody .yiryear"))
    check("there are two year chips and the first is selected", page.locator("#yirYears .chip").count() == 2 and page.get_attribute("#yirYears .chip", "aria-pressed") == "true")
    check("it counts the titles finished that year (24 anime and 5 manga)", "29 titles finished" in t("#yirBody"), t("#yirBody .yirhero"))
    check("hours, chapters and average score are shown", "Hours of anime" in t("#yirBody") and "Chapters read" in t("#yirBody") and "Average score" in t("#yirBody"))
    check("hours are 24 anime x 12 episodes x 24 minutes = 115", "~115" in t("#yirBody .pfstats"), t("#yirBody .pfstats"))
    check("genres, months and best of the year are there", "Top genres" in t("#yirBody") and page.locator("#yirBody .yirmcol").count() == 12 and page.locator("#yirBody .tzt").count() == 3)
    page.evaluate("window.__shared = null; navigator.canShare = () => true; navigator.share = async d => { window.__shared = { text: d.text, files: (d.files || []).map(f => f.name) }; }; true")
    page.click('#yirBody .go:has-text("Share my year")'); page.wait_for_selector("#tzShare:not([hidden])", timeout=15000)
    check("the share sheet opens on this screen with this title", page.locator("#tzShareImg").is_visible() and t("#tzShareT") == "My %d in review" % y, t("#tzShareT"))
    page.click("#tzShareDo"); page.wait_for_function("window.__shared !== null", timeout=5000)
    sh = page.evaluate("window.__shared")
    check("it shares the picture and a text about the year", sh and len(sh.get("files") or []) == 1 and sh["files"][0] == "what-next-%d.png" % y and ("%d in anime and manga" % y) in sh["text"], sh)
    page.click('#yirYears .chip:nth-child(2)'); page.wait_for_function("document.querySelector('#yirBody .yiryear') && document.querySelector('#yirBody .yiryear').textContent === '%d'" % (y - 1), timeout=8000)
    check("the other year shows its own numbers (6 anime and 1 manga)", "7 titles finished" in t("#yirBody"), t("#yirBody .yirhero"))
    page.click('#yir .back'); check("back returns to Profile", page.locator("#profile").is_visible())
out = run(main)
real = [c for c in out["console"] if "Failed to load resource" not in c[1]]
check("no console errors", not real and not out["errors"], (real[:2], out["errors"][:2]))
print("%d checks, %d failed" % (len(R), R.count(False)))
import sys; sys.exit(1 if False in R else 0)
