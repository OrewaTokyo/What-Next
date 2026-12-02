/* js/features/reco-math.js: which of a title's AniList recommendations to show on its page, and what to call the row.
   Pure functions (the page is drawn in media.js). AniList's own recommendations are voted by its users; here they are cleaned up for you:
   what is already on your lists is left out, downvoted ones are left out, and 18+ titles only appear on an 18+ title's page. */

const RECO_MAX = 12;

// The row's heading, from what you think of the title whose page it is (m.mediaListEntry is your own entry, or null).
function recoTitle(entry, name){
  if(!entry) return "Recommendations";
  if(entry.score >= 80) return "Because you loved " + name;
  if(entry.status === "COMPLETED" || entry.status === "REPEATING") return "Because you finished " + name;
  return "More like " + name;
}

// m: the media from MEDIA_Q (with recommendations.nodes). name: its title as the app shows it.
function recoBuild(m, name){
  const nodes = (m && m.recommendations && m.recommendations.nodes) || [], seen = new Set(), items = [];
  let onList = 0;
  for(const n of nodes){
    const r = n && n.mediaRecommendation;
    if(!r || !r.id || r.id === m.id || seen.has(r.id)) continue;
    seen.add(r.id);
    if(n.rating < 0) continue;                      // the people who voted on AniList said no
    if(r.isAdult && !m.isAdult) continue;           // 18+ only next to an 18+ title
    if(r.mediaListEntry && r.mediaListEntry.status){ onList++; continue; }
    items.push({ r, rating: n.rating || 0 });
  }
  return { title: recoTitle(m && m.mediaListEntry, name), items: items.slice(0, RECO_MAX), onList };
}
