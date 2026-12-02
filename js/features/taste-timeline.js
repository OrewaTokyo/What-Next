/* js/features/taste-timeline.js: the "Your taste over the years" card in the taste report (maths in taste-timeline-math.js).
   Uses the list the report has already read, so it costs no extra AniList request. */

function ttCard(kind){
  const c = el("div", "tzcard"), body = el("div", "ttbody");
  c.append(el("h3", "tzbig sm", "Your taste over the years"), body);
  const entries = tz.entries[kind];
  if(!entries){ c.hidden = true; return c; }
  tzRef(kind).then(ref => {
    const r = ttBuild(entries, ref, kind);
    if(!r.ready){
      body.append(el("p", "tzlead", "A timeline appears once you have finished at least " + TT_MIN_YEAR + " " + kind + " titles in each of " + TT_MIN_YEARS + " different years."));
      return;
    }
    body.append(el("p", "tzlead", "The themes that stood out most each year, by when you finished the titles."));
    for(const row of r.rows){
      const w = el("div", "ttrow"), head = el("div", "tthead");
      head.append(el("b", "ttyear", String(row.year)), el("span", "ttn", row.n + " finished" + (row.mean !== null ? " · average " + row.mean.toFixed(1) : "")));
      w.append(head);
      const chips = el("div", "tzchips");
      if(row.themes.length) for(const t of row.themes) chips.append(el("span", "tzcp", t.name + " " + tzX(t.lift)));
      else chips.append(el("span", "tzcp ttnone", "No theme stood out"));
      w.append(chips);
      if(row.best){ const b = el("button", "ttbest", "Best: " + tt(row.best)); b.onclick = () => openMedia(row.best.id); w.append(b); }
      body.append(w);
    }
    const bits = []; if(r.rising.length) bits.push("Rising since " + r.from + ": " + r.rising.join(", ")); if(r.fading.length) bits.push("Fading: " + r.fading.join(", "));
    if(bits.length) body.append(el("p", "tzfoot", bits.join(" · ") + "."));
  }).catch(() => { c.hidden = true; });
  return c;
}
