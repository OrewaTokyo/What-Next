// Unit tests for the recommendations row on a title's page (js/features/reco-math.js).
// Run: node tests/unit/reco.test.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "../..");
const ctx = { console, Math, Number, String, Array, Set, Map, JSON, Object }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/features/reco-math.js"), "utf8"), ctx, { filename: "reco-math" });
const g = n => vm.runInContext(n, ctx);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want))); };

const node = (id, o) => ({ rating: 10, mediaRecommendation: Object.assign({ id, isAdult: false, title: { romaji: "R" + id }, mediaListEntry: null }, o || {}) });
const media = (nodes, o) => Object.assign({ id: 1, isAdult: false, mediaListEntry: null, recommendations: { nodes } }, o || {});
const ids = r => r.items.map(x => x.r.id);

// ---- the heading
eq("not on your list: plain heading", g("recoTitle")(null, "Frieren"), "Recommendations");
eq("scored 80 or more: because you loved it", g("recoTitle")({ status: "COMPLETED", score: 80 }, "Frieren"), "Because you loved Frieren");
eq("scored 95: because you loved it", g("recoTitle")({ status: "CURRENT", score: 95 }, "Frieren"), "Because you loved Frieren");
eq("finished with a lower score: because you finished it", g("recoTitle")({ status: "COMPLETED", score: 60 }, "Frieren"), "Because you finished Frieren");
eq("finished and not scored: because you finished it", g("recoTitle")({ status: "COMPLETED", score: 0 }, "Frieren"), "Because you finished Frieren");
eq("rewatching: because you finished it", g("recoTitle")({ status: "REPEATING", score: 0 }, "Frieren"), "Because you finished Frieren");
eq("planning or watching: more like it", [g("recoTitle")({ status: "PLANNING", score: 0 }, "X"), g("recoTitle")({ status: "CURRENT", score: 0 }, "X")], ["More like X", "More like X"]);
eq("dropped: more like it", g("recoTitle")({ status: "DROPPED", score: 0 }, "X"), "More like X");

// ---- what is shown
{
  const r = g("recoBuild")(media([node(2), node(3, { mediaListEntry: { status: "PLANNING" } }), node(4, { mediaListEntry: { status: "COMPLETED" } }), node(5)]), "T");
  eq("what is on your lists is left out, and counted", [ids(r), r.onList], [[2, 5], 2]);
}
eq("AniList's order is kept", ids(g("recoBuild")(media([node(9), node(7), node(8)]), "T")), [9, 7, 8]);
{
  const bad = { rating: -3, mediaRecommendation: { id: 6, isAdult: false, title: {}, mediaListEntry: null } };
  eq("downvoted recommendations are left out", ids(g("recoBuild")(media([bad, node(2)]), "T")), [2]);
  eq("an unrated one (0) is kept", ids(g("recoBuild")(media([{ rating: 0, mediaRecommendation: { id: 8, title: {}, mediaListEntry: null } }]), "T")), [8]);
}
eq("18+ titles are hidden next to an all-ages title", ids(g("recoBuild")(media([node(2, { isAdult: true }), node(3)]), "T")), [3]);
eq("18+ titles are shown next to an 18+ title", ids(g("recoBuild")(media([node(2, { isAdult: true }), node(3)], { isAdult: true }), "T")), [2, 3]);
eq("the title itself and repeats are dropped", ids(g("recoBuild")(media([node(1), node(2), node(2), node(3)]), "T")), [2, 3]);
eq("empty or broken entries are ignored", ids(g("recoBuild")(media([null, {}, { rating: 4, mediaRecommendation: null }, node(2)]), "T")), [2]);
eq("no recommendations at all", [g("recoBuild")(media([]), "T").items.length, g("recoBuild")({ id: 1 }, "T").items.length, g("recoBuild")(null, "T").items.length], [0, 0, 0]);
eq("at most twelve are shown", g("recoBuild")(media(Array.from({ length: 25 }, (_, i) => node(100 + i))), "T").items.length, 12);
eq("the heading follows your entry for the page's title", g("recoBuild")(media([node(2)], { mediaListEntry: { status: "COMPLETED", score: 90 } }), "Frieren").title, "Because you loved Frieren");
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
