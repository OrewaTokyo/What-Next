/* js/features/taste-timeline-math.js: how your taste changed year by year (the last card of the taste report before Compare with a friend).
   Your finished titles are grouped by the year you finished them, and each year gets its standout themes (the same "how much more than the
   average fan" number the report uses, from taste-math.js). Pure functions; the card is drawn in taste-timeline.js. */

const TT_MIN_YEAR = 4;     // titles finished in a year before that year gets a row
const TT_MIN_YEARS = 2;    // years with a row before there is a timeline at all
const TT_MAX_ROWS = 8;     // the most recent years shown
const TT_LIFT = 1.3;       // a theme stands out in a year when it is at least this much above the average fan
const TT_TOP = 3;

const ttDone = e => !!(e && e.media && (e.status === "COMPLETED" || e.status === "REPEATING") && e.completedAt && e.completedAt.year);

// entries: your list as the taste report reads it; ref: the average-fan sample; kind: "anime" or "manga".
function ttBuild(entries, ref, kind){
  const byYear = new Map();
  for(const e of entries || []){ if(!ttDone(e)) continue; const y = e.completedAt.year; if(!byYear.has(y)) byYear.set(y, []); byYear.get(y).push(e); }
  const rc = tzCount(ref, tzTags), rn = ref.length, rows = [];
  for(const [year, list] of byYear){
    if(list.length < TT_MIN_YEAR) continue;
    const media = list.map(e => e.media), uc = tzCount(media, tzTags), n = media.length, themes = [];
    for(const [t, c] of uc){ if(c < 2) continue; const lift = tzLift(t, uc, n, rc, rn); if(lift >= TT_LIFT) themes.push({ name: t, lift }); }
    themes.sort((a, b) => b.lift - a.lift || a.name.localeCompare(b.name));
    const scored = list.filter(e => e.score > 0), shown = list.filter(e => !e.media.isAdult && e.score > 0);   // 18+ titles count but are never named as the best
    const best = shown.slice().sort((a, b) => b.score - a.score || a.media.id - b.media.id)[0];
    rows.push({ year, n, themes: themes.slice(0, TT_TOP), mean: scored.length ? scored.reduce((s, e) => s + e.score, 0) / scored.length / 10 : null, best: best ? best.media : null });
  }
  rows.sort((a, b) => b.year - a.year);
  const shown = rows.slice(0, TT_MAX_ROWS);
  if(shown.length < TT_MIN_YEARS) return { ready: false, years: shown.length, kind };
  // What changed between your first year and your latest one in the list.
  const first = shown[shown.length - 1], last = shown[0], had = new Set(first.themes.map(t => t.name)), has = new Set(last.themes.map(t => t.name));
  const rising = last.themes.filter(t => !had.has(t.name)).map(t => t.name).slice(0, 2), fading = first.themes.filter(t => !has.has(t.name)).map(t => t.name).slice(0, 2);
  return { ready: true, kind, rows: shown, rising, fading, from: first.year, to: last.year };
}
