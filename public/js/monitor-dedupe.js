// Monitor: find duplicate images and fix them in one click.
// 1) The same image link saved twice (in one profile or in different profiles) -> one copy is kept.
// 2) The same image link shown in several profiles -> kept in ONE profile only (the one with most photos).
// Profile cover pictures are re-pointed automatically. A JSON backup is downloaded before anything changes.
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };

// Same picture = same link (ignores http/https, www., #hash and a trailing slash).
export const norm = u => {
  try { const x = new URL((u || "").trim()); return "//" + x.hostname.toLowerCase().replace(/^www\./, "") + x.pathname.replace(/\/+$/, "") + x.search; }
  catch (e) { return (u || "").trim(); }
};

// Pure planner: returns what would change. No database access.
export function plan(imgs, ppl, keepOne = true) {
  const byUrl = new Map();
  imgs.forEach(m => { const k = norm(m.url); if (!k) return; if (!byUrl.has(k)) byUrl.set(k, []); byUrl.get(k).push(m); });

  const size = new Map();   // profile -> number of distinct pictures
  byUrl.forEach(g => new Set(g.flatMap(m => m.cats || [])).forEach(c => size.set(c, (size.get(c) || 0) + 1)));
  const born = new Map(ppl.filter(p => p.name).map(p => [p.name, p.added || 0]));
  const rank = (a, b) => (size.get(b) || 0) - (size.get(a) || 0) || (born.get(a) || 9e15) - (born.get(b) || 9e15) || a.localeCompare(b);
  const score = m => (m.popular ? 4 : 0) + (m.tag ? 2 : 0) + (m.short ? 1 : 0) + ((m.blocks || []).length ? 1 : 0);

  const groups = [], drop = new Map(), finalCats = new Map();   // drop: dead id -> kept id
  byUrl.forEach((g, key) => {
    const sorted = [...g].sort((a, b) => score(b) - score(a) || (a.added || 0) - (b.added || 0) || String(a.id).localeCompare(String(b.id)));
    const keep = sorted[0], dead = sorted.slice(1);
    const all = g.flatMap(m => m.cats || []);
    let cats = [...new Set(all)];
    const twice = all.length !== cats.length;          // same picture twice in one profile
    let removedFrom = [];
    if (keepOne && cats.length > 1) { const o = [...cats].sort(rank)[0]; removedFrom = cats.filter(c => c !== o); cats = [o]; }
    const patch = {};
    const before = keep.cats || [];
    if (cats.length !== before.length || cats.some((c, i) => c !== before[i])) patch.cats = cats;
    dead.forEach(d => {
      ["short", "tag", "tagColor", "lic"].forEach(f => { if (!keep[f] && !patch[f] && d[f]) patch[f] = d[f]; });
      if (!keep.popular && d.popular) patch.popular = true;
      if (!(keep.blocks || []).length && (d.blocks || []).length && !patch.blocks) patch.blocks = d.blocks;
      drop.set(d.id, keep.id);
    });
    finalCats.set(keep.id, cats);
    if (dead.length || Object.keys(patch).length)
      groups.push({ url: keep.url, keep, dead, patch, cats, removedFrom, twice, shared: new Set(all).size > 1 });
  });
  imgs.forEach(m => { if (!drop.has(m.id) && !finalCats.has(m.id)) finalCats.set(m.id, m.cats || []); });

  // covers that point to a removed picture, or to a picture that left the profile
  const covers = [];
  ppl.forEach(p => {
    if (!p.name || !p.cover) return;
    let c = drop.get(p.cover) || p.cover;
    if ((finalCats.get(c) || []).includes(p.name)) { if (c !== p.cover) covers.push({ name: p.name, cover: c }); return; }
    const alt = imgs.filter(m => finalCats.has(m.id) && (finalCats.get(m.id) || []).includes(p.name)).sort((a, b) => (b.added || 0) - (a.added || 0))[0];
    covers.push({ name: p.name, cover: alt ? alt.id : null });
  });
  return { groups, covers, removed: groups.reduce((n, g) => n + g.dead.length, 0), shared: groups.filter(g => g.removedFrom.length).length, twice: groups.filter(g => g.twice).length };
}

const pid = n => encodeURIComponent(n).replace(/%/g, "_").slice(0, 150);

