/* js/features/pair.js: Pick for two (Pick > Pick for two). Reads a friend's list and your own once, and picks what you could watch or read together
   (maths in pair-math.js). Nothing is saved on the device. */

const pair = { kind: "anime", token: 0, mine: {}, seen: {}, idx: 0, res: null, name: "" };
const PAIR_KEEP = 10 * 60 * 1000;

async function pairMine(kind){
  const c = pair.mine[kind];
  if(c && c.user === state.user && Date.now() - c.at < PAIR_KEEP) return c.entries;
  const entries = await collection(state.user, kind.toUpperCase(), "", PAIR_F);
  pair.mine[kind] = { user: state.user, at: Date.now(), entries };
  return entries;
}

function pairFrom(x, name){ return x.from === "both" ? "On both your lists" : x.from === "you" ? "From your list" : "From " + name + "'s list"; }

function pairHero(x, name){
  const d = el("div", "tzcard pairhero"), t = tzTile(x.m, ""), why = el("div", "pairwhy");
  why.append(el("span", "tzcp", pairFrom(x, name)), el("span", "tzcp", "You " + x.you + "%"), el("span", "tzcp", name + " " + x.they + "%"));
  const side = el("div", "pairside"); side.append(el("h3", "tzbig sm", tt(x.m)), why);
  d.append(t, side); return d;
}

function pairRender(res, name){
  const body = $("#pairBody"); body.replaceChildren();
  if(!res.ready){
    body.append(el("div", "msg", res.who === "you"
      ? "Finish or add at least " + TZ_MIN_TITLES + " " + pair.kind + " titles first, so your taste is known. You have " + res.n + " so far."
      : name + " has only " + res.n + " " + pair.kind + " titles started or finished, so their taste isn't known yet (it needs " + TZ_MIN_TITLES + ")."));
    return;
  }
  if(!res.ranked.length){
    body.append(el("div", "msg", "Nothing to pick from: neither of you has a plan-to-" + (pair.kind === "anime" ? "watch" : "read") + " title that the other hasn't already seen, and is released. Add a few to your planning list and try again."));
    return;
  }
  pair.res = res; pair.idx = 0;
  const slot = el("div"), another = el("button", "go alt", "Another one");
  const show = () => { slot.replaceChildren(pairHero(res.ranked[pair.idx % res.ranked.length], name)); };
  another.onclick = () => { pair.idx++; show(); }; another.hidden = res.ranked.length < 2;
  show(); body.append(slot, another);
  body.append(el("p", "tzfoot", "The percentages are how well the title suits each of your tastes (50% is the average fan). Titles on both lists come first, then the best fit for you both. 18+ titles are never suggested here."));
  const rows = [["On both your lists", res.both], ["From your list", res.mineOnly], ["From " + name + "'s list", res.theirsOnly]];
  for(const [title, list] of rows){
    const tiles = list.map(x => ({ m: x.m, label: x.you + "% · " + x.they + "%" })); const row = tzRow(title + " (you · " + name + ")", tiles); if(tiles.length) body.append(row);
  }
}

async function pairRun(){
  const raw = $("#pairName").value, name = tmName(raw), body = $("#pairBody"), btn = $("#pairGo");
  if(!name){ body.replaceChildren(el("div", "msg", "Type a friend's AniList username (letters, numbers and underscores).")); return; }
  if(state.user && name.toLowerCase() === String(state.user).toLowerCase()){ body.replaceChildren(el("div", "msg", "That is you. Type a friend's username.")); return; }
  const kind = pair.kind, token = ++pair.token, key = kind + "|" + name.toLowerCase();
  btn.disabled = true; body.replaceChildren(el("div", "msg", "Reading " + name + "'s " + kind + " list…"));
  try{
    const mine = await pairMine(kind);
    let theirs = pair.seen[key] && Date.now() - pair.seen[key].at < PAIR_KEEP ? pair.seen[key].entries : null;
    if(!theirs){ theirs = await collection(name, kind.toUpperCase(), "", PAIR_F); pair.seen[key] = { at: Date.now(), entries: theirs }; }
    const res = pairBuild(mine, theirs, await tzRef(kind), kind);
    if(token === pair.token) pairRender(res, name);
  }catch(err){
    if(token === pair.token) body.replaceChildren(el("div", "msg", tmErrText(err, name)));
  }finally{ btn.disabled = false; }
}

function pairOpen(){ $("#pairBody").replaceChildren(); }
$("#pairKinds").addEventListener("click", ev => {
  const b = ev.target.closest(".chip"); if(!b || b.dataset.v === pair.kind) return;
  pair.kind = b.dataset.v; pair.token++; $("#pairBody").replaceChildren();
  document.querySelectorAll("#pairKinds .chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.v === pair.kind)));
});
$("#pairGo").onclick = pairRun;
$("#pairName").onkeydown = ev => { if(ev.key === "Enter") pairRun(); };
$("#pairBtn").onclick = () => showTab("pair");
