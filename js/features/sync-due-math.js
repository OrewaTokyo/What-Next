/* js/features/sync-due-math.js: when to remind you that a Triple Sync is due (the phone notification is set up in sync-due.js).
   A sync can only run while the app is open, so this does not sync by itself: it nudges you to open the app, and opening the app
   starts the automatic sync. Pure functions, so they can be tested. */

const SD_ID = 2000000001;            // the notification's own id; release reminders use smaller ones and never touch this one
const SD_FROM = 8, SD_TO = 22;       // the reminder never arrives before 8:00 or from 22:00; it waits for 9:00
const SD_SOON = 15 * 60 * 1000;      // when a sync is already overdue, the reminder comes in 15 minutes, not at once

// The moment (in ms) to remind: when the last sync is older than the chosen hours, moved out of the night.
function sdAt(lastRun, hours, now){
  const every = Number(hours) >= 1 ? Number(hours) : 1;   // a missing or bad number counts as one hour
  let t = Math.max(lastRun + every * 3600000, now + SD_SOON);
  const d = new Date(t), h = d.getHours();
  if(h >= SD_TO){ d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); t = d.getTime(); }
  else if(h < SD_FROM){ d.setHours(9, 0, 0, 0); t = d.getTime(); }
  return t;
}

// cfg is the Triple Sync settings, mems the saved memory of each kind (anime, manga). Returns { at } or null (no reminder).
function sdPlan(cfg, mems, now){
  if(!cfg || !cfg.auto || cfg.dueRemind === false) return null;
  const runs = (mems || []).map(m => m && Number(m.last_run)).filter(n => n > 0);
  if(!runs.length) return null;   // the first sync is always started by hand, so there is nothing to be late with
  return { at: sdAt(Math.min(...runs), Number(cfg.autoHours) || 3, now) };
}

const sdBody = hours => "A sync of your AniList lists is due (every " + hours + (hours === 1 ? " hour" : " hours") + "). Open What Next and it starts by itself.";
