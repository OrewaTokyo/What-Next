# The "Triple Sync is due" phone reminder, with a pretend phone notification plugin: scheduled when automatic sync is on and a sync has run,
# replaced (never doubled), removed when automatic sync is off, and left alone by the release reminders' clean-up.
import harness
from harness import *
R = []
def check(n, c, d=""): R.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" :: " + str(d)) if d and not c else ""))
STUB = """window.__ln = { scheduled: [], cancelled: [], channels: [], pending: [] };
window.Capacitor = { isNativePlatform: () => true, Plugins: {
  App: { addListener: () => {}, exitApp: () => {}, getLaunchUrl: () => Promise.resolve(null) },
  LocalNotifications: {
    checkPermissions: async () => ({ display: 'granted' }), requestPermissions: async () => ({ display: 'granted' }),
    createChannel: async c => { window.__ln.channels.push(c.id); },
    getPending: async () => ({ notifications: window.__ln.pending.map(id => ({ id })) }),
    cancel: async o => { for(const n of o.notifications){ window.__ln.cancelled.push(n.id); window.__ln.pending = window.__ln.pending.filter(i => i !== n.id); } },
    schedule: async o => { for(const n of o.notifications){ window.__ln.scheduled.push(n); window.__ln.pending = window.__ln.pending.filter(i => i !== n.id).concat([n.id]); } },
    addListener: () => {} } } };"""
def main(page, out):
    ln = lambda: page.evaluate("window.__ln")
    page.wait_for_timeout(1500)
    page.evaluate("""(() => { localStorage.setItem('wn_app', JSON.stringify({ advanced: true }));
      localStorage.setItem('wn_ts', JSON.stringify({ auto: true, autoHours: 6, dueRemind: true }));
      localStorage.setItem('wn_ts_state_anime', JSON.stringify({ v: 2, last_run: Date.now() - 3600000, media: {}, ids: {} })); window.__ln.scheduled = []; window.__ln.cancelled = []; return true; })()""")
    page.evaluate("sdGo()"); page.wait_for_timeout(400)
    s = ln()["scheduled"]
    check("one reminder is scheduled", len(s) == 1, s)
    if s:
        n = s[0]; at = page.evaluate("new Date(window.__ln.scheduled[0].schedule.at).getTime() - Date.now()")
        check("it uses the reminder's own id and channel", n["id"] == 2000000001 and n["channelId"] == "wn_sync", n)
        check("it is for later, about 5 hours after the last sync (never at night)", 3600000 < at < 30 * 3600000, at)
        check("the hour is between 8:00 and 21:59", page.evaluate("(h => h >= 8 && h < 22)(new Date(window.__ln.scheduled[0].schedule.at).getHours())"))
        check("the text says what to do", "Open What Next" in n["body"] and "6 hours" in n["body"], n["body"])
    check("the old one is cancelled first, so there is never a double", 2000000001 in ln()["cancelled"], ln()["cancelled"])
    page.evaluate("sdGo()"); page.wait_for_timeout(400)
    check("running again replaces it: still one waiting", ln()["pending"].count(2000000001) == 1 and len(ln()["scheduled"]) == 2, ln())
    page.evaluate("window.__ln.pending = [2000000001, 5, 6]; window.__ln.cancelled = []; true")
    page.evaluate("nfClear(window.Capacitor.Plugins.LocalNotifications)"); page.wait_for_timeout(300)
    check("the release reminders' clean-up leaves the sync reminder alone", sorted(ln()["cancelled"]) == [5, 6], ln()["cancelled"])
    page.evaluate("localStorage.setItem('wn_ts', JSON.stringify({ auto: false, autoHours: 6 })); window.__ln.scheduled = []; window.__ln.cancelled = []; true")
    page.evaluate("sdGo()"); page.wait_for_timeout(400)
    check("automatic sync off: the reminder is removed and none is made", ln()["scheduled"] == [] and 2000000001 in ln()["cancelled"], ln())
    page.evaluate("localStorage.setItem('wn_ts', JSON.stringify({ auto: true, autoHours: 6, dueRemind: false })); window.__ln.scheduled = []; true")
    page.evaluate("sdGo()"); page.wait_for_timeout(400)
    check("the reminder switched off: none is made", ln()["scheduled"] == [], ln()["scheduled"])
    page.evaluate("localStorage.setItem('wn_ts', JSON.stringify({ auto: true, autoHours: 6 })); localStorage.removeItem('wn_ts_state_anime'); window.__ln.scheduled = []; true")
    page.evaluate("sdGo()"); page.wait_for_timeout(400)
    check("never synced yet: no reminder", ln()["scheduled"] == [], ln()["scheduled"])
    page.evaluate("showTab('set-sync')"); page.wait_for_selector("#tsDue", state="attached", timeout=8000)
    check("the settings page has the Remind me switch", page.locator("#tsDue").count() == 1)
out = run(main, init=STUB)
real = [c for c in out["console"] if "Failed to load resource" not in c[1]]
check("no console errors", not real and not out["errors"], (real[:2], out["errors"][:2]))
print("%d checks, %d failed" % (len(R), R.count(False)))
import sys; sys.exit(1 if False in R else 0)
