/* js/features/stalled-math.js: the rules behind Stalled titles (Profile > Stalled titles) and the nudge on the Pick screen: which titles you are
   watching or reading have not been touched for a while. Pure functions: entries and a clock go in, plain results come out.
   The screen is stalled.js. */

const ST_DAYS = [14, 30, 60, 90];   // the choices for "not touched for"
const ST_DEFAULT = 30;
const ST_SNOOZE = 7 * 86400000;     // "Not now" on the Pick screen hides the nudge for a week
const ST_F = "status progress updatedAt media{id type isAdult format status episodes chapters title{romaji english native} coverImage{large} nextAiringEpisode{episode airingAt}}";

const stKind = m => m && m.type === "MANGA" ? "manga" : "anime";
const stTotal = m => m ? (stKind(m) === "manga" ? m.chapters : m.episodes) || 0 : 0;

// Whole days since AniList last saw a change to this entry. null when the entry has no time (an older saved list).
function stIdle(e, now){
  if(!e || !(e.updatedAt > 0)) return null;
  return Math.max(0, Math.floor((now / 1000 - e.updatedAt) / 86400));
}

// A show that is still airing and you have seen every episode out so far is waiting for the next one: that is not stalled.
function stCaughtUp(e){
  const m = e && e.media, n = m && m.nextAiringEpisode;
  return !!(m && stKind(m) === "anime" && m.status === "RELEASING" && n && n.episode > 0 && (e.progress || 0) >= n.episode - 1);
}

// Titles in Watching, Reading or Rewatching that have not changed for `days` days, the longest idle first.
// Each result is { e, m, kind, idle, total, done } where done means you are at the last episode or chapter (so it only needs marking completed).
function stFind(entries, days, now){
  const out = [];
  for(const e of entries || []){
    if(!e || !e.media || (e.status !== "CURRENT" && e.status !== "REPEATING")) continue;
    const idle = stIdle(e, now);
    if(idle === null || idle < days || stCaughtUp(e)) continue;
    const total = stTotal(e.media);
    out.push({ e, m: e.media, kind: stKind(e.media), idle, total, done: total > 0 && (e.progress || 0) >= total });
  }
  return out.sort((a, b) => b.idle - a.idle || a.m.id - b.m.id);
}

// "12 days", "5 weeks", "4 months", "2 years"
function stAgo(days){
  return days < 14 ? days + (days === 1 ? " day" : " days") : days < 60 ? Math.round(days / 7) + " weeks" : days < 700 ? Math.round(days / 30) + " months" : Math.round(days / 365) + " years";
}

// Is the Pick-screen nudge hidden right now? `saved` is what was stored ({ until: ms } or nothing).
const stSnoozed = (saved, now) => !!(saved && saved.until > now);
