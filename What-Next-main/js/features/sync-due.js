/* js/features/sync-due.js: sets up the "Triple Sync is due" phone notification (when it comes is worked out in sync-due-math.js).
   One notification at a time: every time a sync finishes, settings change, or the app opens, the old one is replaced by a new one. */

let sdTimer = 0;
function sdSoon(ms){ clearTimeout(sdTimer); sdTimer = setTimeout(sdGo, ms || 2000); }

async function sdGo(){
  const LN = typeof nfLocal === "function" ? nfLocal() : null; if(!LN) return;   // only the Android app has phone notifications
  try{
    try{ await LN.cancel({ notifications: [{ id: SD_ID }] }); }catch(_){}
    const c = typeof advancedOn === "function" && advancedOn() && auth.token ? tsCfg() : null;
    const plan = c && sdPlan(c, [tsMem("anime"), tsMem("manga")], Date.now());
    if(!plan) return;
    if(!(await nfAllowed(LN, false, false))) return;   // never asks for permission by itself; Notifications settings does that
    try{ await LN.createChannel({ id: "wn_sync", name: "Sync reminders", description: "When a Triple Sync is due", importance: 3, visibility: 1 }); }catch(_){}
    const hours = Number(c.autoHours) || 3;
    await LN.schedule({ notifications: [{ id: SD_ID, title: "AniList Triple Sync", body: sdBody(hours), channelId: "wn_sync", smallIcon: "ic_stat_whatnext", schedule: { at: new Date(plan.at), allowWhileIdle: true }, extra: { sync: 1 } }] });
  }catch(_){}
}
