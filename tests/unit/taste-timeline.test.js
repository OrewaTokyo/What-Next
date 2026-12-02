// Unit tests for "Your taste over the years" (js/features/taste-timeline-math.js).
// Run: node tests/unit/taste-timeline.test.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "../..");
const ctx = { console, Date, Math, Number, String, Array, Set, Map, JSON, Object }; vm.createContext(ctx);
for(const f of ["taste-math", "taste-timeline-math"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "js/features/" + f + ".js"), "utf8"), ctx, { filename: f });
const g = n => vm.runInContext(n, ctx);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want))); };
const yes = (name, cond) => eq(name, !!cond, true);

const tags = names => names.map(name => ({ name, rank: 80, isMediaSpoiler: false }));
const ref = Array.from({ length: 100 }, (_, i) => ({ genres: [], tags: tags([i % 5 === 0 ? "Isekai" : i % 2 === 0 ? "School" : "Tragedy"]) }));
let nextId = 1;
const entry = (year, theme, o) => Object.assign({ status: "COMPLETED", score: 70, completedAt: { year }, media: { id: nextId++, isAdult: false, title: { romaji: "T" }, genres: [], tags: tags([theme]) } }, o || {});
const year = (y, theme, n, o) => Array.from({ length: n }, () => entry(y, theme, o));
const build = list => g("ttBuild")(list, ref, "anime");

// ---- a timeline
const list = [].concat(year(2021, "Isekai", 6), year(2022, "Isekai", 5), year(2023, "School", 6), year(2024, "Tragedy", 6));
const r = build(list);
eq("a timeline is made when there are two or more years", [r.ready, r.rows.length], [true, 4]);
eq("newest year first", r.rows.map(x => x.year), [2024, 2023, 2022, 2021]);
eq("each year says how many were finished", r.rows.map(x => x.n), [6, 6, 5, 6]);
eq("each year's standout theme is the one you watched most that year", r.rows.map(x => x.themes[0] && x.themes[0].name), ["Tragedy", "School", "Isekai", "Isekai"]);
yes("a theme is only listed when it is clearly above the average fan", r.rows.every(x => x.themes.every(t => t.lift >= 1.3)));
eq("at most three themes a year", build(year(2022, "Isekai", 6).concat(year(2023, "Isekai", 6))).rows.every(x => x.themes.length <= 3), true);
eq("what rose and what faded between the first and the latest year", [r.rising, r.fading, r.from, r.to], [["Tragedy"], ["Isekai"], 2021, 2024]);
eq("no change when the first and last year are alike", (() => { const x = build(year(2021, "Isekai", 6).concat(year(2022, "Isekai", 6))); return [x.rising, x.fading]; })(), [[], []]);

// ---- when there is not enough
eq("one year is not a timeline", [build(year(2023, "Isekai", 10)).ready, build(year(2023, "Isekai", 10)).years], [false, 1]);
eq("years with fewer than four titles get no row", build(year(2021, "Isekai", 3).concat(year(2022, "Isekai", 6), year(2023, "School", 6))).rows.map(x => x.year), [2023, 2022]);
eq("only one year with enough titles is not a timeline", build(year(2021, "Isekai", 3).concat(year(2022, "Isekai", 6))).ready, false);
eq("plan-to-watch, dropped and unfinished titles are not counted", build(year(2021, "Isekai", 6).concat(year(2022, "Isekai", 6), year(2023, "School", 9, { status: "PLANNING" }), year(2023, "School", 9, { status: "DROPPED" }), year(2023, "School", 9, { status: "CURRENT" }))).rows.map(x => x.year), [2022, 2021]);
eq("titles with no finish year are ignored", build(year(2021, "Isekai", 6).concat(year(2022, "Isekai", 6), Array.from({ length: 20 }, () => entry(null, "School")))).rows.length, 2);
eq("a rewatch counts", build(year(2021, "Isekai", 6).concat(year(2022, "Isekai", 6, { status: "REPEATING" }))).rows.length, 2);
eq("empty and null lists", [build([]).ready, build(null).ready, build([null, {}]).ready], [false, false, false]);
eq("only the latest eight years are shown", (() => { let l = []; for(let y = 2010; y <= 2024; y++) l = l.concat(year(y, "Isekai", 5)); const x = build(l); return [x.rows.length, x.rows[0].year, x.rows[7].year, x.from]; })(), [8, 2024, 2017, 2017]);

// ---- scores and the best title
{
  const a = year(2022, "Isekai", 6), b = year(2023, "Isekai", 6);
  a[0].score = 95; a[1].score = 100; a[1].media.isAdult = true; a[2].score = 0;
  const x = build(a.concat(b)), row = x.rows.find(q => q.year === 2022);
  eq("the best title of the year is the highest scored one", row.best.id, a[0].media.id);
  eq("an 18+ title counts in the average but is never named as the best", [row.best.isAdult, row.mean.toFixed(2)], [false, ((95 + 100 + 70 * 3) / 5 / 10).toFixed(2)]);
  eq("a year with nothing scored has no best and no average", (() => { const c = year(2022, "Isekai", 6, { score: 0 }).concat(year(2023, "Isekai", 6, { score: 0 })); const y = build(c).rows[0]; return [y.best, y.mean]; })(), [null, null]);
}
eq("the same answer every time", JSON.stringify(build(list)) === JSON.stringify(build(list)), true);
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
