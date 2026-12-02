/* js/features/backlog.js: Backlog planner (Profile > Backlog planner). Reads your plan-to-watch and plan-to-read lists (and what you finished lately,
   to know your usual pace) once, then shows how long they are and when you would be through them (maths in backlog-math.js).
   Nothing is saved on the device. */

const bl = { pace: "own", order: "PRIORITY", shown: 12, lists: null, user: "", at: 0, token: 0 };
const BL_KEEP = 10 * 60 * 1000;

async function blGet(){
  if(bl.lists && bl.user === state.user && Date.now() - bl.at < BL_KEEP) return bl.lists;
  const f = "status_in:[PLANNING,COMPLETED]";
  const anime = await collection(state.user, "ANIME", f, BL_F), manga = await collection(state.user, "MANGA", f, BL_F);
  bl.lists = { anime, manga }; bl.user = state.user; bl.at = Date.now();
  return bl.lists;
}

const blPaceLabel = min => min < 60 ? min + " min a day" : (Math.round(min / 6) / 10) + " h a day";
const blDate = ms => { const d = new Date(ms); return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }); };
const blWhen = days => days < 1 ? "today" : days === 1 ? "1 day" : days < 14 ? days + " days" : days < 90 ? Math.round(days / 7) + " weeks" : Math.round(days / 30) + " months";

function blChips(rep){
  const w = $("#blPace"); w.replaceChildren();
  const opts = [["own", rep.paceKnown ? "Your pace (" + blPaceLabel(rep.pace) + ")" : "Your pace (nothing finished lately)"]].concat(BL_PACES.map(p => [String(p), blPaceLabel(p)]));
  for(const [v, label] of opts){ const b = el("button", "chip", label); b.dataset.v = v; b.setAttribute("aria-pressed", String(v === bl.pace)); w.append(b); }
}
const blPerDay = rep => bl.pace === "own" ? rep.paceUsed : Number(bl.pace);

function blRender(rep, now){
  const body = $("#blBody"); body.replaceChildren(); blChips(rep);
  if(!rep.items.length){ body.append(el("div", "msg state", "Nothing in your plan-to-watch or plan-to-read lists. Add a few titles and come back.")); return; }
  const perDay = blPerDay(rep);
  const hero = el("div", "tzcard blhero");
  hero.append(el("div", "blbig", "~" + blHours(rep.total) + " h"), el("h3", "tzbig sm", "to get through your backlog"));
  hero.append(el("p", "tzlead", rep.total ? "At " + blPaceLabel(perDay) + " that is about " + blWhen(blDays(rep.total, perDay)) + ", done by " + blDate(blDone(now, rep.total, perDay)) + "." : "No lengths are known yet."));
  body.append(hero);
  const stats = el("div", "pfstats");
  const stat = (num, label) => { const d = el("div", "pfstat"); d.append(el("b", null, num), el("span", null, label)); return d; };
  stats.append(stat(rep.anime.n + " · " + blHours(rep.anime.minutes) + " h", "Anime to watch (" + rep.anime.episodes + " ep)"), stat(rep.manga.n + " · " + blHours(rep.manga.minutes) + " h", "Manga to read (" + rep.manga.chapters + " ch)"));
  body.append(stats);
  const notes = [];
  if(rep.unknown) notes.push(rep.unknown + (rep.unknown === 1 ? " title has" : " titles have") + " no known length yet (still airing or publishing) and " + (rep.unknown === 1 ? "is" : "are") + " not counted.");
  notes.push("An episode with no listed length counts as " + BL_DEFAULT_EPISODE + " minutes and a manga chapter as " + BL_CHAPTER + " minutes. " + (rep.paceKnown ? "Your pace is what you finished in the last " + BL_WINDOW + " days." : "You have finished nothing in the last " + BL_WINDOW + " days, so " + BL_FALLBACK + " minutes a day is used."));
  body.append(el("p", "tzfoot", notes.join(" ")));
  const bar = el("div", "row blorder");
  for(const [v, label] of [["PRIORITY", "My priority"], ["SHORT", "Shortest first"]]){ const b = el("button", "chip", label); b.dataset.v = v; b.setAttribute("aria-pressed", String(v === bl.order)); bar.append(b); }
  body.append(el("h3", "tzsh", "Your queue"), bar);
  const q = blQueue(rep.items, bl.order, perDay, now), list = el("div", "bllist");
  for(const x of q.slice(0, bl.shown)){
    const r = el("button", "blrow"), img = el("img"), info = el("span", "blinfo");
    img.src = (x.m.coverImage && x.m.coverImage.large) || ""; img.alt = ""; img.loading = "lazy";
    info.append(el("b", null, tt(x.m)), el("span", "dsub", (x.kind === "anime" ? "Anime" : "Manga") + (x.minutes !== null ? " · " + blHours(x.minutes) + " h" : " · length not known")));
    r.append(img, info, el("span", "bldone", x.done ? blDate(x.done) : "–")); r.onclick = () => openMedia(x.m.id); list.append(r);
  }
  body.append(list);
  if(q.length > bl.shown){ const more = el("button", "go alt", "Show more (" + (q.length - bl.shown) + ")"); more.onclick = () => { bl.shown += 12; blRender(rep, now); }; body.append(more); }
}

async function blLoad(){
  const token = ++bl.token, body = $("#blBody");
  body.replaceChildren(el("div", "msg", "Reading your lists…"));
  try{
    const l = await blGet(), now = Date.now();
    if(token === bl.token) blRender(blBuild(l.anime, l.manga, now), now);
  }catch(err){
    if(token === bl.token) body.replaceChildren(dxEmpty(err && err.message ? err.message : "Couldn't read your lists.", blLoad));
  }
}
function backlogOpen(){ bl.shown = 12; blLoad(); }
const blAgain = () => { if(bl.lists) { const now = Date.now(); blRender(blBuild(bl.lists.anime, bl.lists.manga, now), now); } };
$("#blPace").addEventListener("click", ev => { const b = ev.target.closest(".chip"); if(!b || b.dataset.v === bl.pace) return; bl.pace = b.dataset.v; blAgain(); });
$("#blBody").addEventListener("click", ev => { const b = ev.target.closest(".blorder .chip"); if(!b || b.dataset.v === bl.order) return; bl.order = b.dataset.v; bl.shown = 12; blAgain(); });
$("#blBtn").onclick = () => showTab("backlog");
