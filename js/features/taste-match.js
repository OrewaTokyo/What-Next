/* js/features/taste-match.js: "Compare with a friend" at the bottom of the taste report (Profile > Your taste report).
   Reads one more AniList list, then the maths in taste-match-math.js does the rest. Nothing is saved on the device. */

const tmSeen = {};   // finished comparisons kept for this visit: "anime|name" -> result

function tmChips(list){
  const w = el("div", "tzchips");
  for(const t of list) w.append(el("span", "tzcp", t.name + " " + tzX(t.lift)));
  return w;
}

function tmShow(out, res, name, kind){
  out.replaceChildren();
  if(!res.ready){
    out.append(el("div", "msg", res.who === "you"
      ? "Finish or add at least " + TZ_MIN_TITLES + " " + kind + " titles first. You have " + res.n + " so far."
      : name + " has only " + res.n + " " + kind + " titles started or finished, so there isn't enough to compare yet (it needs " + TZ_MIN_TITLES + ")."));
    return;
  }
  const top = el("div", "tmtop"), big = el("b", "tmpct", res.match + "%"), side = el("div");
  side.append(el("h4", "tmlab", res.label), el("p", "tzlead", res.line));
  top.append(big, side); out.append(top);
  out.append(el("p", "tzfoot", "You and " + name + " have " + res.overlap + " " + kind + " titles in common (" + res.shared + " rated by both)."));
  if(res.both.length){ out.append(el("h4", "tzsh", "Themes you both love")); out.append(tmChips(res.both)); }
  if(res.youOnly.length){ out.append(el("h4", "tzsh", "You like, " + name + " doesn't")); out.append(tmChips(res.youOnly)); }
  if(res.theyOnly.length){ out.append(el("h4", "tzsh", name + " likes, you don't")); out.append(tmChips(res.theyOnly)); }
  if(!res.both.length && !res.youOnly.length && !res.theyOnly.length) out.append(el("p", "tzfoot", "No theme stands out for either of you yet. It sharpens as more titles are rated."));
  const t = res.loved.map(s => ({ m: s.m, label: (s.you / 10).toFixed(1) + " · " + (s.they / 10).toFixed(1) }));
  const row = tzRow("Loved by both (you · " + name + ")", t); if(t.length) out.append(row);
  if(res.apart.length){
    out.append(el("h4", "tzsh", "Where you disagree"));
    for(const g of res.apart){
      const r = el("button", "tzgap"), img = el("img"), info = el("span", "tzginfo"), d = g.you - g.they;
      img.src = (g.m.coverImage && g.m.coverImage.large) || ""; img.alt = "";
      info.append(el("b", null, tt(g.m)), el("span", null, "You " + (g.you / 10).toFixed(1) + " · " + name + " " + (g.they / 10).toFixed(1)));
      r.append(img, info, el("span", "tzdiff" + (d < 0 ? " neg" : ""), (d > 0 ? "+" : "−") + (Math.abs(d) / 10).toFixed(1)));
      r.onclick = () => openMedia(g.m.id); out.append(r);
    }
  }
}

async function tmRun(kind, raw, out, btn){
  const name = tmName(raw);
  if(!name){ out.replaceChildren(el("div", "msg", "Type an AniList username (letters, numbers and underscores).")); return; }
  if(state.user && name.toLowerCase() === String(state.user).toLowerCase()){ out.replaceChildren(el("div", "msg", "That is you. Type a friend's username.")); return; }
  const key = kind + "|" + name.toLowerCase();
  if(tmSeen[key]){ tmShow(out, tmSeen[key], name, kind); return; }
  btn.disabled = true; out.replaceChildren(el("div", "msg", "Reading " + name + "'s " + kind + " list…"));
  try{
    const mine = tz.entries[kind];
    if(!mine) throw new Error("Open the report again, then try once more.");
    const theirs = await collection(name, kind.toUpperCase(), "status_in:[COMPLETED,CURRENT,REPEATING,PAUSED,DROPPED]", TZ_F);
    const res = tmCompare(mine, theirs, await tzRef(kind), kind);
    if(res.ready) tmSeen[key] = res;
    tmShow(out, res, name, kind);
  }catch(err){
    out.replaceChildren(el("div", "msg", tmErrText(err, name)));
  }finally{ btn.disabled = false; }
}

// The card that tzRender puts at the end of the report.
function tmCard(kind){
  const c = el("div", "tzcard"), row = el("div", "tmrow"), inp = el("input"), go = el("button", "go", "Compare"), out = el("div", "tmout");
  inp.type = "text"; inp.placeholder = "AniList username"; inp.maxLength = 21; inp.autocomplete = "off"; inp.autocapitalize = "none"; inp.spellcheck = false; inp.setAttribute("aria-label", "A friend's AniList username");
  go.onclick = () => tmRun(kind, inp.value, out, go);
  inp.onkeydown = ev => { if(ev.key === "Enter") go.click(); };
  row.append(inp, go);
  c.append(el("h3", "tzbig sm", "Compare with a friend"), el("p", "tzlead", "See how your " + kind + " taste lines up with anyone on AniList."), row, out);
  return c;
}
