/* js/features/taste-dna-math.js: three additions to the taste report, worked out from the report that is already built (`rep`, see taste-math.js and
   taste-insights.js): the **Taste DNA** (six scores for a chart), the **badges** you have earned, and **what changed since your last report**.
   Pure functions. The screen part is in taste-dna.js. */

const TD_KEY = "wn_taste_hist", TD_MAX = 12;   // up to 12 saved reports per list: numbers only, never titles beyond the archetype name
const TD_GAP = 20 * 3600000;                   // reports less than this far apart count as the same day (the newer replaces the older)
const TD_PAIRS = [["More niche", "More mainstream"], ["More retro", "Fresher"], ["More diverse", "More specialised"], ["More contrarian", "More aligned"]];

const tdPct = p => Math.round(Math.max(0, Math.min(1, p)) * 100);
const tdVibe = (rep, name) => (rep.vibes || []).find(v => v.right && v.right.name === name);

// Six scores, 0 to 100, for the chart. known:false means it could not be measured (the score is 50 and the chart draws it as such).
function tdAxes(rep){
  const a = rep.axes || [], out = [];
  const add = (key, label, pos, known) => out.push({ key, label, value: tdPct(pos === undefined ? 0.5 : pos), known: known !== false && pos !== undefined });
  add("pop", "Mainstream", a[0] && a[0].pos, a[0] && a[0].known);
  add("year", "Fresh", a[1] && a[1].pos, a[1] && a[1].known);
  add("spread", "Focused", a[2] && a[2].pos, a[2] && a[2].known);
  add("taste", "Agreeing", a[3] && a[3].pos, a[3] && a[3].known);
  const w = tdVibe(rep, "Wholesome"), b = tdVibe(rep, "Brain");
  add("wholesome", "Wholesome", w && w.pos, !!w); add("brain", "Cerebral", b && b.pos, !!b);
  return out;
}

// The badges you have earned, strongest first, at most 8. Each only when the report supports it.
function tdBadges(rep){
  const a = rep.axes || [], x = rep.extra || {}, out = [], add = (icon, name, line, strength) => out.push({ icon, name, line, strength });
  const pos = i => a[i] && a[i].known !== false ? a[i].pos : 0.5, far = p => Math.abs(p - 0.5) * 2;   // 0 in the middle, 1 at the edge
  if(rep.arch && rep.arch.tag && rep.arch.lift >= 3) add("🎯", "Devoted to " + rep.arch.tag, "You like it " + tzX(rep.arch.lift) + " more than the average fan.", Math.min(1, Math.log(rep.arch.lift) / Math.log(8)));
  const gems = (rep.gems || []).filter(g => g.label).length;
  if(gems >= 2) add("💎", "Hidden-gem hunter", gems + " of your favourites are rare finds.", Math.min(1, gems / 6));
  if(pos(0) <= 0.3) add("🕳️", "Deep-cut digger", "You go well beyond the most popular titles.", far(pos(0)));
  if(pos(0) >= 0.7) add("🎉", "Crowd-pleaser", "You stay close to the big hits.", far(pos(0)));
  if(pos(1) >= 0.7) add("🆕", "Trend chaser", "Your list leans to newer titles.", far(pos(1)));
  if(pos(1) <= 0.3) add("📼", "Old soul", "Your list leans to the classics.", far(pos(1)));
  if(pos(2) >= 0.7) add("🔬", "Specialist", "A few favourite genres make up most of your list.", far(pos(2)));
  if(pos(2) <= 0.3) add("🍽️", "Omnivore", "You roam across many genres.", far(pos(2)));
  if(a[3] && a[3].known && pos(3) <= 0.3) add("🦊", "Contrarian", "You often rate differently from other fans.", far(pos(3)));
  if(x.style && x.style.known && x.style.label === "Generous") add("🌟", "Generous rater", "You score above other fans on the same titles.", 0.6);
  if(x.style && x.style.known && x.style.label === "Tough") add("🧐", "Tough critic", "You score below other fans on the same titles.", 0.6);
  if(x.finish && x.finish.known && x.finish.label === "Finisher") add("✅", "Finisher", x.finish.pct + "% of what you start, you finish.", Math.min(1, x.finish.rate));
  if(x.finish && x.finish.known && x.finish.label === "Sampler") add("🚪", "Sampler", "You try a lot and drop what does not click.", 1 - Math.min(1, x.finish.rate));
  if(rep.n >= 300) add("🏆", "Veteran", rep.n + " titles on your list.", 0.9); else if(rep.n >= 100) add("📚", "Collector", rep.n + " titles on your list.", 0.5);
  return out.sort((p, q) => q.strength - p.strength || p.name.localeCompare(q.name)).slice(0, 8);
}

// What a saved report keeps: counts and positions, so reports can be compared later.
function tdSnapshot(rep, now){
  return { at: now, n: rep.n, scored: rep.scored, code: rep.code, type: rep.typeName, arch: rep.arch.name, tag: rep.arch.tag || "",
    axes: (rep.axes || []).map(a => a.known === false ? null : tdPct(a.pos)) };
}
// Newest first, at most 12. A report less than about a day after the last one replaces it.
function tdAdd(list, snap){
  const l = Array.isArray(list) ? list.filter(s => s && s.at > 0) : [];
  if(l.length && snap.at - l[0].at < TD_GAP) l.shift();
  return [snap].concat(l).slice(0, TD_MAX);
}

// What changed since the last report from an earlier day: { days, archChanged, from, to, typeChanged, typeFrom, typeTo, moves: [{ text, delta }], newTitles } or null.
function tdDiff(list, cur){
  const ref = (Array.isArray(list) ? list : []).find(s => s && s.at > 0 && cur.at - s.at >= TD_GAP);
  if(!ref) return null;
  const moves = [];
  (cur.axes || []).forEach((v, i) => {
    const w = (ref.axes || [])[i]; if(v === null || w === null || w === undefined || !TD_PAIRS[i]) return;
    const d = v - w; if(Math.abs(d) >= 5) moves.push({ text: TD_PAIRS[i][d > 0 ? 1 : 0], delta: d });
  });
  moves.sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta));
  return { days: Math.max(1, Math.round((cur.at - ref.at) / 86400000)), archChanged: ref.arch !== cur.arch, from: ref.arch, to: cur.arch,
    typeChanged: ref.code !== cur.code, typeFrom: ref.code, typeTo: cur.code, moves: moves.slice(0, 3), newTitles: cur.n - ref.n };
}

// The diff as short lines for the screen ([] when nothing changed).
function tdLines(d){
  if(!d) return [];
  const out = [];
  out.push(d.archChanged ? { icon: "🔄", text: "Archetype: now " + d.to + " (was " + d.from + ")" } : { icon: "✅", text: "Archetype: still " + d.to });
  if(d.typeChanged) out.push({ icon: "🔤", text: "Type: " + d.typeFrom + " → " + d.typeTo });
  for(const m of d.moves) out.push({ icon: m.delta > 0 ? "↗️" : "↘️", text: m.text + " (" + (m.delta > 0 ? "+" : "−") + Math.abs(m.delta) + " points)" });
  if(d.newTitles > 0) out.push({ icon: "➕", text: d.newTitles + (d.newTitles === 1 ? " new title" : " new titles") + " in the report" });
  else if(d.newTitles < 0) out.push({ icon: "➖", text: Math.abs(d.newTitles) + (d.newTitles === -1 ? " title" : " titles") + " fewer in the report" });
  return out;
}
