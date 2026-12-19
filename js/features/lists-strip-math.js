/* js/features/lists-strip-math.js: the rules behind the "Continue" strip at the top of the Anime and Manga list: which titles to offer, in what
   order, and the one-line summary under the title. Pure functions over list entries ({ status, progress, updatedAt, m }). The screen part is in lists.js. */

const LC_MAX = 8;   // how many titles the strip shows

// Episodes that have aired and you have not watched yet (0 when the show is not airing).
function lcBehind(e){
  const a = e && e.m && e.m.nextAiringEpisode;
  return a && a.episode > 0 ? Math.max(0, a.episode - 1 - (e.progress || 0)) : 0;
}
const lcWatching = entries => (entries || []).filter(e => e && e.m && (e.status === "CURRENT" || e.status === "REPEATING"));

// What to continue: anime with new episodes waiting first (most waiting first), then whatever you touched last; manga by last touched.
// Titles whose last episode or chapter you have already reached are left out (they only need marking completed).
function lcFind(entries, type){
  const total = e => (type === "anime" ? e.m.episodes : e.m.chapters) || 0;
  const rows = lcWatching(entries).filter(e => !(total(e) && (e.progress || 0) >= total(e))).map(e => ({ e, behind: type === "anime" ? lcBehind(e) : 0 }));
  rows.sort((a, b) => (b.behind > 0) - (a.behind > 0) || b.behind - a.behind || (b.e.updatedAt || 0) - (a.e.updatedAt || 0) || a.e.m.id - b.e.m.id);
  return rows.slice(0, LC_MAX);
}

// "30 watching · 8 new episodes waiting" / "12 reading"; "" when there is nothing to say.
function lcSummary(entries, type){
  const w = lcWatching(entries); if(!w.length) return "";
  if(type !== "anime") return w.length + " reading";
  const n = w.reduce((s, e) => s + lcBehind(e), 0);
  return w.length + " watching" + (n ? " · " + n + (n === 1 ? " new episode" : " new episodes") + " waiting" : "");
}
