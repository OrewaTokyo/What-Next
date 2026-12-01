// Unit tests for "Compare with a friend" in the taste report (js/features/taste-match-math.js).
// Run: node tests/unit/taste-match.test.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "../..");
const ctx = { console, Date, Math, Number, String, Array, Set, Map, JSON, Object }; vm.createContext(ctx);
for(const f of ["taste-math", "taste-match-math"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "js/features/" + f + ".js"), "utf8"), ctx, { filename: f });
const g = n => vm.runInContext(n, ctx);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want))); };
const yes = (name, cond) => eq(name, !!cond, true);

const tags = names => names.map(name => ({ name, rank: 80, isMediaSpoiler: false }));
// the average fan: 100 titles, 20% Isekai, 50% School, 30% Tragedy
const ref = Array.from({ length: 100 }, (_, i) => ({ genres: [], tags: tags([i % 5 === 0 ? "Isekai" : i % 2 === 0 ? "School" : "Tragedy"]) }));
const entry = (id, theme, o) => Object.assign({ status: "COMPLETED", score: 70, media: { id, isAdult: false, title: { romaji: "T" + id }, genres: [], tags: tags([theme]), coverImage: { large: "" } } }, o || {});
const list = (theme, n, from, o) => Array.from({ length: n }, (_, i) => entry((from || 0) + i + 1, theme, o));
const cmp = (a, b) => g("tmCompare")(a, b, ref, "anime");

// ---- names and errors
eq("a plain name passes", g("tmName")("  Some_One9 "), "Some_One9");
eq("a leading @ is dropped", g("tmName")("@friend"), "friend");
eq("spaces, dots and too short or long are refused", ["a b", "a.b", "a", "x".repeat(21), "", null].map(g("tmName")), ["", "", "", "", "", ""]);
eq("private list message", g("tmErrText")(new Error("AniList said: Private User"), "Kai"), "Kai's list is private, so it can't be compared.");
eq("unknown user message", g("tmErrText")(new Error("User not found. Check the spelling of your username."), "Kai"), "There is no AniList user called Kai. Check the spelling.");
eq("offline message", g("tmErrText")(Object.assign(new Error("x"), { net: true }), "Kai"), "Couldn't reach AniList. Check your connection.");

// ---- the match
{
  const a = list("Isekai", 12), r = cmp(a, a.map(e => entry(e.media.id + 500, "Isekai")));
  eq("the same taste is a 100% match", [r.ready, r.match, r.label], [true, 100, "Taste twins"]);
  eq("the shared theme is listed first", r.both[0] && r.both[0].name, "Isekai");
  eq("nothing is 'only you' or 'only them'", [r.youOnly.length, r.theyOnly.length], [0, 0]);
}
{
  const r = cmp(list("Isekai", 12), list("School", 12, 500));
  yes("opposite taste is a low match", r.match < 30);
  eq("opposite taste is labelled as different", r.label, "Different tastes");
  yes("what only you like is named", r.youOnly.some(t => t.name === "Isekai"));
  yes("what only they like is named", r.theyOnly.some(t => t.name === "School"));
  eq("no shared themes", r.both.length, 0);
}
{
  const a = list("Isekai", 12), b = list("Isekai", 12, 500);
  eq("the same answer every time", JSON.stringify(cmp(a, b)) === JSON.stringify(cmp(a, b)), true);
  eq("swapping the two people keeps the match", cmp(a, list("School", 12, 500)).match, cmp(list("School", 12, 500), a).match);
}

// ---- not enough to compare
{
  const few = list("Isekai", 5), ok = list("Isekai", 12, 100);
  eq("you with too few titles: says it is you", [cmp(few, ok).ready, cmp(few, ok).who, cmp(few, ok).n], [false, "you", 5]);
  eq("them with too few titles: says it is them", [cmp(ok, few).ready, cmp(ok, few).who], [false, "them"]);
  const planned = list("Isekai", 12, 0, { status: "PLANNING" });
  eq("plan-to-watch titles do not count", [cmp(planned, ok).ready, cmp(planned, ok).n], [false, 0]);
}

// ---- titles you both love and titles you disagree on
{
  const a = list("Isekai", 12), b = list("Isekai", 12);   // the same ids 1 to 12
  a[0].score = 95; b[0].score = 90;      // loved by both
  a[1].score = 85; b[1].score = 85;      // loved by both, lower
  a[2].score = 90; b[2].score = 40;      // far apart
  a[3].score = 30; b[3].score = 70;      // apart, less
  a[4].score = 90; b[4].score = 90; a[4].media.isAdult = b[4].media.isAdult = true;   // adult: counted, never shown
  a[5].score = 0;  b[5].score = 90;      // not rated by you: in neither list
  const r = cmp(a, b);
  eq("loved by both: highest shared score first, adult and unrated left out", r.loved.map(s => s.m.id), [1, 2]);
  eq("disagreements: biggest gap first", r.apart.map(s => [s.m.id, s.you - s.they]), [[3, 50], [4, -40]]);
  yes("the adult title never appears as a cover", ![...r.loved, ...r.apart].some(s => s.m.isAdult));
  eq("common titles are counted", [r.overlap, r.shared], [12, 11]);
}
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
