/* js/features/backlog-math.js: the numbers behind the Backlog planner (Profile > Backlog planner): how long your plan-to-watch and plan-to-read
   lists really are, and when you would be through them at a given pace. Pure functions: lists and a clock go in, plain results come out.
   The screen is backlog.js. */

const BL_F = "status priority completedAt{year month day} media{id isAdult format status episodes duration chapters title{romaji english native} coverImage{large}}";
const BL_DEFAULT_EPISODE = 24;   // minutes an episode counts as when AniList doesn't know its length
const BL_CHAPTER = 6;            // minutes a manga chapter counts as (AniList has no reading time)
const BL_WINDOW = 90;            // your own pace is measured over the last 90 days
const BL_PACES = [30, 60, 120];  // minutes a day, the choices next to "your pace"
const BL_FALLBACK = 60;          // minutes a day when you have finished nothing lately

// Minutes needed for one title, or null when its length isn't known (still airing or publishing with no total yet).
function blMinutes(m, kind){
  if(!m) return null;
  if(kind === "anime") return m.episodes > 0 ? m.episodes * (m.duration > 0 ? m.duration : BL_DEFAULT_EPISODE) : null;
  return m.chapters > 0 ? m.chapters * BL_CHAPTER : null;
}

// Your usual minutes a day, from what you finished in the last 90 days (anime and manga together). 0 when nothing was finished.
function blPace(anime, manga, now){
  const from = now - BL_WINDOW * 86400000; let total = 0;
  const add = (list, kind) => { for(const e of list || []){
    const c = e && e.status === "COMPLETED" && e.completedAt; if(!c || !c.year || !c.month || !c.day) continue;
    const t = new Date(c.year, c.month - 1, c.day).getTime(); if(!(t >= from && t <= now + 86400000)) continue;
    total += blMinutes(e.media, kind) || 0;
  } };
  add(anime, "anime"); add(manga, "manga");
  return Math.round(total / BL_WINDOW);
}

// The plan-to-watch and plan-to-read titles with their lengths. Titles that are not out yet or were cancelled are not part of a backlog.
function blItems(list, kind){
  const out = [];
  for(const e of list || []){
    if(!e || !e.media || e.status !== "PLANNING") continue;
    if(e.media.status === "NOT_YET_RELEASED" || e.media.status === "CANCELLED") continue;
    out.push({ e, m: e.media, kind, minutes: blMinutes(e.media, kind), priority: e.priority || 0 });
  }
  return out;
}

function blBuild(anime, manga, now){
  const a = blItems(anime, "anime"), m = blItems(manga, "manga"), all = a.concat(m);
  const sum = l => l.reduce((s, x) => s + (x.minutes || 0), 0);
  const pace = blPace(anime, manga, now);
  return {
    items: all, unknown: all.filter(x => x.minutes === null).length,
    anime: { n: a.length, minutes: sum(a), episodes: a.reduce((s, x) => s + (x.m.episodes || 0), 0) },
    manga: { n: m.length, minutes: sum(m), chapters: m.reduce((s, x) => s + (x.m.chapters || 0), 0) },
    total: sum(all), pace, paceUsed: pace > 0 ? pace : BL_FALLBACK, paceKnown: pace > 0
  };
}

// The day you would be through minutes of watching and reading at this many minutes a day (starting today).
function blDone(now, minutes, perDay){
  const d = new Date(now); d.setHours(12, 0, 0, 0);   // noon keeps clock changes from moving the day
  d.setDate(d.getDate() + Math.ceil(minutes / Math.max(1, perDay)));
  return d.getTime();
}

// The queue in order, each title with the day it would be done. order: "PRIORITY" (your AniList priority, high first) or "SHORT" (shortest first).
// Titles of unknown length go last and have no day.
function blQueue(items, order, perDay, now){
  const known = items.filter(x => x.minutes !== null), unknown = items.filter(x => x.minutes === null);
  const tie = (p, q) => p.m.id - q.m.id;
  const cmp = order === "SHORT" ? (p, q) => p.minutes - q.minutes || q.priority - p.priority || tie(p, q) : (p, q) => q.priority - p.priority || p.minutes - q.minutes || tie(p, q);
  known.sort(cmp); unknown.sort((p, q) => q.priority - p.priority || tie(p, q));
  let cum = 0;
  return known.map(x => { cum += x.minutes; return Object.assign({ done: blDone(now, cum, perDay) }, x); }).concat(unknown.map(x => Object.assign({ done: null }, x)));
}

function blHours(minutes){ return minutes >= 600 ? String(Math.round(minutes / 60)) : (Math.round(minutes / 6) / 10).toString(); }   // 14 -> "14", 2.5 hours -> "2.5"
function blDays(minutes, perDay){ return Math.ceil(minutes / Math.max(1, perDay)); }
