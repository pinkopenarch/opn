/* Admin extras: Cache & database cleaner */
const V = "https://www.gstatic.com/firebasejs/10.12.2/";
const cfg = window.FIREBASE_CONFIG;
const cleanRoot = document.querySelector("#clean-root");
if (!cfg?.projectId || !cleanRoot) throw new Error("Admin tools unavailable");

const [{ initializeApp, getApps }, { getAuth }, F] = await Promise.all([
  import(V + "firebase-app.js"),
  import(V + "firebase-auth.js"),
  import(V + "firebase-firestore.js")
]);
const app = getApps().find(a => a.name === "[DEFAULT]") || initializeApp(cfg);
const auth = getAuth(app);
const db = F.getFirestore(app);

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

/* ---------- Tab wiring (works alongside admin.js) ---------- */
// admin.js only knows its own tab list, so the "clean" panel is shown/hidden here.
document.querySelectorAll(".tabs button").forEach(btn => {
  btn.addEventListener("click", () => {
    const mine = btn.dataset.t === "clean";
    document.querySelector("#t-clean").hidden = !mine;
    if (mine) {
      document.querySelectorAll('[id^="t-"]').forEach(s => { if (s.id !== "t-clean") s.hidden = true; });
      const site = document.querySelector("#site");
      if (site) site.hidden = true;
    }
  });
});

const log = el("pre", { style: "white-space:pre-wrap;background:#111;padding:12px;border-radius:8px" });
const say = s => { log.textContent += s + "\n"; };

const cacheBtn = el("button", { className: "go", type: "button", textContent: "Clean web cache now" });
const rejDays = el("input", { type: "number", value: 0, min: 0, max: 365 });
const pendDays = el("input", { type: "number", value: 30, min: 1, max: 365 });
const apprDays = el("input", { type: "number", value: 0, min: 0, max: 3650 });
const scanBtn = el("button", { type: "button", textContent: "Scan database" });
const delBtn = el("button", { className: "go", type: "button", textContent: "Delete scanned items", hidden: true });
let found = [];

cleanRoot.replaceChildren(
  el("div", { className: "panel" },
    el("h3", { textContent: "Web cache cleaner" }),
    el("p", { textContent:
      "Clears this browser's Cache Storage, unregisters service workers and clears session / local storage " +
      "(Firebase sign-in is kept). Visitors' browsers cannot be cleared remotely: after you deploy changes, " +
      "bump the ?v= number on css/js links so they get fresh files." }),
    el("p", {}, cacheBtn)
  ),
  el("div", { className: "panel" },
    el("h3", { textContent: "Database cleaner (research requests)" }),
    el("p", { textContent: "Scan first, review the count, then delete. Published people pages are never touched." }),
    el("label", {}, "Delete rejected requests older than (days, 0 = all)", rejDays),
    el("label", {}, "Delete pending requests older than (days)", pendDays),
    el("label", {}, "Delete approved requests older than (days, 0 = keep all). The published page stays", apprDays),
    el("p", {}, scanBtn, " ", delBtn)
  ),
  log
);

cacheBtn.onclick = async () => {
  log.textContent = "";
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
      say("Cache Storage: cleared " + keys.length + " cache(s).");
    }
    if (navigator.serviceWorker) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
      say("Service workers: unregistered " + regs.length + ".");
    }
    try { sessionStorage.clear(); say("sessionStorage cleared."); } catch (_) {}
    try {
      const drop = Object.keys(localStorage).filter(k => !/^firebase/i.test(k));
      drop.forEach(k => localStorage.removeItem(k));
      say("localStorage: removed " + drop.length + " key(s).");
    } catch (_) {}
    say("Done. Reloading with fresh files in 2 seconds...");
    setTimeout(() => location.reload(), 2000);
  } catch (e) {
    say("Error: " + (e.message || e));
  }
};

scanBtn.onclick = async () => {
  log.textContent = "";
  delBtn.hidden = true;
  if (!auth.currentUser) { say("Admin login required."); return; }
  scanBtn.disabled = true;
  try {
    const snap = await F.getDocs(F.collection(db, "researchRequests"));
    const now = Date.now(), day = 86400000;
    found = [];
    snap.forEach(d => {
      const r = d.data();
      const age = (now - (r.createdAt || 0)) / day;
      const reviewedAge = (now - (r.reviewedAt || r.createdAt || 0)) / day;
      if (r.status === "rejected" && reviewedAge >= Number(rejDays.value)) found.push(d.ref);
      else if (r.status === "pending" && age >= Number(pendDays.value)) found.push(d.ref);
      else if (r.status === "approved" && Number(apprDays.value) > 0 &&
               reviewedAge >= Number(apprDays.value)) found.push(d.ref);
    });
    say("Scanned " + snap.size + " requests. " + found.length + " match the rules.");
    delBtn.hidden = !found.length;
  } catch (e) {
    say("Scan failed: " + (e.message || e.code));
  } finally {
    scanBtn.disabled = false;
  }
};

delBtn.onclick = async () => {
  if (!found.length || !confirm("Permanently delete " + found.length + " request(s)? This cannot be undone.")) return;
  delBtn.disabled = true;
  try {
    for (let i = 0; i < found.length; i += 400) {
      const b = F.writeBatch(db);
      found.slice(i, i + 400).forEach(ref => b.delete(ref));
      await b.commit();
    }
    say("Deleted " + found.length + " request(s).");
    found = [];
    delBtn.hidden = true;
  } catch (e) {
    say("Delete failed: " + (e.message || e.code));
  } finally {
    delBtn.disabled = false;
  }
};
