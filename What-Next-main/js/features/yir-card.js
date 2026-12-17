/* js/features/yir-card.js: lays out the shareable Year in Review picture (1080 pixels wide) as a list of drawing commands.
   Same idea as taste-card.js (and it uses TC_W and TC_C from there): no canvas here, text sizes come in through opt.measure(text, size, weight),
   so the layout can be tested. Commands: rect {x,y,w,h,r,f,s,sw}, circ {x,y,r,f}, text {s,x,y,size,w,c,a,ls}, img {u,x,y,w,h,r,fb}. */

function ycPlan(rep, who, opt){
  const M = opt.measure, acc = opt.acc || "#8B7CFF", cmds = [], urls = new Set(), IN = TC_W - 2 * TC_M;
  const rect = (x, y, w, h, r, f) => cmds.push({ t: "rect", x, y, w, h, r: r || 0, f: f || null, s: null, sw: 0 });
  const text = (s, x, y, size, w, c, a, ls) => cmds.push({ t: "text", s: String(s), x, y, size, w, c, a: a || "left", ls: ls || 0 });
  const img = (u, x, y, w, h, r, fb) => { if(u) urls.add(u); cmds.push({ t: "img", u: u || "", x, y, w, h, r, fb: (fb || "").slice(0, 1).toUpperCase() }); };
  const fit = (s, size, w, maxW) => { s = String(s); if(M(s, size, w) <= maxW) return s; while(s.length > 1 && M(s + "…", size, w) > maxW) s = s.slice(0, -1); return s.trimEnd() + "…"; };
  const label = (s, x, y) => text(s.toUpperCase(), x, y, 20, 700, TC_C.mute, "left", 1.5);
  const bg = { t: "rect", x: 0, y: 0, w: TC_W, h: 0, r: 0, f: TC_C.bg, s: null, sw: 0 }; cmds.push(bg);   // the height is set at the end

  // ---- header
  img(who.avatar, TC_M, 64, 72, 72, 18, who.name);
  text(fit(who.name || "", 34, 700, 560), 148, 112, 34, 700, TC_C.ink);
  text("What Next?", TC_W - TC_M, 114, 40, 800, TC_C.ink, "right");
  text("YOUR YEAR IN ANIME AND MANGA", TC_M, 214, 22, 600, TC_C.mute, "left", 2);
  text(String(rep.year), TC_M, 322, 128, 900, acc);
  let y = 380;

  // ---- four numbers
  const half = (IN - 24) / 2, tiles = [
    [yirNum(rep.titles), "titles finished"],
    [rep.anime.n ? "~" + yirNum(yirHours(rep)) : "0", "hours of anime"],
    [yirNum(rep.manga.chapters), "manga chapters read"],
    [rep.mean !== null ? rep.mean.toFixed(1) : "–", "average score"]
  ];
  tiles.forEach((t, i) => {
    const x = TC_M + (i % 2) * (half + 24), ty = y + Math.floor(i / 2) * 224;
    rect(x, ty, half, 200, 28, TC_C.card);
    text(fit(t[0], 92, 900, half - 56), x + 28, ty + 112, 92, 900, TC_C.ink);
    text(t[1], x + 28, ty + 160, 26, 600, TC_C.mute);
  });
  y += 2 * 224 + 16;

  // ---- top genres
  if(rep.genres.length){
    const h = 96 + rep.genres.length * 58;
    rect(TC_M, y, IN, h, 28, TC_C.card); label("Top genres", TC_M + 32, y + 52);
    rep.genres.forEach((g, i) => {
      const gy = y + 100 + i * 58;
      text(fit(g.name, 28, 600, 250), TC_M + 32, gy + 26, 28, 600, TC_C.soft);
      rect(TC_M + 310, gy + 4, 520, 26, 13, TC_C.track); rect(TC_M + 310, gy + 4, Math.max(26, Math.round(520 * g.w)), 26, 13, "grad");
      text(g.pct + "%", TC_M + IN - 32, gy + 28, 26, 700, TC_C.ink, "right");
    });
    y += h + 24;
  }

  // ---- by month
  {
    const h = 330, bx = TC_M + 40, bw = (IN - 80) / 12, max = Math.max(...rep.months, 1);
    rect(TC_M, y, IN, h, 28, TC_C.card); label("Finished each month", TC_M + 32, y + 52);
    rep.months.forEach((n, i) => {
      const bh = n ? Math.max(8, Math.round(n / max * 150)) : 4, x = bx + i * bw;
      rect(x + 6, y + 232 - bh, bw - 12, bh, 8, rep.busiest && rep.busiest.index === i ? "grad" : TC_C.line);
      text(YIR_MONTHS[i].slice(0, 1), x + bw / 2, y + 276, 24, 600, TC_C.mute, "center");
    });
    if(rep.busiest) text("Busiest: " + rep.busiest.label + " (" + rep.busiest.n + ")", TC_M + IN - 32, y + 52, 24, 600, TC_C.soft, "right");
    y += h + 24;
  }

  // ---- best of the year
  if(rep.top.length){
    const cw = 296, gap = (IN - 3 * cw) / 2, ch = 420;
    label("Best of the year", TC_M, y + 28); y += 56;
    rep.top.forEach((t, i) => {
      const x = TC_M + i * (cw + gap);
      img(t.m.coverImage && t.m.coverImage.large, x, y, cw, ch, 24, tt(t.m));
      text(fit(tt(t.m), 24, 700, cw), x, y + ch + 38, 24, 700, TC_C.ink);
      text("★ " + t.score.toFixed(1), x, y + ch + 74, 26, 800, acc);
    });
    y += ch + 74 + 40;
  }

  // ---- first and last
  if(rep.first){
    const line = rep.last ? "Started the year with " + tt(rep.first) + " and ended it with " + tt(rep.last) + "." : "Your first finish of the year: " + tt(rep.first) + ".";
    const a = fit(line, 26, 500, IN); text(a, TC_M, y + 26, 26, 500, TC_C.soft); y += 70;
  }
  text("Made with What Next?", TC_W / 2, y + 20, 22, 600, TC_C.mute, "center");
  bg.h = y + 64;
  return { w: TC_W, h: bg.h, cmds, urls: [...urls] };
}
