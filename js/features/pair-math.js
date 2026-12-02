/* js/features/pair-math.js: the maths behind "Pick for two" (Pick > Pick for two): what two people could watch or read together.
   Both lists go in (your own and a friend's, with their plan-to-watch titles), a ranked answer comes out. Uses the taste maths in
   taste-math.js and taste-match-math.js. Nothing here touches the screen or the network. */

const PAIR_F = "status score(format:POINT_100) progress media{id isAdult siteUrl format status episodes duration chapters title{romaji english native} coverImage{large} genres tags{name rank isMediaSpoiler} averageScore popularity startDate{year}}";
const PAIR_TOP = 5;       // titles shown in each group
const PAIR_ROTATE = 8;    // "Another one" goes through this many of the best
const PAIR_NOT_OUT = new Set(["NOT_YET_RELEASED", "CANCELLED"]);

// How well a title suits one person: the average of how much more (or less) than the average fan they like each of its themes.
function pairFit(profile, media){
  const vals = [];
  for(const t of tzTags(media)){ const x = profile.themes.get(t); if(x) vals.push(Math.log(x.lift)); }
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
}
const pairPct = f => Math.round(100 / (1 + Math.exp(-2.5 * f)));   // 50 means "average fan", more is a better fit
// For two people the weaker liking counts more: a title one of you would hate is a bad pick even if the other loves it.
const pairTogether = (a, b) => 0.6 * Math.min(a, b) + 0.4 * (a + b) / 2;

// mine and theirs: the two lists as read from AniList (all statuses, with PAIR_F); ref: the average-fan sample; kind: "anime" or "manga".
function pairBuild(mine, theirs, ref, kind){
  const a = tmProfile(mine, ref), b = tmProfile(theirs, ref);
  if(a.n < TZ_MIN_TITLES) return { ready: false, who: "you", n: a.n };
  if(b.n < TZ_MIN_TITLES) return { ready: false, who: "them", n: b.n };
  const mineBy = new Map(), theirBy = new Map();
  for(const e of mine) if(e && e.media) mineBy.set(e.media.id, e);
  for(const e of theirs) if(e && e.media) theirBy.set(e.media.id, e);
  const planned = list => list.filter(e => e && e.media && e.status === "PLANNING");
  // Adult titles are never suggested here: the other person is a friend, and what they read is theirs to share.
  const open = m => !m.isAdult && !PAIR_NOT_OUT.has(m.status);
  const rank = (p, q) => q.together - p.together || (q.m.averageScore || 0) - (p.m.averageScore || 0) || p.m.id - q.m.id;
  const make = m => { const fa = pairFit(a, m), fb = pairFit(b, m); return { m, you: pairPct(fa), they: pairPct(fb), together: pairTogether(fa, fb) }; };
  const both = [], mineOnly = [], theirsOnly = [];
  for(const e of planned(mine)){
    if(!open(e.media)) continue;
    const o = theirBy.get(e.media.id);
    if(!o) mineOnly.push(make(e.media)); else if(o.status === "PLANNING") both.push(make(e.media));   // anything else: they have already seen, started or dropped it
  }
  for(const e of planned(theirs)){
    if(!open(e.media)) continue;
    if(!mineBy.has(e.media.id)) theirsOnly.push(make(e.media));
  }
  both.sort(rank); mineOnly.sort(rank); theirsOnly.sort(rank);
  // The best pick overall: what is on both lists comes first, then whatever fits you both best.
  const all = both.map(x => Object.assign({ from: "both" }, x)).concat(mineOnly.map(x => Object.assign({ from: "you" }, x)), theirsOnly.map(x => Object.assign({ from: "they" }, x)));
  const ranked = both.length ? all.slice(0, both.length).concat(all.slice(both.length).sort(rank)) : all.sort(rank);
  return { ready: true, kind, both: both.slice(0, PAIR_TOP), mineOnly: mineOnly.slice(0, PAIR_TOP), theirsOnly: theirsOnly.slice(0, PAIR_TOP),
    ranked: ranked.slice(0, PAIR_ROTATE), counts: { both: both.length, mine: mineOnly.length, theirs: theirsOnly.length }, nYou: a.n, nThem: b.n };
}
