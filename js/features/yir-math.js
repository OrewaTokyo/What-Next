/* js/features/yir-math.js: the numbers behind Year in Review (Profile > Year in review).
   Your anime and manga lists go in, a plain summary of one calendar year comes out. Nothing here touches the screen or the network. */

const YIR_F = "status score(format:POINT_100) progress completedAt{year month day} startedAt{year} media{id isAdult format episodes duration chapters genres averageScore title{romaji english native} coverImage{large} studios(isMain:true){nodes{name}}}";
const YIR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YIR_MIN = 24;           // minutes an episode is counted as when AniList doesn't know its length
const YIR_HIDDEN_GENRES = new Set(["Hentai"]);   // counted in the numbers, but never named on a picture you share

// The year to show first: this year, but in January you most likely want the one that just ended.
const yirFirstYear = (now) => now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
const yirYears = (now) => { const y = yirFirstYear(now); return [y, y - 1]; };

const yirDone = (e, year) => !!(e && e.media && (e.status === "COMPLETED" || e.status === "REPEATING") && e.completedAt && e.completedAt.year === year);
const yirWhen = e => (e.completedAt.month || 1) * 100 + (e.completedAt.day || 1);   // sorts a year's completions in time order
const yirStudio = m => { const n = m.studios && m.studios.nodes; return n && n[0] && n[0].name || ""; };
const yirTop = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);

// anime and manga are the two lists as read from AniList (entries); year is the calendar year to summarise.
function yirBuild(anime, manga, year){
  const A = (anime || []).filter(e => yirDone(e, year)), M = (manga || []).filter(e => yirDone(e, year)), all = A.concat(M);
  const rep = { year, ready: all.length > 0, titles: all.length };
  if(!all.length) return rep;
  let minutes = 0, guessed = 0, eps = 0;
  for(const e of A){ const n = e.media.episodes || e.progress || 0, len = e.media.duration || 0; eps += n; minutes += n * (len || YIR_MIN); if(!len && n) guessed++; }
  let chapters = 0; for(const e of M) chapters += e.media.chapters || e.progress || 0;
  rep.anime = { n: A.length, eps, minutes, hours: Math.round(minutes / 60), guessed };
  rep.manga = { n: M.length, chapters };
  const scored = all.filter(e => e.score > 0);
  rep.scored = scored.length;
  rep.mean = scored.length ? scored.reduce((s, e) => s + e.score, 0) / scored.length / 10 : null;
  const gc = new Map(); for(const e of all) for(const g of e.media.genres || []) if(!YIR_HIDDEN_GENRES.has(g)) gc.set(g, (gc.get(g) || 0) + 1);
  const gTop = yirTop(gc, 5), gMax = gTop.length ? gTop[0][1] : 1;
  rep.genres = gTop.map(([name, n]) => ({ name, n, pct: Math.round(n / all.length * 100), w: n / gMax }));
  const sc = new Map(); for(const e of A){ const s = yirStudio(e.media); if(s) sc.set(s, (sc.get(s) || 0) + 1); }
  rep.studios = yirTop(sc, 3).map(([name, n]) => ({ name, n }));
  rep.months = YIR_MONTHS.map(() => 0); for(const e of all) if(e.completedAt.month >= 1 && e.completedAt.month <= 12) rep.months[e.completedAt.month - 1]++;
  const mx = Math.max(...rep.months);
  rep.busiest = mx > 0 ? { index: rep.months.indexOf(mx), label: YIR_MONTHS[rep.months.indexOf(mx)], n: mx } : null;
  const shown = all.filter(e => !e.media.isAdult);   // adult titles still count in the numbers but never appear as covers
  rep.top = shown.filter(e => e.score > 0).sort((a, b) => b.score - a.score || a.media.id - b.media.id).slice(0, 3).map(e => ({ m: e.media, score: e.score / 10 }));
  const ordered = shown.filter(e => e.completedAt.month).sort((a, b) => yirWhen(a) - yirWhen(b) || a.media.id - b.media.id);
  rep.first = ordered.length ? ordered[0].media : null; rep.last = ordered.length > 1 ? ordered[ordered.length - 1].media : null;
  rep.started = (anime || []).concat(manga || []).filter(e => e && e.media && e.startedAt && e.startedAt.year === year).length;
  return rep;
}

const yirNum = n => Number(n).toLocaleString("en-US");
function yirHours(rep){ return rep.anime && rep.anime.n ? rep.anime.hours : 0; }

// The text that goes with the picture (and is shared alone if the picture can't be made).
function yirText(rep, name){
  if(!rep.ready) return "";
  const out = [(name ? name + "'s " : "My ") + rep.year + " in anime and manga, on What Next?"];
  out.push(rep.titles + " titles finished" + (rep.anime.n ? ", about " + yirNum(yirHours(rep)) + " hours of anime" : "") + (rep.manga.chapters ? ", " + yirNum(rep.manga.chapters) + " manga chapters" : "") + ".");
  if(rep.mean !== null) out.push("Average score " + rep.mean.toFixed(1) + ".");
  if(rep.genres.length) out.push("Top genres: " + rep.genres.slice(0, 3).map(g => g.name).join(", ") + ".");
  if(rep.top.length) out.push("Best of the year: " + rep.top.map(t => tt(t.m)).join(", ") + ".");
  return out.join("\n");
}
