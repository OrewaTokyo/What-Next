/* js/features/ui.js: the small behaviours of the redesigned screens: the tabs on Profile and the current-theme row in App Settings.
   The look is in css/polish.css. */

// ---- Profile: Overview / Favourites / Tendencies. One panel shows at a time; the choice is kept while the app is open.
function pfPanel(name){
  document.querySelectorAll("#pfSeg button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.p === name)));
  document.querySelectorAll("#profile .pfpanel").forEach(p => { p.hidden = p.id !== "pfp-" + name; });
}
$("#pfSeg").addEventListener("click", ev => { const b = ev.target.closest("button[data-p]"); if(b) pfPanel(b.dataset.p); });

// ---- App Settings: the row that names the theme in use (the full theme library opens under it)
function thSummary(){
  const nm = $("#thCurName"), sw = $("#thCurSw"); if(!nm || !sw) return;
  const id = themeId(); let cur = null;
  for(const c of themeCategories()) for(const t of c.themes) if(t.id === id) cur = t;
  nm.textContent = cur ? cur.name : "Theme";
  if(cur){ sw.style.setProperty("--t0", cur.v["--bg"]); sw.style.setProperty("--t1", cur.g[0]); sw.style.setProperty("--t2", cur.g[1]); }
}
thSummary();
