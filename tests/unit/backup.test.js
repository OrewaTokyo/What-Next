// Unit tests for Settings > Backup and restore (js/features/backup-math.js): what is kept, the passphrase lock, and refusing bad input.
// Run: node tests/unit/backup.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), nodeCrypto = require("crypto");
const ROOT = path.join(__dirname, "../..");
const ctx = { console, Date, Math, Number, String, Array, Set, Map, JSON, Object, Uint8Array, TextEncoder, TextDecoder, btoa, atob, Error, crypto: nodeCrypto.webcrypto }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "js/features/backup-math.js"), "utf8"), ctx, { filename: "backup-math" });
const g = n => vm.runInContext(n, ctx);
let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n   got  " + JSON.stringify(got) + "\n   want " + JSON.stringify(want))); };
const yes = (name, cond) => eq(name, !!cond, true);
const fails = async (name, fn, text) => { let msg = ""; try{ await fn(); }catch(e){ msg = e.message; } eq(name, msg.includes(text), true); if(!msg.includes(text)) console.log("   message was: " + msg); };

(async () => {
  const store = { wn_theme: '{"id":"sakura"}', wn_goal: "5", wn_lybg: "data:image/png;base64,AAAA", wn_token: "SECRET-LOGIN", wn_uid: "7", wn_cache_x: "big", wn_ts: "{}", wn_ly: "" };
  const sync = { al: { clientId: "1", token: "TARGET-TOKEN" }, mal: { refresh: "R" }, dcUrl: "https://discord.com/api/webhooks/1/abc" };
  const p = g("bkCollect")(k => store[k] ?? null, sync, "Kai", new Date("2026-12-01T10:00:00Z"));
  eq("only the kept settings are collected", Object.keys(p.data).sort(), ["wn_goal", "wn_lybg", "wn_theme"]);
  yes("the login, the account id, caches and Triple Sync memory are never collected", !JSON.stringify(p).includes("SECRET-LOGIN") && !("wn_uid" in p.data) && !("wn_cache_x" in p.data) && !("wn_ts" in p.data));
  eq("empty values are skipped, the header is filled", [p.app, p.v, p.user, p.at], ["what-next", 1, "Kai", "2026-12-01T10:00:00.000Z"]);
  eq("Triple Sync settings travel with their keys", p.sync.al.token, "TARGET-TOKEN");
  eq("no Triple Sync settings: null", g("bkCollect")(() => null, null, "", new Date()).sync, null);

  // ---- locking and unlocking
  const text = await g("bkPack")(p, "correct horse");
  yes("the text starts with the backup marker", text.startsWith("WNBK1:"));
  yes("the secrets are not readable in the text", !text.includes("TARGET-TOKEN") && !Buffer.from(text.slice(6), "base64").toString("latin1").includes("TARGET-TOKEN") && !Buffer.from(text.slice(6), "base64").toString("latin1").includes("sakura"));
  const back = await g("bkUnpack")(text, "correct horse");
  eq("the right passphrase gives everything back", [back.data, back.sync, back.user], [p.data, p.sync, "Kai"]);
  eq("the same backup locked twice gives different text", (await g("bkPack")(p, "correct horse")) !== text, true);
  eq("pasted text with spaces and line breaks still opens", (await g("bkUnpack")("  " + text.replace(/(.{40})/g, "$1\n ") + "\n", "correct horse")).user, "Kai");
  await fails("a wrong passphrase is refused", () => g("bkUnpack")(text, "correct horsE"), "Wrong passphrase");
  await fails("an empty passphrase is refused", () => g("bkUnpack")(text, ""), "Wrong passphrase");
  await fails("a changed backup is refused", () => g("bkUnpack")(text.slice(0, -6) + (text.slice(-6) === "AAAAAA" ? "BBBBBB" : "AAAAAA"), "correct horse"), "Wrong passphrase");
  await fails("a cut-short backup is refused", () => g("bkUnpack")(text.slice(0, 20), "correct horse"), "cut short");
  await fails("other text is refused", () => g("bkUnpack")("hello there", "correct horse"), "doesn't look like a What Next backup");
  await fails("nothing is refused", () => g("bkUnpack")("", "x"), "doesn't look like a What Next backup");
  await fails("a short passphrase can't lock a backup", () => g("bkPack")(p, "abc"), "at least 6");

  // ---- a backup from outside can't be trusted
  const dirty = { app: "what-next", v: 1, at: 5, user: 9, data: { wn_goal: "3", wn_token: "EVIL", wn_uid: "1", wn_theme: 42, wn_lock: "" }, sync: [1, 2] };
  const c = g("bkClean")(dirty);
  eq("unknown keys, non-text values and empty values are dropped", c.data, { wn_goal: "3" });
  eq("odd header values and a list as sync are cleaned", [c.at, c.user, c.sync], ["", "", null]);
  await fails("another app's file is refused", async () => g("bkClean")({ app: "other", v: 1, data: {} }), "doesn't look like");
  await fails("a future version is refused", async () => g("bkClean")({ app: "what-next", v: 2, data: {} }), "doesn't look like");
  await fails("a huge value is refused", async () => g("bkClean")({ app: "what-next", v: 1, data: { wn_lybg: "x".repeat(6 * 1024 * 1024 + 1) } }), "too large");
  await fails("a huge total is refused", async () => g("bkClean")({ app: "what-next", v: 1, data: { wn_lybg: "x".repeat(5 * 1024 * 1024), wn_theme: "y".repeat(5 * 1024 * 1024) } }), "too large");
  eq("the summary counts settings and names what is included", g("bkSummary")(back), { count: 4, user: "Kai", at: "2026-12-01T10:00:00.000Z", hasSync: true, hasBackground: true, hasLock: false });
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
