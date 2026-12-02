// Unit tests for Year in Review: the numbers (js/features/yir-math.js) and the picture layout (js/features/yir-card.js).
// Run: node tests/unit/yir.test.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "../..");
const ctx = { console, Date, Math, Number, String, Array, Set, Map, JSON, Object, tt: m => (m.title && (m.title.english || m.title.romaji)) || "?" }; vm.createContext(ctx);
for(const f of ["taste-card", "yir-math", "yir-card"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "js/features/" + f + ".js"), "utf8"), ctx, { filename: f });
const g = n => vm.runInContext(n, ctx);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want))); };
const yes = (name, cond) => eq(name, !!cond, true);

const media = (id, o) => Object.assign({ id, isAdult: false, format: "TV", episodes: 12, duration: 24, chapters: null, genres: ["Fantasy"], title: { english: "T" + id, romaji: "R" + id }, coverImage: { large: "https://img/" + id }, studios: { nodes: [{ name: "Studio A" }] } }, o || {});
const entry = (id, y, m, d, o) => Object.assign({ status: "COMPLETED", score: 80, progress: 12, completedAt: { year: y, month: m, day: d }, startedAt: { year: y, month: 1, day: 1 }, media: media(id) }, o || {});
const none = { year: null, month: null, day: null };

// ---- which year to show
eq("a normal month shows this year first", g("yirYears")(new Date(2026, 11, 1)), [2026, 2025]);
eq("January shows the year that just ended first", g("yirYears")(new Date(2027, 0, 5)), [2026, 2025]);

// ---- counting
const anime = [entry(1, 2026, 1, 10), entry(2, 2026, 3, 5, { score: 100 }), entry(3, 2026, 3, 20, { score: 0 }), entry(4, 2025, 12, 31), entry(5, 2026, 6, 1, { status: "CURRENT", completedAt: none }), entry(6, 2026, 12, 24, { status: "PLANNING", completedAt: none })];
const manga = [entry(11, 2026, 4, 2, { media: media(11, { format: "MANGA", episodes: null, duration: null, chapters: 50, genres: ["Drama"] }) }), entry(12, 2024, 4, 2)];
const r = g("yirBuild")(anime, manga, 2026);
eq("only titles finished in the year count", [r.ready, r.titles, r.anime.n, r.manga.n], [true, 4, 3, 1]);
eq("hours add up the runtime of finished anime", [r.anime.minutes, r.anime.hours, r.anime.eps], [3 * 12 * 24, Math.round(3 * 12 * 24 / 60), 36]);
eq("manga chapters add up", r.manga.chapters, 50);
eq("the average ignores unscored titles (80, 100 and 80 out of 100)", r.mean.toFixed(2), "8.67");
eq("months are counted", [r.months[0], r.months[2], r.months[3], r.busiest.label, r.busiest.n], [1, 2, 1, "Mar", 2]);
eq("genres are ranked with shares", r.genres.map(x => [x.name, x.n, x.pct]), [["Fantasy", 3, 75], ["Drama", 1, 25]]);
eq("the best of the year is by score, highest first", r.top.map(t => [t.m.id, t.score]), [[2, 10], [1, 8], [11, 8]]);
eq("first and last finish of the year", [r.first.id, r.last.id], [1, 11]);
eq("a title started in the year counts as started, even unfinished", r.started >= 4, true);
eq("the studio with the most finished titles", r.studios[0], { name: "Studio A", n: 3 });

// ---- an empty year, and unknown lengths
eq("a year with nothing finished is not ready", g("yirBuild")(anime, manga, 2023).ready, false);
eq("empty lists are fine", g("yirBuild")([], [], 2026).ready, false);
eq("null lists are fine", g("yirBuild")(null, undefined, 2026).ready, false);
{
  const noLen = [entry(1, 2026, 5, 5, { media: media(1, { duration: null, episodes: 10 }) })], x = g("yirBuild")(noLen, [], 2026);
  eq("an unknown episode length counts as 24 minutes and says so", [x.anime.minutes, x.anime.guessed], [240, 1]);
}
{
  const adult = [entry(1, 2026, 5, 5, { media: media(1, { isAdult: true, genres: ["Hentai", "Comedy"] }), score: 100 }), entry(2, 2026, 6, 5, { score: 70 })], x = g("yirBuild")(adult, [], 2026);
  eq("adult titles count in the numbers", x.titles, 2);
  yes("but never appear as covers", x.top.every(t => !t.m.isAdult) && x.top.length === 1);
  eq("and their genre is never named on a picture", x.genres.map(q => q.name), ["Comedy", "Fantasy"]);
}
eq("one finished title: no 'last' line", (() => { const x = g("yirBuild")([entry(1, 2026, 5, 5)], [], 2026); return [x.first.id, x.last]; })(), [1, null]);
eq("completions on the same day keep a stable order", (() => { const x = g("yirBuild")([entry(9, 2026, 5, 5), entry(3, 2026, 5, 5)], [], 2026); return [x.first.id, x.last.id]; })(), [3, 9]);

// ---- the text that goes with the picture
{
  const t = g("yirText")(r, "Kai");
  yes("the text names the person and the year", t.startsWith("Kai's 2026 in anime and manga"));
  yes("the text has the totals", t.includes("4 titles finished") && t.includes("manga chapters"));
  eq("no text for an empty year", g("yirText")(g("yirBuild")([], [], 2026), "Kai"), "");
}

// ---- the picture layout
const measure = (s, size) => String(s).length * size * 0.55;
const plan = g("ycPlan")(r, { name: "Kai", avatar: "https://img/a" }, { measure, acc: "#8B7CFF" });
eq("the picture is 1080 wide and has a height", [plan.w, plan.h > 1000], [1080, true]);
yes("the first command is the background and it covers the whole picture", plan.cmds[0].t === "rect" && plan.cmds[0].h === plan.h && plan.cmds[0].w === 1080);
yes("nothing is drawn outside the picture", plan.cmds.every(c => c.t === "text" ? c.y <= plan.h && c.y >= 0 : c.x >= 0 && c.y >= 0 && c.x + c.w <= 1080 && c.y + c.h <= plan.h));
yes("the year and the totals are written", plan.cmds.some(c => c.t === "text" && c.s === "2026") && plan.cmds.some(c => c.t === "text" && c.s === "titles finished"));
yes("covers to load: the avatar and the best titles", plan.urls.includes("https://img/a") && plan.urls.includes("https://img/2") && plan.urls.length === 4);
yes("every text fits the width it was given", plan.cmds.filter(c => c.t === "text" && c.a === "left").every(c => c.x + measure(c.s, c.size) <= 1080));
{
  const small = g("yirBuild")([entry(1, 2026, 5, 5, { score: 0, media: media(1, { genres: [] }) })], [], 2026), p2 = g("ycPlan")(small, { name: "", avatar: "" }, { measure, acc: "#fff" });
  yes("a thin year still makes a picture (no genres, no covers)", p2.h > 800 && p2.h < plan.h && p2.urls.length === 0);
  yes("the average shows a dash when nothing is scored", p2.cmds.some(c => c.t === "text" && c.s === "–"));
}
eq("the same plan every time", JSON.stringify(g("ycPlan")(r, { name: "Kai", avatar: "" }, { measure, acc: "#fff" })), JSON.stringify(g("ycPlan")(r, { name: "Kai", avatar: "" }, { measure, acc: "#fff" })));
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
