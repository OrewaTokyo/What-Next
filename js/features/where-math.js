/* js/features/where-math.js: the rules behind "Where to watch" / "Where to read" on the Details screen. AniList lists the streaming and reading sites for a
   title; this keeps the working ones, puts the services you marked as yours first, and says whether the title is on any of them.
   Pure functions. The screen part is in media.js. */

const WW_MAX_MINE = 24;   // how many services can be marked

// links: AniList externalLinks. mine: the names of the services you marked.
// Returns { items: [{ site, url, language, color, mine }], onMine: [site names], hasMine }.
function wwBuild(links, mine){
  const own = new Set((mine || []).map(s => String(s).toLowerCase()));
  const seen = new Set(), items = [];
  for(const l of links || []){
    if(!l || l.type !== "STREAMING" || l.isDisabled) continue;
    const url = String(l.url || ""), site = String(l.site || "").trim();
    if(!/^https?:\/\//i.test(url) || !site) continue;
    const key = site.toLowerCase() + "|" + url; if(seen.has(key)) continue; seen.add(key);
    items.push({ site, url, language: l.language ? String(l.language) : "", color: /^#[0-9a-f]{6}$/i.test(String(l.color || "")) ? l.color : "", mine: own.has(site.toLowerCase()) });
  }
  const first = items.filter(i => i.mine), rest = items.filter(i => !i.mine);   // AniList's order is kept inside each group
  const all = first.concat(rest);
  return { items: all, onMine: [...new Set(first.map(i => i.site))], hasMine: own.size > 0 };
}

// Marks or unmarks a service (not case sensitive). Returns a new list.
function wwToggle(mine, site){
  const s = String(site || "").trim(), low = s.toLowerCase(), list = (mine || []).map(String).filter(Boolean);
  if(!s) return list;
  if(list.some(x => x.toLowerCase() === low)) return list.filter(x => x.toLowerCase() !== low);
  return list.concat([s]).slice(-WW_MAX_MINE);
}

// One line for the top of the section, or "" when there is nothing to say.
function wwNote(b){
  if(!b.items.length) return "";
  if(!b.hasMine) return "Tap ☆ on the services you have. They will come first.";
  return b.onMine.length ? "On your services: " + b.onMine.join(", ") + "." : "Not on any of your services.";
}
