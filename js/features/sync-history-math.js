/* js/features/sync-history-math.js: the small rules behind the top of the Triple Sync page: the list of recent syncs, "3 h ago", the line that
   describes one run, and when the next automatic sync happens. Pure functions. The page itself is in sync.js. */

const SH_KEY = "wn_ts_hist", SH_MAX = 20;   // the last 20 runs are kept on the phone (counts only, never titles or keys)

// A new run goes to the front; only the last `max` are kept.
const shAdd = (list, entry, max) => [entry].concat(Array.isArray(list) ? list : []).slice(0, max || SH_MAX);

// "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", "3 weeks ago"; "never" when there is no time.
function shAgo(at, now){
  if(!(at > 0)) return "never";
  const m = Math.max(0, Math.floor((now - at) / 60000));
  if(m < 1) return "just now"; if(m < 60) return m + " min ago";
  const h = Math.floor(m / 60); if(h < 24) return h + " h ago";
  const d = Math.floor(h / 24); return d === 1 ? "yesterday" : d < 14 ? d + " days ago" : Math.floor(d / 7) + " weeks ago";
}
// "in 20 min", "in 3 h", "in 2 days"
function shIn(ms){
  const m = Math.max(1, Math.round(ms / 60000));
  return m < 60 ? "in " + m + " min" : m < 1440 ? "in " + Math.round(m / 60) + " h" : "in " + Math.round(m / 1440) + (Math.round(m / 1440) === 1 ? " day" : " days");
}

// One run in a sentence: "Anime to AniList and MyAnimeList: 12 sent, 2 failed".
function shLine(e){
  const names = { al: "AniList", mal: "MyAnimeList" }, kind = e.kind === "manga" ? "Manga" : "Anime";
  const to = (e.targets || []).map(t => names[t]).filter(Boolean), parts = [];
  if(e.sent) parts.push(e.sent + " sent");
  if(e.removed) parts.push(e.removed + " removed");
  if(e.cards) parts.push(e.cards + (e.cards === 1 ? " card" : " cards") + " posted");
  if(e.rejected) parts.push(e.rejected + " rejected");
  if(e.failed) parts.push(e.failed + " failed");
  if(!parts.length) parts.push("nothing to send");
  return kind + (to.length ? " to " + to.join(" and ") : "") + ": " + parts.join(", ") + (e.stopped ? " (stopped)" : "");
}
// "ok" when the run finished with no failures or rejections, "bad" when it had some, "stopped" when you stopped it.
const shState = e => e.stopped ? "stopped" : (e.failed || e.rejected) ? "bad" : "ok";

// When the next automatic sync happens, from the oldest of the last runs: { text, sub }.
function shNext(cfg, lastRuns, now){
  if(!cfg || !cfg.auto) return { text: "Off", sub: "Turn on in Options" };
  const runs = (lastRuns || []).filter(n => n > 0);
  if(!runs.length) return { text: "After the first sync", sub: "Start one by hand" };
  const every = (Number(cfg.autoHours) || 3), due = Math.min(...runs) + every * 3600000, sub = "every " + every + (every === 1 ? " hour" : " hours");
  return due <= now ? { text: "When you open the app", sub } : { text: shIn(due - now), sub };
}

// What the page should say when nothing can be copied yet ("" when something can).
const shReady = (hasTarget, hasDiscord) => hasTarget || hasDiscord ? "" : "Nothing to copy to yet. Connect a second AniList account or MyAnimeList below.";
