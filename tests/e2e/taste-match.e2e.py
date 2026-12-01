# Compare with a friend (taste report): the card, a good match, a bad name, and your own name.
from harness import *
R = []
def check(n, c, d=""): R.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" :: " + str(d)) if d and not c else ""))
def main(page, out):
    t = lambda sel: page.inner_text(sel)
    page.click('#tabs [data-v="profile"]'); page.wait_for_selector("#tasteBtn", state="visible", timeout=8000)
    page.click("#tasteBtn"); page.wait_for_selector("#tzBody .tzhero", timeout=15000)
    check("the report ends with a Compare with a friend card", "Compare with a friend" in t("#tzBody") and page.locator("#tzBody .tmrow input").count() == 1)
    inp, go = page.locator("#tzBody .tmrow input"), page.locator("#tzBody .tmrow .go")
    inp.fill("not a name!"); go.click()
    check("a name that can't be an AniList name is refused with a hint", "letters, numbers and underscores" in t("#tzBody .tmout"), t("#tzBody .tmout"))
    inp.fill("Tester"); go.click()
    check("your own name is refused", "That is you" in t("#tzBody .tmout"), t("#tzBody .tmout"))
    inp.fill("@kai_friend"); go.click(); page.wait_for_selector("#tzBody .tmpct", timeout=15000)
    check("a comparison shows a percentage and a label", page.inner_text("#tzBody .tmpct").endswith("%") and t("#tzBody .tmlab") != "", (t("#tzBody .tmpct"), t("#tzBody .tmlab")))
    check("the friend's name is used in the text", "kai_friend" in t("#tzBody .tmout"), t("#tzBody .tmout"))
    check("a list that is exactly the same is a 100% match", t("#tzBody .tmpct") == "100%", t("#tzBody .tmpct"))
    check("the button works again afterwards", go.is_enabled())
    page.click('#tzKinds [data-v="manga"]'); page.wait_for_selector("#tzBody .tzhero, #tzBody .msg", timeout=15000); page.wait_for_timeout(500)
    check("the Manga report has its own empty card", page.locator("#tzBody .tmout .tmpct").count() == 0)
out = run(main)
real = [c for c in out["console"] if "Failed to load resource" not in c[1]]
check("no console errors", not real and not out["errors"], (real[:2], out["errors"][:2]))
print("%d checks, %d failed" % (len(R), R.count(False)))
import sys; sys.exit(1 if False in R else 0)
