/* js/features/backup.js: Settings > Backup and restore. Locks your settings with a passphrase into one piece of text (maths in backup-math.js)
   that you copy or share, and puts it back on this or another phone. Nothing is sent anywhere. */

const bk = { found: null };

function bkSay(id, text){ $(id).textContent = text || ""; }
function bkReset(){
  bk.found = null; $("#bkFound").replaceChildren(); $("#bkOut").hidden = true; $("#bkOut").value = "";
  for(const id of ["#bkPass", "#bkText", "#bkPass2"]) $(id).value = "";
  bkSay("#bkMsg", ""); bkSay("#bkMsg2", "");
}

// The text to keep, or null (with the reason on the screen).
async function bkMake(){
  const pass = $("#bkPass").value;
  if(pass.length < BK_MIN_PASS){ bkSay("#bkMsg", "Choose a passphrase of at least " + BK_MIN_PASS + " characters."); return null; }
  bkSay("#bkMsg", "Locking your settings…");
  try{
    const sync = typeof tsCfg === "function" ? tsCfg() : null;
    const text = await bkPack(bkCollect(k => { try{ return localStorage.getItem(k); }catch(_){ return null; } }, sync, state.user, new Date()), pass);
    bkSay("#bkMsg", ""); return text;
  }catch(err){ bkSay("#bkMsg", (err && err.message) || "Couldn't make the backup."); return null; }
}

async function bkCopy(){
  const text = await bkMake(); if(!text) return;
  try{ await navigator.clipboard.writeText(text); bkSay("#bkMsg", "Backup copied. Paste it somewhere safe, like a note to yourself or your cloud drive."); }
  catch(_){ const o = $("#bkOut"); o.value = text; o.hidden = false; o.focus(); o.select(); bkSay("#bkMsg", "Couldn't copy by itself. Select all of the text below and copy it."); }
}

async function bkShare(){
  const text = await bkMake(); if(!text) return;
  const name = "what-next-backup-" + new Date().toISOString().slice(0, 10) + ".txt";
  try{
    const file = new File([text], name, { type: "text/plain" });
    if(navigator.canShare && navigator.canShare({ files: [file] })){ await navigator.share({ files: [file], title: "What Next backup" }); bkSay("#bkMsg", "Backup shared."); return; }
  }catch(e){ if(e && e.name === "AbortError") return; }
  try{
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = name; document.body.append(a); a.click(); a.remove();
    bkSay("#bkMsg", "Backup saved as " + name + ". If nothing was saved, use Copy backup instead."); return;
  }catch(_){}
  const o = $("#bkOut"); o.value = text; o.hidden = false; bkSay("#bkMsg", "Couldn't save a file here. Select all of the text below and copy it.");
}

async function bkCheck(){
  bk.found = null; $("#bkFound").replaceChildren(); bkSay("#bkMsg2", "Opening the backup…");
  try{
    const p = await bkUnpack($("#bkText").value, $("#bkPass2").value), s = bkSummary(p);
    bk.found = p; bkSay("#bkMsg2", "");
    const box = el("div", "bkfound");
    const when = s.at ? new Date(s.at).toLocaleDateString() : "";
    box.append(el("p", null, "Backup" + (s.user ? " of " + s.user : "") + (when ? " from " + when : "") + " with " + s.count + " saved settings."));
    const bits = []; if(s.hasSync) bits.push("Triple Sync setup"); if(s.hasLock) bits.push("PIN lock"); if(s.hasBackground) bits.push("list background");
    if(bits.length) box.append(el("p", null, "Includes: " + bits.join(", ") + "."));
    if(s.user && state.user && s.user.toLowerCase() !== String(state.user).toLowerCase()) box.append(el("p", "bkwarn", "This backup is from " + s.user + ", and you are signed in as " + state.user + ". You can still restore it."));
    box.append(el("p", null, "Restoring replaces these settings on this phone. Your AniList lists are not touched."));
    const go = el("button", "go", "Restore these settings"); go.onclick = bkRestore; box.append(go);
    $("#bkFound").append(box);
  }catch(err){ bkSay("#bkMsg2", (err && err.message) || "Couldn't open the backup."); }
}

async function bkRestore(){
  const p = bk.found; if(!p) return;
  try{
    for(const [k, v] of Object.entries(p.data)) localStorage.setItem(k, v);
    if(p.sync && typeof tsWrite === "function") tsWrite(Object.assign({}, typeof TS_DEF !== "undefined" ? TS_DEF : {}, p.sync));
    bkSay("#bkMsg2", "Restored " + bkSummary(p).count + " settings. Reloading…"); $("#bkFound").replaceChildren();
    const wait = typeof vault !== "undefined" && vault.queue ? vault.queue : Promise.resolve();
    await Promise.race([wait, new Promise(r => setTimeout(r, 2500))]);   // the secret keys are written to the secure store first
    setTimeout(() => location.reload(), 600);
  }catch(err){ bkSay("#bkMsg2", "Couldn't restore everything: " + ((err && err.message) || "unknown error")); }
}

$("#bkCopy").onclick = bkCopy;
$("#bkShare").onclick = bkShare;
$("#bkOpen").onclick = bkCheck;
$("#bkPick").onclick = () => $("#bkFile").click();
$("#bkFile").onchange = async () => { const f = $("#bkFile").files[0]; if(!f) return; try{ $("#bkText").value = await f.text(); bkSay("#bkMsg2", "File loaded. Now type the passphrase and tap Check backup."); }catch(_){ bkSay("#bkMsg2", "Couldn't read that file."); } $("#bkFile").value = ""; };
