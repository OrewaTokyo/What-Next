// Unit tests for Pick for two (js/features/pair-math.js): what two people could watch or read together.
// Run: node tests/unit/pair.test.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "../..");
const ctx = { console, Date, Math, Number, String, Array, Set, Map, JSON, Object }; vm.createContext(ctx);
for(const f of ["taste-math", "taste-match-math", "pair-math"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "js/features/" + f + ".js"), "utf8"), ctx, { filename: f });
const g = n => vm.runInContext(n, ctx);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want))); };
const yes = (name, cond) => eq(name, !!cond, true);

const tags = names => names.map(name => ({ name, rank: 80, isMediaSpoiler: false }));
const ref = Array.from({ length: 100 }, (_, i) => ({ genres: [], tags: tags([i % 5 === 0 ? "Isekai" : i % 2 === 0 ? "School" : "Tragedy"]) }));
const entry = (id, theme, status, o) => Object.assign({ status: status || "COMPLETED", score: 80, media: { id, isAdult: false, status: "FINISHED", title: { romaji: "T" + id }, genres: [], tags: tags([theme]), averageScore: 70, coverImage: { large: "" } } }, o || {});
const seen = (theme, n, from) => Array.from({ length: n }, (_, i) => entry((from || 0) + i + 1, theme));   // titles already watched: they decide the taste
const plan = (id, theme, o) => entry(id, theme, "PLANNING", o);
const build = (a, b) => g("pairBuild")(a, b, ref, "anime");
const ids = l => l.map(x => x.m.id);

// two people who both love Isekai, with different plan lists
const me = seen("Isekai", 12).concat([plan(101, "Isekai"), plan(102, "Isekai"), plan(103, "School"), plan(110, "Isekai")]);
const they = seen("Isekai", 12, 500).concat([plan(101, "Isekai"), plan(104, "Isekai"), plan(105, "School"), plan(110, "Isekai", { status: "COMPLETED" })]);
const r = build(me, they);
eq("it is ready when both have enough", r.ready, true);
eq("what is on both plan lists is its own group", ids(r.both), [101]);
eq("what only I plan is listed (not what they have already finished)", ids(r.mineOnly).sort(), [102, 103]);
eq("what only they plan is listed", ids(r.theirsOnly).sort(), [104, 105]);
eq("a title on both lists comes first in the ranking", r.ranked[0].m.id, 101);
eq("the ranking says where each title came from", [r.ranked[0].from, r.ranked.every(x => ["both", "you", "they"].includes(x.from)), r.ranked.length], ["both", true, 5]);
eq("the counts are given", r.counts, { both: 1, mine: 2, theirs: 2 });

// taste decides within a group: both love Isekai, so an Isekai title beats a School one
eq("the better fit for both ranks higher", r.ranked.filter(x => x.from !== "both").map(x => x.m.id).slice(0, 2).every(id => id === 102 || id === 104), true);
yes("a title that suits both has a high fit for each", r.ranked[0].you > 50 && r.ranked[0].they > 50);
{
  // one loves Isekai, the other loves School: a title only one would like loses to one that is in between
  const a = seen("Isekai", 12).concat([plan(201, "Isekai"), plan(202, "School")]);
  const b = seen("School", 12, 500).concat([plan(203, "Isekai"), plan(204, "School")]);
  const x = build(a, b);
  yes("each person's own taste shows in the percentages", x.mineOnly.find(t => t.m.id === 201).you > x.mineOnly.find(t => t.m.id === 201).they);
  eq("together: a title both like beats one only one of you loves", g("pairTogether")(0.5, 0.5) > g("pairTogether")(1, 0), true);
  eq("together: one person disliking it outweighs the other loving it", g("pairTogether")(1, -1) < g("pairTogether")(0, 0), true);
  eq("together: equal liking is that liking", g("pairTogether")(1, 1), 1);
}

// who is left out
{
  const a = me.concat([plan(301, "Isekai", { media: { id: 301, isAdult: true, status: "FINISHED", title: { romaji: "A" }, genres: [], tags: tags(["Isekai"]), coverImage: { large: "" } } }),
                       plan(302, "Isekai", { media: { id: 302, isAdult: false, status: "NOT_YET_RELEASED", title: { romaji: "B" }, genres: [], tags: tags(["Isekai"]), coverImage: { large: "" } } }),
                       plan(303, "Isekai", { media: { id: 303, isAdult: false, status: "CANCELLED", title: { romaji: "C" }, genres: [], tags: tags(["Isekai"]), coverImage: { large: "" } } })]);
  const x = build(a, they), all = ids(x.mineOnly);
  yes("adult titles are never suggested", !all.includes(301));
  yes("titles that are not out yet or were cancelled are never suggested", !all.includes(302) && !all.includes(303));
  const b = they.concat([entry(102, "Isekai", "CURRENT"), entry(103, "School", "DROPPED")]);
  const y = build(me, b);
  yes("what they are already watching or have dropped is left out", !ids(y.mineOnly).includes(102) && !ids(y.mineOnly).includes(103));
}

// not enough taste
eq("me with too few titles", [build(seen("Isekai", 4).concat([plan(1, "Isekai")]), they).ready, build(seen("Isekai", 4), they).who], [false, "you"]);
eq("them with too few titles", [build(me, seen("Isekai", 3)).ready, build(me, seen("Isekai", 3)).who], [false, "them"]);
eq("plan-to-watch titles do not count as taste", build(Array.from({ length: 20 }, (_, i) => plan(i + 1, "Isekai")), they).who, "you");
// nothing to pick
{
  const x = build(seen("Isekai", 12), seen("Isekai", 12, 500));
  eq("no plan lists at all: ready, with nothing to pick", [x.ready, x.ranked.length, x.counts], [true, 0, { both: 0, mine: 0, theirs: 0 }]);
}
eq("a null entry or one without media is ignored", build(me.concat([null, { status: "PLANNING" }]), they.concat([undefined])).ready, true);
eq("the same answer every time", JSON.stringify(build(me, they)) === JSON.stringify(build(me, they)), true);
eq("swapping the two people swaps the two groups", [ids(build(they, me).mineOnly).sort(), ids(build(they, me).theirsOnly).sort()], [[104, 105], [102, 103]]);
eq("at most five titles per group and eight in the ranking", (() => { const many = seen("Isekai", 12).concat(Array.from({ length: 20 }, (_, i) => plan(600 + i, "Isekai"))); const x = build(many, they); return [x.mineOnly.length, x.ranked.length]; })(), [5, 8]);
eq("the percentage is 50 for an average fan and goes up with a better fit", [g("pairPct")(0), g("pairPct")(1) > 80, g("pairPct")(-1) < 20], [50, true, true]);
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
