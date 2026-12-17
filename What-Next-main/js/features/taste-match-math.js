/* js/features/taste-match-math.js: the maths behind "Compare with a friend" in the taste report.
   Two lists go in, a plain result comes out. Nothing here touches the screen or the network. Uses the helpers in taste-math.js. */

const TM_BOTH = 80;       // both people scored a title at least this (out of 100): a title you both love
const TM_APART = 20;      // scores this far apart (out of 100): a title you disagree on

// An AniList name: letters, numbers and underscores. Returns "" when the text can't be one.
function tmName(raw){
  const s = String(raw == null ? "" : raw).trim().replace(/^@/, "");
  return /^[A-Za-z0-9_]{2,20}$/.test(s) ? s : "";
}

// What went wrong, in words for the screen.
function tmErrText(err, name){
  const m = String((err && err.message) || "");
  if(err && err.net) return "Couldn't reach AniList. Check your connection.";
  if(/private/i.test(m)) return name + "'s list is private, so it can't be compared.";
  if(/not found|404/i.test(m)) return "There is no AniList user called " + name + ". Check the spelling.";
  return m || "Something went wrong. Try again.";
}

// Each person's taste as a "how much more (or less) than the average fan" number for every theme worth counting.
function tmProfile(entries, ref){
  const rows = (entries || []).filter(e => e && e.status !== "PLANNING" && e.media), media = rows.map(e => e.media);
  const uc = tzCount(media, tzTags), rc = tzCount(ref, tzTags), un = media.length, rn = ref.length, themes = new Map();
  for(const t of new Set([...uc.keys(), ...rc.keys()])){
    const n = uc.get(t) || 0, refShare = (rc.get(t) || 0) / Math.max(1, rn);
    if(n < 2 && refShare < 0.03) continue;   // too rare to say anything about
    themes.set(t, { lift: tzLift(t, uc, un, rc, rn), n });
  }
  return { themes, n: un, rows };
}

// 0 to 1: how alike two taste profiles are (cosine of the log lifts; a theme neither of you has anything on counts as nothing).
function tmCosine(a, b){
  let dot = 0, na = 0, nb = 0;
  for(const t of new Set([...a.themes.keys(), ...b.themes.keys()])){
    const x = a.themes.has(t) ? Math.log(a.themes.get(t).lift) : 0, y = b.themes.has(t) ? Math.log(b.themes.get(t).lift) : 0;
    dot += x * y; na += x * x; nb += y * y;
  }
  return na && nb ? tzClamp(dot / Math.sqrt(na * nb)) : 0;
}

function tmLabel(pct){
  return pct >= 70 ? ["Taste twins", "You and they gravitate to the same kind of story."]
    : pct >= 50 ? ["Very compatible", "A lot of your favourite themes overlap."]
    : pct >= 30 ? ["Some overlap", "You share a few themes and go your own way on the rest."]
    : ["Different tastes", "You like very different things. A good chance to find something new."];
}

// The whole comparison. mine and theirs are the lists as the taste report reads them; ref is the average-fan sample.
function tmCompare(mine, theirs, ref, kind){
  const a = tmProfile(mine, ref), b = tmProfile(theirs, ref);
  if(a.n < TZ_MIN_TITLES) return { ready: false, who: "you", n: a.n };
  if(b.n < TZ_MIN_TITLES) return { ready: false, who: "them", n: b.n };
  const match = Math.round(tmCosine(a, b) * 100), lab = tmLabel(match);
  const both = [], youOnly = [], theyOnly = [];
  for(const [t, x] of a.themes){
    const y = b.themes.get(t); if(!y) continue;
    if(x.n >= 3 && y.n >= 3 && x.lift >= 1.5 && y.lift >= 1.5) both.push({ name: t, lift: Math.min(x.lift, y.lift) });
    else if(x.n >= 3 && x.lift >= 1.5 && y.lift <= 1 / 1.5) youOnly.push({ name: t, lift: x.lift, other: y.lift });
    else if(y.n >= 3 && y.lift >= 1.5 && x.lift <= 1 / 1.5) theyOnly.push({ name: t, lift: y.lift, other: x.lift });
  }
  const byLift = (p, q) => q.lift - p.lift || p.name.localeCompare(q.name);
  both.sort(byLift); youOnly.sort(byLift); theyOnly.sort(byLift);
  const score = new Map(); for(const e of b.rows) if(e.score > 0) score.set(e.media.id, e);
  const shared = [];
  for(const e of a.rows){ const o = score.get(e.media.id); if(o && e.score > 0) shared.push({ m: e.media, you: e.score, they: o.score }); }
  const shown = s => !s.m.isAdult;   // adult titles still count in the maths but never appear as covers
  const loved = shared.filter(s => shown(s) && s.you >= TM_BOTH && s.they >= TM_BOTH)
    .sort((p, q) => Math.min(q.you, q.they) - Math.min(p.you, p.they) || p.m.id - q.m.id).slice(0, 6);
  const apart = shared.filter(s => shown(s) && Math.abs(s.you - s.they) >= TM_APART)
    .sort((p, q) => Math.abs(q.you - q.they) - Math.abs(p.you - p.they) || p.m.id - q.m.id).slice(0, 3);
  const theirIds = new Set(b.rows.map(e => e.media.id)), overlap = a.rows.filter(e => theirIds.has(e.media.id)).length;   // titles you both have
  return { ready: true, kind, match, label: lab[0], line: lab[1], both: both.slice(0, 4), youOnly: youOnly.slice(0, 2), theyOnly: theyOnly.slice(0, 2), loved, apart, shared: shared.length, overlap, nYou: a.n, nThem: b.n };
}