export function mountDedupe(box, { F, db }) {
  let imgs = [], ppl = [], P = null, armed = 0;
  const scan = el("button", { className: "go", type: "button", textContent: "Scan for duplicates" });
  const one = el("input", { type: "checkbox", checked: true });
  const fix = el("button", { className: "go", type: "button", textContent: "Fix all in one click", hidden: true });
  const st = el("p", { role: "status" }), out = el("div");
  const say = (t, cls = "") => { st.textContent = t; st.className = cls; };

  box.replaceChildren(el("div", { className: "dd" },
    el("h2", { textContent: "Duplicate images" }),
    el("p", {}, el("small", { textContent: "Finds the same image link saved twice in one profile, or used in several profiles. One click removes the extra copies. A backup file is downloaded first." })),
    el("p", { className: "ab" }, scan, fix, el("label", { className: "chk" }, one, "Keep each image in one profile only (the profile with the most photos)")),
    st, out));

  function show() {
    P = plan(imgs, ppl, one.checked);
    out.replaceChildren();
    fix.hidden = !P.groups.length; armed = 0; fix.textContent = "Fix all in one click";
    if (!P.groups.length) return say("No duplicates found in " + imgs.length + " images. 🎉", "ok");
    say(P.removed + " extra copy(ies) to remove · " + P.twice + " picture(s) repeated in a profile · " + P.shared + " picture(s) shared by several profiles.", "bad");
    out.append(...P.groups.slice(0, 100).map(g => el("div", { className: "prow" },
      el("p", { className: "tgt", textContent: g.url }),
      el("small", { textContent: (g.twice ? "Twice in one profile. " : "") + (g.dead.length ? "Removing " + g.dead.length + " extra copy(ies). " : "") +
        "Stays in: " + (g.cats.join(", ") || "(no profile)") + (g.removedFrom.length ? " · removed from: " + g.removedFrom.join(", ") : "") }))),
      ...(P.groups.length > 100 ? [el("small", { textContent: "Showing 100 of " + P.groups.length + ". Fix applies to all." })] : []));
  }

  scan.onclick = async () => {
    scan.disabled = true; say("Reading all images…");
    try {
      imgs = (await F.getDocs(F.collection(db, "images"))).docs.map(d => d.data());
      ppl = (await F.getDocs(F.collection(db, "people"))).docs.map(d => d.data());
      show();
    } catch (e) { say("Scan failed: " + e.message, "bad"); }
    scan.disabled = false;
  };
  one.onchange = () => { if (imgs.length) show(); };

  fix.onclick = async () => {
    if (!P || !P.groups.length) return;
    if (!armed) { armed = 1; fix.textContent = "Click again to confirm (" + P.removed + " deleted, others merged)"; setTimeout(() => { if (armed === 1) { armed = 0; fix.textContent = "Fix all in one click"; } }, 4000); return; }
    armed = 2; fix.disabled = scan.disabled = true;
    try {
      // 1) backup of everything that will be changed
      const backup = { date: new Date().toISOString(), deleted: P.groups.flatMap(g => g.dead), changedBefore: P.groups.map(g => g.keep), covers: P.covers };
      const a = el("a", { href: URL.createObjectURL(new Blob([JSON.stringify(backup, null, 1)], { type: "application/json" })), download: "duplicates-backup-" + Date.now() + ".json" });
      document.body.append(a); a.click(); a.remove();
      // 2) writes in batches of 400
      const ops = [];
      P.groups.forEach(g => {
        if (Object.keys(g.patch).length) ops.push(b => b.update(F.doc(db, "images", g.keep.id), g.patch));
        g.dead.forEach(d => ops.push(b => b.delete(F.doc(db, "images", d.id))));
      });
      P.covers.forEach(c => ops.push(b => b.set(F.doc(db, "people", pid(c.name)), { cover: c.cover === null ? F.deleteField() : c.cover }, { merge: true })));
      for (let i = 0; i < ops.length; i += 400) {
        const b = F.writeBatch(db); ops.slice(i, i + 400).forEach(f => f(b)); await b.commit();
        say("Fixing… " + Math.min(i + 400, ops.length) + " of " + ops.length);
      }
      // 3) old "Duplicate link" notes from the scan are no longer true
      try {
        const old = (await F.getDocs(F.collection(db, "problems"))).docs.filter(d => /^Duplicate link/.test(d.data().msg || ""));
        for (let i = 0; i < old.length; i += 400) { const b = F.writeBatch(db); old.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
      } catch (e) { /* log cleanup is optional */ }
      const n = P.removed, s = P.shared;
      imgs = (await F.getDocs(F.collection(db, "images"))).docs.map(d => d.data());
      ppl = (await F.getDocs(F.collection(db, "people"))).docs.map(d => d.data());
      show(); say("Done. " + n + " extra copy(ies) removed, " + s + " shared picture(s) cleaned. Backup file was downloaded.", "ok");
    } catch (e) { say("Fix stopped: " + e.message + " (run Scan again to see what is left)", "bad"); }
    fix.disabled = scan.disabled = false;
  };
      }
