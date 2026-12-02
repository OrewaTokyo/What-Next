// Unit tests for the "Triple Sync is due" reminder time (js/features/sync-due-math.js).
// Run: node tests/unit/sync-due.test.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "../..");
const ctx = { console, Date, Math, Number, String, Array, Set, Map, JSON, Object }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/features/sync-due-math.js"), "utf8"), ctx, { filename: "sync-due-math" });
const g = n => vm.runInContext(n, ctx);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want))); };
const at = (d, h, m) => new Date(2026, 11, d, h, m || 0).getTime();   // December 2026, local time
const show = ms => { const d = new Date(ms); return d.getDate() + " " + d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0"); };
const sdAt = (last, hours, now) => show(g("sdAt")(last, hours, now));

eq("a sync 3 hours old reminds at the three hour mark", sdAt(at(2, 10), 3, at(2, 10, 30)), "2 13:00");
eq("an overdue sync reminds in 15 minutes", sdAt(at(1, 9), 3, at(2, 14)), "2 14:15");
eq("an evening time waits for the next morning at 9:00", sdAt(at(2, 20, 30), 3, at(2, 20, 40)), "3 9:00");
eq("22:00 exactly is already night", sdAt(at(2, 19), 3, at(2, 19, 5)), "3 9:00");
eq("21:59 is still fine", sdAt(at(2, 18, 59), 3, at(2, 19)), "2 21:59");
eq("a small-hours time waits for 9:00 the same day", sdAt(at(2, 0, 10), 3, at(2, 0, 20)), "2 9:00");
eq("8:00 exactly is fine", sdAt(at(2, 5), 3, at(2, 5, 5)), "2 8:00");
eq("a bad number of hours counts as one", [sdAt(at(2, 10), 0, at(2, 10, 1)), sdAt(at(2, 10), NaN, at(2, 10, 1))], ["2 11:00", "2 11:00"]);
eq("24 hours later, same time next day", sdAt(at(2, 12), 24, at(2, 12, 5)), "3 12:00");
eq("the reminder is never in the past", g("sdAt")(at(1, 1), 1, at(5, 12)) >= at(5, 12), true);

const cfg = (o) => Object.assign({ auto: true, autoHours: 6, dueRemind: true }, o);
const mem = d => ({ last_run: at(d, 10) });
eq("automatic sync off: no reminder", g("sdPlan")(cfg({ auto: false }), [mem(2), mem(2)], at(2, 11)), null);
eq("reminder switched off: no reminder", g("sdPlan")(cfg({ dueRemind: false }), [mem(2)], at(2, 11)), null);
eq("an old setting without that option still reminds", g("sdPlan")({ auto: true, autoHours: 6 }, [mem(2)], at(2, 11)) !== null, true);
eq("never synced: no reminder (the first sync is by hand)", g("sdPlan")(cfg(), [{}, {}], at(2, 11)), null);
eq("no settings or no memory: no reminder", [g("sdPlan")(null, [mem(2)], 0), g("sdPlan")(cfg(), null, 0), g("sdPlan")(cfg(), [], 0)], [null, null, null]);
eq("it follows the oldest of anime and manga", show(g("sdPlan")(cfg(), [{ last_run: at(2, 8) }, { last_run: at(2, 10) }], at(2, 8, 5)).at), "2 14:00");
eq("only the kind that has run counts", show(g("sdPlan")(cfg(), [{}, { last_run: at(2, 10) }], at(2, 10, 5)).at), "2 16:00");
eq("no hours chosen: three hours", show(g("sdPlan")({ auto: true }, [mem(2)], at(2, 10, 5)).at), "2 13:00");
eq("the text says hour or hours", [g("sdBody")(1).includes("every 1 hour)"), g("sdBody")(6).includes("every 6 hours)")], [true, true]);
eq("the reminder's id is above every release reminder id", g("SD_ID") > ((500000 - 1) * 1000 + 998) * 3 + 2, true);
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
