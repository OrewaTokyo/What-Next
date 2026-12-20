/* js/features/taste-dna.js: the three newer cards of the taste report (Overview tab): Your taste DNA (a six-point chart), the badges you have earned,
   and what changed since your last report. The rules are in taste-dna-math.js. Each report you open is also saved (numbers only) so the next one can be compared. */

const TD_NS = "http://www.w3.org/2000/svg";
function tdSvg(tag, attrs){ const n = document.createElementNS(TD_NS, tag); for(const k in attrs) n.setAttribute(k, attrs[k]); return n; }

// The six scores as a radar chart. 50 is the average fan; a score that could not be measured is drawn hollow at 50.
function tdRadar(axes){
  const C = 150, R = 92, n = axes.length, ang = i => -Math.PI / 2 + i * 2 * Math.PI / n, pt = (i, r) => [C + r * Math.cos(ang(i)), C + r * Math.sin(ang(i))];
  const svg = tdSvg("svg", { viewBox: "0 0 300 300", class: "tdsvg", role: "img", "aria-label": "Taste DNA: " + axes.map(a => a.label + " " + (a.known ? a.value : "unknown")).join(", ") });
  for(const f of [0.25, 0.5, 0.75, 1]) svg.append(tdSvg("polygon", { class: "tdring" + (f === 0.5 ? " mid" : ""), points: axes.map((_, i) => pt(i, R * f).map(v => v.toFixed(1)).join(",")).join(" ") }));
  axes.forEach((a, i) => {
    const [x, y] = pt(i, R); svg.append(tdSvg("line", { class: "tdspoke", x1: C, y1: C, x2: x.toFixed(1), y2: y.toFixed(1) }));
    const [lx, ly] = pt(i, R + 20), t = tdSvg("text", { class: "tdlab", x: lx.toFixed(1), y: (ly + 4).toFixed(1), "text-anchor": lx < C - 8 ? "end" : lx > C + 8 ? "start" : "middle" });
    t.textContent = a.label; svg.append(t);
  });
  svg.append(tdSvg("polygon", { class: "tdarea", points: axes.map((a, i) => pt(i, R * a.value / 100).map(v => v.toFixed(1)).join(",")).join(" ") }));
  axes.forEach((a, i) => { const [x, y] = pt(i, R * a.value / 100); svg.append(tdSvg("circle", { class: "tddot" + (a.known ? "" : " unk"), cx: x.toFixed(1), cy: y.toFixed(1), r: 4.5 })); });
  return svg;
}

function tdDna(rep){
  const axes = tdAxes(rep), c = el("div", "tzcard tddna");
  c.append(el("span", "tzk", "Taste DNA"), el("h3", "tzbig sm", "Your taste, in six scores"), tdRadar(axes));
  const grid = el("div", "tdvals");
  for(const a of axes){ const v = el("div", "tdv" + (a.known ? "" : " unk")); v.append(el("b", null, a.known ? String(a.value) : "?"), el("span", null, a.label)); grid.append(v); }
  c.append(grid, el("p", "tzfoot", "50 is the average fan. Higher means more of it: a high Mainstream score sticks to the big hits, a low one digs deeper. A “?” means the report cannot measure it yet (it needs at least " + TZ_MIN_SCORED + " rated titles)."));
  return c;
}
function tdBadgeCard(rep){
  const list = tdBadges(rep); if(!list.length) return null;
  const c = el("div", "tzcard"); c.append(el("span", "tzk", "Badges"), el("h3", "tzbig sm", "What your list has earned"));
  const grid = el("div", "tdbadges");
  for(const b of list){ const t = el("div", "tdbadge"), tx = el("span"); tx.append(el("b", null, b.name), el("small", null, b.line)); t.append(el("i", null, b.icon), tx); grid.append(t); }
  c.append(grid); return c;
}
function tdSinceCard(rep, kind){
  const c = el("div", "tzcard"); c.append(el("span", "tzk", "Since your last report"));
  const cur = tdSnapshot(rep, Date.now()), saved = LS(TD_KEY, {})[kind], d = tdDiff(saved, cur);
  if(!d){ c.append(el("p", "tzlead", "This report is saved on your phone. Open it again in a few days and it will show what changed: your archetype, your type and how far each slider moved.")); return c; }
  c.append(el("h3", "tzbig sm", "Compared with " + d.days + (d.days === 1 ? " day" : " days") + " ago"));
  const lines = tdLines(d);
  if(lines.length === 1 && !d.archChanged) lines.push({ icon: "🟰", text: "Your sliders have barely moved" });
  for(const l of lines){ const r = el("div", "tzins"), t = el("div"); t.append(el("b", null, l.text)); r.append(el("i", null, l.icon), t); c.append(r); }
  return c;
}
// The cards for the Overview tab.
function tdCards(rep, kind){ return [tdDna(rep), tdBadgeCard(rep), tdSinceCard(rep, kind)].filter(Boolean); }

// Save this report (numbers only) so a later one can be compared with it.
function tdRecord(rep, kind){
  try{ const all = LS(TD_KEY, {}); all[kind] = tdAdd(all[kind], tdSnapshot(rep, Date.now())); LSset(TD_KEY, all); }catch(_){ warnStorage("your taste history"); }
}
