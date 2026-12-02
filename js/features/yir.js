/* js/features/yir.js: Year in Review (Profile > Your year in review). Reads your anime and manga lists once, summarises one calendar year
   (maths in yir-math.js), shows it as cards and makes a picture to share (layout in yir-card.js, sharing in taste-share.js). Nothing is saved on the device. */

const yir = { year: 0, lists: null, user: "", at: 0, token: 0 };
const YIR_KEEP = 10 * 60 * 1000;   // the lists are read again after ten minutes

function yirEntry(){ const y = yirFirstYear(new Date()); $("#yirTitle").textContent = "Your " + y + " in review"; }

async function yirGet(){
  if(yir.lists && yir.user === state.user && Date.now() - yir.at < YIR_KEEP) return yir.lists;
  const f = "status_in:[COMPLETED,REPEATING,CURRENT]";
  const anime = await collection(state.user, "ANIME", f, YIR_F), manga = await collection(state.user, "MANGA", f, YIR_F);
  yir.lists = { anime, manga }; yir.user = state.user; yir.at = Date.now();
  return yir.lists;
}

function yirStat(num, label){ const d = el("div", "pfstat"); d.append(el("b", null, num), el("span", null, label)); return d; }

function yirRender(rep){
  const body = $("#yirBody"); body.replaceChildren();
  if(!rep.ready){
    body.append(el("div", "msg state", "Nothing finished in " + rep.year + " yet. Titles you complete in " + rep.year + " will show up here."));
    return;
  }
  const hero = el("div", "tzcard yirhero");
  hero.append(el("div", "yiryear", String(rep.year)), el("h3", "tzbig sm", yirNum(rep.titles) + " titles finished"));
  const bits = []; if(rep.anime.n) bits.push(rep.anime.n + " anime"); if(rep.manga.n) bits.push(rep.manga.n + " manga");
  hero.append(el("p", "tzlead", bits.join(" and ") + (rep.started ? ". You also started " + rep.started + " titles this year." : ".")));
  body.append(hero);
  const stats = el("div", "pfstats");
  stats.append(yirStat(rep.anime.n ? "~" + yirNum(yirHours(rep)) : "0", "Hours of anime"), yirStat(yirNum(rep.manga.chapters), "Chapters read"), yirStat(rep.mean !== null ? rep.mean.toFixed(1) : "–", "Average score"));
  body.append(stats);
  if(rep.anime.guessed) body.append(el("p", "tzfoot", "Hours are the length of every anime you finished. " + rep.anime.guessed + " had no episode length on AniList, so " + YIR_MIN + " minutes an episode was used."));
  if(rep.genres.length){
    const c = el("div", "tzcard"); c.append(el("h3", "tzbig sm", "Top genres"));
    for(const g of rep.genres){
      const r = el("div", "yirbar"), fill = el("b"); fill.style.width = Math.round(g.w * 100) + "%";
      const track = el("span", "yirtrack"); track.append(fill); r.append(el("span", "yirn", g.name), track, el("span", "yirp", g.pct + "%")); c.append(r);
    }
    body.append(c);
  }
  const mc = el("div", "tzcard"), cols = el("div", "yirmonths"), mx = Math.max(...rep.months, 1);
  mc.append(el("h3", "tzbig sm", "Finished each month"));
  rep.months.forEach((n, i) => {
    const col = el("div", "yirmcol" + (rep.busiest && rep.busiest.index === i ? " top" : "")), bar = el("i");
    bar.style.height = (n ? Math.max(6, Math.round(n / mx * 100)) : 3) + "px"; bar.title = YIR_MONTHS[i] + ": " + n;
    const box = el("div", "yirbox"); box.append(bar);   // a box of fixed height, so every label sits on the same line
    col.append(el("em", null, n ? String(n) : ""), box, el("span", null, YIR_MONTHS[i].slice(0, 1))); cols.append(col);
  });
  mc.append(cols); if(rep.busiest) mc.append(el("p", "tzfoot", "Busiest month: " + rep.busiest.label + ", with " + rep.busiest.n + " finished."));
  body.append(mc);
  const best = rep.top.map(t => ({ m: t.m, label: "★ " + t.score.toFixed(1) })); const row = tzRow("Best of the year", best); if(best.length) body.append(row);
  if(rep.studios.length) body.append(el("p", "tzfoot", "Most-finished studio: " + rep.studios[0].name + " (" + rep.studios[0].n + ")."));
  if(rep.first) body.append(el("p", "tzfoot", rep.last ? "You started the year with " + tt(rep.first) + " and ended it with " + tt(rep.last) + "." : "Your first finish of the year: " + tt(rep.first) + "."));
  const share = el("button", "go", "Share my year"); share.onclick = () => tsOpenPic(() => yirMake(rep), yirText(rep, state.user), "My " + rep.year + " in review", "what-next-" + rep.year);
  body.append(share);
}

const yirMake = rep => tsMakeWith((opt, who) => ycPlan(rep, who, opt));

function yirYearChips(){
  const w = $("#yirYears"); w.replaceChildren();
  for(const y of yirYears(new Date())){ const b = el("button", "chip", String(y)); b.dataset.v = String(y); b.setAttribute("aria-pressed", String(y === yir.year)); w.append(b); }
}

async function yirLoad(){
  const token = ++yir.token, body = $("#yirBody"); yirYearChips();
  body.replaceChildren(el("div", "msg", "Reading your lists…"));
  try{
    const l = await yirGet();
    if(token === yir.token) yirRender(yirBuild(l.anime, l.manga, yir.year));
  }catch(err){
    if(token === yir.token) body.replaceChildren(dxEmpty(err && err.message ? err.message : "Couldn't read your lists.", yirLoad));
  }
}
function yirOpen(){ if(!yir.year) yir.year = yirFirstYear(new Date()); yirLoad(); }
$("#yirYears").addEventListener("click", ev => { const b = ev.target.closest(".chip"); if(!b || Number(b.dataset.v) === yir.year) return; yir.year = Number(b.dataset.v); yirLoad(); });
$("#yirBtn").onclick = () => showTab("yir");
yirEntry();
