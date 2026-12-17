/* js/features/backup-math.js: the backup file behind Settings > Backup and restore.
   Your settings go into one piece of text that is locked with a passphrase (AES-GCM, key from PBKDF2), and come back out again.
   Pure functions: they take what they need as arguments, so they can be tested. The screen is backup.js. */

const BK_PREFIX = "WNBK1:";
const BK_ITER = 200000;                 // PBKDF2 rounds: slows down anyone guessing the passphrase
const BK_MIN_PASS = 6;
const BK_MAX_VALUE = 6 * 1024 * 1024;   // one saved value (a list background picture is the biggest)
const BK_MAX_TOTAL = 8 * 1024 * 1024;
// What is kept: how the app looks and behaves for you. Never the login, never saved lists or caches (they come back from AniList).
const BK_KEYS = ["wn_theme", "wn_app", "wn_ly", "wn_lf", "wn_cfg", "wn_notify", "wn_goal", "wn_blur", "wn_cz", "wn_dfilters", "wn_tlang", "wn_scorefmt", "wn_lybg",
  "wn_widgets", "wn_wg_pick", "wn_hide", "wn_lock", "wn_ts_threads", "wn_pickmem", "wn_streak"];

// What goes into the backup. read(key) gives the saved text of a key (or null); sync is the Triple Sync settings with its keys put back in.
function bkCollect(read, sync, user, now){
  const data = {};
  for(const k of BK_KEYS){ const v = read(k); if(typeof v === "string" && v !== "") data[k] = v; }
  return { app: "what-next", v: 1, at: now.toISOString(), user: user || "", data, sync: sync && typeof sync === "object" ? sync : null };
}

// A backup read back from text can't be trusted: only known keys, only text, only sensible sizes.
function bkClean(p){
  if(!p || typeof p !== "object" || p.app !== "what-next" || p.v !== 1 || !p.data || typeof p.data !== "object") throw new Error("That doesn't look like a What Next backup.");
  const data = {}; let total = 0;
  for(const k of BK_KEYS){
    const v = p.data[k]; if(typeof v !== "string" || v === "") continue;
    if(v.length > BK_MAX_VALUE) throw new Error("This backup has a value that is too large to be real.");
    total += v.length; data[k] = v;
  }
  if(total > BK_MAX_TOTAL) throw new Error("This backup is too large to be real.");
  const sync = p.sync && typeof p.sync === "object" && !Array.isArray(p.sync) ? p.sync : null;
  return { app: "what-next", v: 1, at: typeof p.at === "string" ? p.at : "", user: typeof p.user === "string" ? p.user : "", data, sync };
}

function bkSummary(p){
  const n = Object.keys(p.data).length + (p.sync ? 1 : 0);
  return { count: n, user: p.user, at: p.at, hasSync: !!p.sync, hasBackground: !!p.data.wn_lybg, hasLock: !!p.data.wn_lock };
}

const bkB64 = bytes => { let s = ""; for(let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s); };
const bkUnB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function bkKey(pass, salt, usage){
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: BK_ITER, hash: "SHA-256" }, raw, { name: "AES-GCM", length: 256 }, false, usage);
}

// The text you keep. The same backup locked twice gives different text (new random salt and iv each time).
async function bkPack(payload, pass){
  if(String(pass || "").length < BK_MIN_PASS) throw new Error("Choose a passphrase of at least " + BK_MIN_PASS + " characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await bkKey(pass, salt, ["encrypt"]);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(payload))));
  const out = new Uint8Array(28 + body.length); out.set(salt, 0); out.set(iv, 16); out.set(body, 28);
  return BK_PREFIX + bkB64(out);
}

// Text back to a clean backup. Pasted text often has spaces or line breaks added, so all white space is ignored.
async function bkUnpack(text, pass){
  const t = String(text || "").replace(/\s+/g, "");
  if(!t.startsWith(BK_PREFIX)) throw new Error("That doesn't look like a What Next backup.");
  let bytes; try{ bytes = bkUnB64(t.slice(BK_PREFIX.length)); }catch(_){ throw new Error("That doesn't look like a What Next backup."); }
  if(bytes.length < 29) throw new Error("That backup is cut short. Copy all of it and try again.");
  let plain;
  try{
    const key = await bkKey(String(pass || ""), bytes.slice(0, 16), ["decrypt"]);
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(16, 28) }, key, bytes.slice(28));
  }catch(_){ throw new Error("Wrong passphrase, or the backup was changed or cut short."); }
  let obj; try{ obj = JSON.parse(new TextDecoder().decode(plain)); }catch(_){ throw new Error("That doesn't look like a What Next backup."); }
  return bkClean(obj);
}
