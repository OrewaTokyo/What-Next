// Unit tests for the Backlog planner (js/features/backlog-math.js).
// Run: node tests/unit/backlog.test.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "../..");
const ctx = { console, Date, Math, Number, String, Array, Set, Map, JSON, Object }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/features/backlog-math.js"), "utf8"), ctx, { filename: "backlog-math" });
const g = n => vm.runInContext(n, ctx);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want))); };

const NOW = new Date(2026, 11, 2, 10, 0).getTime();   // 2 December 2026, 10:00 local
const day = (n) => { const d = new Date(NOW); d.setDate(d.getDate() - n); return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }; };
const media = (id, o) => Object.assign({ id, isAdult: false, status: "FINISHED", episodes: 12, duration: 24, chapters: null, title: { romaji: "T" + id } }, o || {});
const plan = (id, o, p) => ({ status: "PLANNING", priority: p || 0, completedAt: { year: null, month: null, day: null }, media: media(id, o) });
const done = (id, ago, o) => ({ status: "COMPLETED", priority: 0, completedAt: day(ago), media: media(id, o) });
const show = ms => { const d = new Date(ms); return d.getMonth() + 1 + "/" + d.getDate() + " " + d.getHours(); };

// ---- lengths
eq("an anime is episodes times minutes", g("blMinutes")(media(1), "anime"), 288);
eq("an unknown episode length counts as 24 minutes", g("blMinutes")(media(1, { duration: null, episodes: 10 }), "anime"), 240);
eq("an anime with no episode total has no length", [g("blMinutes")(media(1, { episodes: null }), "anime"), g("blMinutes")(media(1, { episodes: 0 }), "anime")], [null, null]);
eq("manga is chapters times 6 minutes", g("blMinutes")(media(1, { chapters: 50 }), "manga"), 300);
eq("a manga with no chapter total has no length", g("blMinutes")(media(1, { chapters: null }), "manga"), null);
eq("no media: no length", g("blMinutes")(null, "anime"), null);

// ---- your pace: what you finished in the last 90 days, per day
eq("pace is the minutes finished in 90 days divided by 90", g("blPace")([done(1, 10), done(2, 80)], [], NOW), Math.round(576 / 90));
eq("something finished 100 days ago is not counted", g("blPace")([done(1, 100)], [], NOW), 0);
eq("manga counts too", g("blPace")([done(1, 5, { episodes: 0 })], [done(2, 5, { chapters: 90 })], NOW), 6);
eq("a finish with no day is skipped, plan-to-watch is ignored", g("blPace")([{ status: "COMPLETED", completedAt: { year: 2026, month: 11, day: null }, media: media(1) }, plan(2)], [], NOW), 0);
eq("a title of unknown length adds nothing", g("blPace")([done(1, 5, { episodes: null })], [], NOW), 0);
eq("nothing at all", [g("blPace")([], [], NOW), g("blPace")(null, null, NOW)], [0, 0]);

// ---- the backlog
const anime = [plan(1), plan(2, { episodes: 24, duration: 20 }, 5), plan(3, { episodes: null, status: "RELEASING" }), plan(4, { status: "NOT_YET_RELEASED" }), plan(5, { status: "CANCELLED" }), done(6, 3), null, { status: "PLANNING" }];
const manga = [plan(11, { episodes: null, chapters: 50 }, 3), plan(12, { episodes: null, chapters: null, status: "RELEASING" })];
const r = g("blBuild")(anime, manga, NOW);
eq("only released plan-to-watch and plan-to-read titles are in it", r.items.map(x => x.m.id), [1, 2, 3, 11, 12]);
eq("titles with no known length are counted separately", r.unknown, 2);
eq("anime totals", [r.anime.n, r.anime.episodes, r.anime.minutes], [3, 36, 288 + 480]);
eq("manga totals", [r.manga.n, r.manga.chapters, r.manga.minutes], [2, 50, 300]);
eq("the total adds both", r.total, 288 + 480 + 300);
eq("pace comes from what you finished lately", [r.paceKnown, r.pace, r.paceUsed], [true, Math.round(288 / 90), Math.round(288 / 90)]);
{ const x = g("blBuild")([plan(1)], [], NOW); eq("nothing finished lately: 60 minutes a day is used", [x.paceKnown, x.pace, x.paceUsed], [false, 0, 60]); }
eq("empty lists", [g("blBuild")([], [], NOW).items.length, g("blBuild")(null, null, NOW).total], [0, 0]);

// ---- when you would be done
eq("120 minutes at 60 a day is two days from today (noon)", show(g("blDone")(NOW, 120, 60)), "12/4 12");
eq("121 minutes at 60 a day rounds up to three days", show(g("blDone")(NOW, 121, 60)), "12/5 12");
eq("nothing to do is today", show(g("blDone")(NOW, 0, 60)), "12/2 12");
eq("a pace of 0 counts as 1 minute a day, not forever", Number.isFinite(g("blDone")(NOW, 10, 0)), true);
eq("a long backlog crosses into next year", new Date(g("blDone")(NOW, 60 * 40, 60)).getFullYear(), 2027);

// ---- the queue
{
  const items = g("blBuild")([plan(1), plan(2, { episodes: 24, duration: 20 }, 5), plan(3, { episodes: null }), plan(4, { episodes: 6 }, 5)], [plan(11, { episodes: null, chapters: 50 }, 3)], NOW).items;
  const byP = g("blQueue")(items, "PRIORITY", 60, NOW);
  eq("by priority: highest first, shorter first among equals, unknown length last", byP.map(x => x.m.id), [4, 2, 11, 1, 3]);
  eq("each title has the day it would be done (running total of minutes), unknown ones none", byP.map(x => x.done === null ? null : show(x.done)), [144, 144 + 480, 144 + 480 + 300, 144 + 480 + 300 + 288].map(m => show(g("blDone")(NOW, m, 60))).concat([null]));
  const sh = g("blQueue")(items, "SHORT", 60, NOW);
  eq("shortest first", sh.map(x => x.m.id), [4, 1, 11, 2, 3]);
  eq("days only grow down the queue", sh.filter(x => x.done).every((x, i, a) => i === 0 || x.done >= a[i - 1].done), true);
  eq("the same order every time", JSON.stringify(g("blQueue")(items, "PRIORITY", 60, NOW)) === JSON.stringify(byP), true);
  eq("a faster pace is an earlier last day", g("blQueue")(items, "SHORT", 120, NOW)[3].done < sh[3].done, true);
  eq("equal length and priority: the lower id first", g("blQueue")([{ m: { id: 9 }, minutes: 60, priority: 0 }, { m: { id: 3 }, minutes: 60, priority: 0 }], "SHORT", 60, NOW).map(x => x.m.id), [3, 9]);
}
eq("hours are written short", [g("blHours")(150), g("blHours")(60), g("blHours")(6), g("blHours")(1200), g("blHours")(0)], ["2.5", "1", "0.1", "20", "0"]);
eq("days round up", [g("blDays")(121, 60), g("blDays")(120, 60), g("blDays")(0, 60)], [3, 2, 0]);
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
