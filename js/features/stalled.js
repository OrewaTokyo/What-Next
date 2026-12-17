/* js/features/stalled.js: Stalled titles (Profile > Stalled titles) and the nudge at the top of the Pick screen. Reads what you are watching or
   reading once, lists the titles nobody touched for a while (rules in stalled-math.js) and lets you pick them up again, pause or drop them in one tap.
   Nothing is saved on the device except the week the nudge is hidden. */

const stx = { days: ST_DEFAULT, rows: null, user: "", at: 0, token: 0 };
const ST_KEEP = 10 * 60 * 1000;

async function stGet(){
  if(stx.rows && stx.user === state.user && Date.now() - stx.at < ST_KEEP) return stx.rows;
  const f = "status_in:[CURRENT,REPEATING]";
  const rows = [...await collection(state.user, "ANIME", f, ST_F), ...await collection(state.user, "MANGA", f, ST_F)];
  stx.rows = rows; stx.user = state.user; stx.at = Date.now();
  return rows;
}

function stChips(){
  const w = $("#stDays"); w.replaceChildren();
  for(const d of ST_DAYS){ const b = el("button", "chip", d + " days"); b.dataset.v = String(d); b.setAttribute("aria-pressed", String(d === stx.days)); w.append(b); }
}

// "Paused", "Dropped" and so on, for the confirmation toast.
const ST_DONE = { PAUSED: "Paused", DROPPED: "Dropped", COMPLETED: "Marked completed" };

async function stAct(x, status){
  const r = await track(x.m.id, x.kind, { status });
  if(r && r.ok === false && !r.queued){   // the title stays here
    if(r.error && r.error.message === "Entry not found") toast("Couldn't find that title in your lists. Open Anime or Manga once and try again.");   // any other failure was already explained by the tracker
    return;
  }
  stx.rows = (stx.rows || []).filter(e => e.media.id !== x.m.id);
  if(typeof stNudge === "function") stNudge();
  stRender();
  toast((ST_DONE[status] || "Saved") + ": " + tt(x.m));
}

function stRow(x){
  const row = el("div", "strow"), top = el("button", "blrow stinfo"), img = el("img"), info = el("span", "blinfo");
  img.src = (x.m.coverImage && x.m.coverImage.large) || ""; img.alt = ""; img.loading = "lazy";
  const where = x.total ? (x.e.progress || 0) + " of " + x.total : x.e.progress ? String(x.e.progress) : "not started";
  info.append(el("b", null, tt(x.m)), el("span", "dsub", (x.kind === "anime" ? "Anime · episode " : "Manga · chapter ") + where), el("span", "stidle", "Untouched for " + stAgo(x.idle)));
  top.append(img, info); top.onclick = () => openMedia(x.m.id);
  const acts = el("div", "stacts");
  // a button that changes the title is switched off while it saves, so a double tap cannot send it twice
  const add = (label, fn, saves) => { const b = el("button", "chip", label); b.onclick = () => { if(saves) acts.querySelectorAll("button").forEach(c => { c.disabled = true; }); fn().then(() => { acts.querySelectorAll("button").forEach(c => { c.disabled = false; }); }); }; acts.append(b); };
  if(x.done) add("Mark completed", () => stAct(x, "COMPLETED"), true);
  else add(x.kind === "anime" ? "Keep watching" : "Keep reading", async () => openMedia(x.m.id), false);
  add("Pause", () => stAct(x, "PAUSED"), true);
  add("Drop", () => stAct(x, "DROPPED"), true);
  row.append(top, acts); return row;
}

function stRender(){
  const body = $("#stBody"); body.replaceChildren(); stChips();
  const list = stFind(stx.rows, stx.days, Date.now());
  if(!list.length){ body.append(el("div", "msg state", "Nothing has been untouched for " + stx.days + " days. Your Watching and Reading lists are up to date.")); return; }
  body.append(el("p", "tzfoot", list.length + (list.length === 1 ? " title" : " titles") + " waiting. A show that is still airing and that you are caught up on is not counted."));
  const wrap = el("div", "stlist"); for(const x of list) wrap.append(stRow(x)); body.append(wrap);
}

async function stLoad(){
  const token = ++stx.token, body = $("#stBody");
  stChips(); body.replaceChildren(el("div", "msg", "Reading your lists…"));
  try{
    await stGet();
    if(token === stx.token) stRender();
  }catch(err){
    if(token === stx.token) body.replaceChildren(dxEmpty(err && err.message ? err.message : "Couldn't read your lists.", stLoad));
  }
}
function stalledOpen(){ stLoad(); }

// ---- the nudge at the top of the Pick screen: worked out from the list the app already has, no extra request
function stNudge(){
  const box = $("#stNudge"); if(!box) return;
  let saved = null; try{ saved = JSON.parse(localStorage.getItem("wn_stnudge") || "null"); }catch(_){}
  const list = stFind(state.items, ST_DEFAULT, Date.now());
  const sub = $("#stSub"); if(sub) sub.textContent = list.length ? list.length + (list.length === 1 ? " title" : " titles") + " not touched for " + ST_DEFAULT + "+ days" : "Watching or reading, but not touched for a while";
  if(!list.length || stSnoozed(saved, Date.now())){ box.hidden = true; box.replaceChildren(); return; }
  const text = el("span", "stnt"), look = el("button", "chip", "Review"), later = el("button", "chip stx", "✕");
  later.setAttribute("aria-label", "Hide for a week");
  text.append(el("b", null, list.length + (list.length === 1 ? " title has" : " titles have") + " stalled"), el("small", null, "Untouched for " + ST_DEFAULT + "+ days"));
  look.onclick = () => showTab("stalled");
  later.onclick = () => { try{ localStorage.setItem("wn_stnudge", JSON.stringify({ until: Date.now() + ST_SNOOZE })); }catch(_){} box.hidden = true; };
  const row = el("div", "stnacts"); row.append(look, later);
  box.replaceChildren(text, row); box.hidden = false;
}

$("#stDays").addEventListener("click", ev => { const b = ev.target.closest(".chip"); if(!b || Number(b.dataset.v) === stx.days) return; stx.days = Number(b.dataset.v); stRender(); });
$("#stBtn").onclick = () => showTab("stalled");
