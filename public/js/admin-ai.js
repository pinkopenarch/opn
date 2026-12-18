const V = "https://www.gstatic.com/firebasejs/10.12.2/";
const cfg = window.FIREBASE_CONFIG;
const root = document.querySelector("#ai-root");

if (!cfg?.projectId || !root) throw new Error("OSINT panel unavailable");

const [
  { initializeApp, getApps },
  { getAuth, onAuthStateChanged },
  F
] = await Promise.all([
  import(V + "firebase-app.js"),
  import(V + "firebase-auth.js"),
  import(V + "firebase-firestore.js")
]);

const app = getApps().find(a => a.name === "[DEFAULT]") || initializeApp(cfg);
const auth = getAuth(app);
const db = F.getFirestore(app);

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

/* ---------- Public-source lookup (Wikidata + Wikipedia only) ---------- */

const WD = "https://www.wikidata.org/w/api.php";

async function wd(params) {
  const u = new URL(WD);
  Object.entries({ format: "json", origin: "*", ...params })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u);
  if (!r.ok) throw new Error("Wikidata error " + r.status);
  return r.json();
}

const claimIds = (e, prop) =>
  (e.claims?.[prop] || [])
    .map(c => c.mainsnak?.datavalue?.value?.id)
    .filter(Boolean);

const isHuman = e => claimIds(e, "P31").includes("Q5");

async function labelsFor(ids) {
  const unique = [...new Set(ids)];
  const out = {};
  for (let i = 0; i < unique.length; i += 50) {
    const chunk = unique.slice(i, i + 50);
    const r = await wd({
      action: "wbgetentities",
      ids: chunk.join("|"),
      props: "labels",
      languages: "en"
    });
    chunk.forEach(id => {
      out[id] = r.entities?.[id]?.labels?.en?.value || id;
    });
  }
  return out;
}

async function findPeople(name) {
  const s = await wd({
    action: "wbsearchentities",
    search: name,
    language: "en",
    type: "item",
    limit: "20"
  });

  const ids = (s.search || []).map(x => x.id);
  if (!ids.length) return [];

  const r = await wd({
    action: "wbgetentities",
    ids: ids.join("|"),
    props: "claims|descriptions|labels|sitelinks",
    languages: "en"
  });

  const people = ids
    .map(id => r.entities?.[id])
    .filter(e => e && isHuman(e));

  const labels = await labelsFor(
    people.flatMap(e => [...claimIds(e, "P106"), ...claimIds(e, "P27")])
  );

  return people.map(e => ({
    id: e.id,
    label: e.labels?.en?.value || e.id,
    description: e.descriptions?.en?.value || "",
    occupations: claimIds(e, "P106").map(i => labels[i]).slice(0, 8),
    countries: claimIds(e, "P27").map(i => labels[i]).slice(0, 4),
    wikiTitle: e.sitelinks?.enwiki?.title || "",
    website: (e.claims?.P856 || [])
      .map(c => c.mainsnak?.datavalue?.value)
      .find(u => typeof u === "string" && u.startsWith("https://")) || ""
  }));
}

async function wikipediaSummary(title) {
  if (!title) return null;
  try {
    const r = await fetch(
      "https://en.wikipedia.org/api/rest_v1/page/summary/" +
      encodeURIComponent(title.replace(/ /g, "_"))
    );
    if (!r.ok) return null;
    const j = await r.json();
    return {
      extract: j.extract || "",
      url: j.content_urls?.desktop?.page ||
        "https://en.wikipedia.org/wiki/" + encodeURIComponent(title.replace(/ /g, "_"))
    };
  } catch (_) {
    return null;
  }
}

async function buildDraft(c, context) {
  const wiki = await wikipediaSummary(c.wikiTitle);

  const sources = [{
    title: "Wikidata " + c.id,
    url: "https://www.wikidata.org/wiki/" + c.id
  }];
  if (wiki) sources.push({ title: "Wikipedia", url: wiki.url });
  if (c.website) sources.push({ title: "Official website", url: c.website });

  const lines = [
    "UNVERIFIED OSINT DRAFT — public structured sources only (Wikidata / Wikipedia).",
    "",
    "Name: " + c.label,
    c.description && "Description: " + c.description,
    c.occupations.length && "Occupation: " + c.occupations.join(", "),
    c.countries.length && "Country: " + c.countries.join(", "),
    c.website && "Official website: " + c.website,
    "",
    wiki?.extract
      ? "Summary (from Wikipedia, CC BY-SA 4.0 — keep attribution):\n" + wiki.extract
      : "No Wikipedia summary found.",
    "",
    "Admin checklist:",
    "- Confirm this is the same person you mean (same-name ambiguity).",
    "- Open every source link and compare each claim.",
    "- Remove anything private or sensitive before publishing.",
    context && "\nYour identity context: " + context
  ];

  return {
    researchText: lines.filter(x => typeof x === "string").join("\n"),
    sources
  };
}

/* ---------- UI ---------- */

const nameIn = el("input", {
  placeholder: "Public professional name",
  maxLength: 120
});

const contextIn = el("textarea", {
  rows: 2,
  placeholder: "Profession or country (optional, helps spot the right match)",
  maxLength: 1000
});

const runBtn = el("button", {
  className: "go",
  textContent: "Search public sources"
});

const message = el("p", { role: "status" });
const results = el("div", { id: "osint-results" });
const list = el("div", { id: "ai-requests" });

/* ---------- Web scraper (admin pastes a public https page) ---------- */
const BLOCKED = [
  "facebook.com", "instagram.com", "whatsapp.com", "snapchat.com", "tiktok.com",
  "linkedin.com", "truecaller.com", "spokeo.com", "whitepages.com", "pipl.com",
  "mylife.com", "radaris.com", "beenverified.com", "intelius.com"
];
const isBlocked = h => BLOCKED.some(b => h === b || h.endsWith("." + b));

const wUrl = el("input", { type: "text", placeholder: "https://example.com/article", maxLength: 500 });
const wName = el("input", { type: "text", placeholder: "Public figure / topic name for the draft", maxLength: 120 });
const wProxy = el("input", { type: "text", value: "https://r.jina.ai/", maxLength: 200 });
const wBtn = el("button", { className: "go", type: "button", textContent: "Scrape page" });
const wMsg = el("p", { role: "status" });
const wPreview = el("div");

const scraperPanel = el("div", { className: "panel" },
  el("h3", { textContent: "Web scraper (public pages)" }),
  el("p", {
    textContent:
      "Paste a public https page (news article, official site, etc.). The text is extracted and saved " +
      "as a pending draft in Research requests below, where you verify and approve it. " +
      "Social networks and people-search sites are blocked. Do not use for private individuals."
  }),
  el("label", {}, "Page URL", wUrl),
  el("label", {}, "Name for the draft", wName),
  el("label", {}, "Reader proxy (browsers cannot fetch most sites directly: CORS)", wProxy),
  el("small", {
    textContent:
      "Default proxy r.jina.ai is third-party: the page URL is sent to it. " +
      "Use your own Cloud Function URL prefix for full control."
  }),
  el("p", {}, wBtn),
  wMsg,
  wPreview
);

function parsePage(raw, pageUrl) {
  const title = (raw.match(/^Title:\s*(.+)$/m) || [])[1] || new URL(pageUrl).hostname;
  const idx = raw.indexOf("Markdown Content:");
  let body = idx >= 0 ? raw.slice(idx + 17) : raw;
  const images = [...new Set(
    [...body.matchAll(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/g)].map(m => m[1])
  )].slice(0, 15);
  body = body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { title: title.trim(), body, images };
}

wBtn.onclick = async () => {
  wPreview.replaceChildren();
  let u;
  try { u = new URL(wUrl.value.trim()); } catch (_) { wMsg.textContent = "Enter a valid URL."; return; }
  if (u.protocol !== "https:") { wMsg.textContent = "Only https links are allowed."; return; }
  if (isBlocked(u.hostname.replace(/^www\./, ""))) {
    wMsg.textContent = "This site type (social network / people-search) is blocked."; return;
  }
  if (!auth.currentUser) { wMsg.textContent = "Admin login required."; return; }
  const proxy = wProxy.value.trim();
  if (!/^https:\/\//.test(proxy)) { wMsg.textContent = "Proxy must be https."; return; }

  wBtn.disabled = true;
  wMsg.textContent = "Fetching page...";
  try {
    const r = await fetch(proxy + u.href, { headers: { Accept: "text/plain" } });
    if (!r.ok) throw new Error("Fetch failed (" + r.status + ")");
    const p = parsePage(await r.text(), u.href);
    if (!p.body) throw new Error("No readable text found on this page.");

    const draftName = wName.value.trim() || p.title.slice(0, 120);
    const text = [
      "UNVERIFIED WEB-SCRAPED DRAFT. Verify every claim against the source before publishing.",
      "Source: " + u.href,
      "Page title: " + p.title,
      "",
      p.body.slice(0, 11000),
      p.images.length ? "\nImages found on page (check rights before using):\n" + p.images.join("\n") : ""
    ].join("\n");

    const saveBtn = el("button", { className: "go", type: "button", textContent: "Save as pending draft" });
    const st = el("p", { role: "status" });
    saveBtn.onclick = async () => {
      saveBtn.disabled = true;
      try {
        await F.addDoc(F.collection(db, "researchRequests"), {
          name: draftName,
          notes: "Scraped from " + u.href,
          researchText: text.slice(0, 12000),
          sources: [{ title: p.title.slice(0, 150), url: u.href }],
          status: "pending",
          createdAt: Date.now(),
          createdBy: auth.currentUser?.email || "",
          provider: "WEB",
          sourceMode: "web-scrape"
        });
        st.textContent = "Saved as pending. See Research requests below.";
      } catch (e) {
        st.textContent = "Save failed: " + (e.message || e.code);
        saveBtn.disabled = false;
      }
    };

    wPreview.replaceChildren(el("article", { className: "panel" },
      el("h4", { textContent: p.title }),
      el("small", { textContent: p.body.length + " characters, " + p.images.length + " images" }),
      el("textarea", { rows: 12, readOnly: true, value: text }),
      el("p", {}, saveBtn), st));
    wMsg.textContent = "Done. Check the preview, then save.";
  } catch (e) {
    wMsg.textContent = "Error: " + (e.message || e);
  } finally {
    wBtn.disabled = false;
  }
};

root.replaceChildren(
  el("div", { className: "panel" },
    el("h3", { textContent: "OSINT Research (public sources)" }),
    el("p", {
      textContent:
        "Looks up notable public people on Wikidata and Wikipedia only. " +
        "Pick the right match, save it as a pending draft, then verify before publishing. " +
        "Do not use for private individuals."
    }),
    el("label", {}, "Person name", nameIn),
    el("label", {}, "Identity context", contextIn),
    runBtn,
    message
  ),
  results,
  scraperPanel,
  el("h3", { textContent: "Research requests" }),
  list
);

runBtn.onclick = async () => {
  const name = nameIn.value.trim();
  const context = contextIn.value.trim();

  if (name.length < 2) {
    message.textContent = "Enter a name.";
    return;
  }
  if (!auth.currentUser) {
    message.textContent = "Admin login required.";
    return;
  }

  runBtn.disabled = true;
  results.replaceChildren();
  message.textContent = "Searching public sources...";

  try {
    const people = await findPeople(name);

    if (!people.length) {
      message.textContent =
        "No public person page found. This tool only covers notable people on Wikidata.";
      return;
    }

    const words = context.toLowerCase().split(/\W+/).filter(w => w.length > 3);

    message.textContent = people.length + " possible match(es). Pick the correct person.";

    results.replaceChildren(...people.map(c => {
      const hay = (c.description + " " + c.occupations.join(" ") + " " +
        c.countries.join(" ")).toLowerCase();
      const likely = words.length && words.some(w => hay.includes(w));

      const saveBtn = el("button", { className: "go", textContent: "Create draft" });
      const st = el("p", { role: "status" });

      saveBtn.onclick = async () => {
        saveBtn.disabled = true;
        st.textContent = "Saving...";
        try {
          const d = await buildDraft(c, context);
          await F.addDoc(F.collection(db, "researchRequests"), {
            name: c.label,
            notes: context,
            researchText: d.researchText.slice(0, 12000),
            sources: d.sources,
            status: "pending",
            createdAt: Date.now(),
            createdBy: auth.currentUser?.email || "",
            provider: "OSINT",
            sourceMode: "wikidata-wikipedia"
          });
          st.textContent = "Draft saved as pending. See Research requests below.";
        } catch (e) {
          st.textContent = "Save failed: " + (e.message || e.code);
          saveBtn.disabled = false;
        }
      };

      return el("article", { className: "panel" },
        el("h4", { textContent: c.label + (likely ? "  ✔ likely match" : "") }),
        el("p", { textContent: c.description || "No description" }),
        el("p", {
          textContent: [
            c.occupations.length && "Occupation: " + c.occupations.join(", "),
            c.countries.length && "Country: " + c.countries.join(", ")
          ].filter(Boolean).join(" · ")
        }),
        el("a", {
          href: "https://www.wikidata.org/wiki/" + c.id,
          target: "_blank",
          rel: "noopener noreferrer",
          textContent: "Wikidata " + c.id
        }),
        el("div", {}, saveBtn),
        st
      );
    }));
  } catch (e) {
    message.textContent = "Error: " + (e.message || e.code);
  } finally {
    runBtn.disabled = false;
  }
};

const isHttps = url => {
  try { return new URL(url).protocol === "https:"; }
  catch (_) { return false; }
};

let unsubscribe;

onAuthStateChanged(auth, user => {
  if (unsubscribe) unsubscribe();

  if (!user) {
    list.textContent = "Admin login required.";
    return;
  }

  unsubscribe = F.onSnapshot(
    F.collection(db, "researchRequests"),
    snapshot => {
      const requests = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));

      list.replaceChildren(
        ...(requests.length
          ? requests.map(renderRequest)
          : [el("p", { textContent: "No requests yet." })])
      );
    },
    error => {
      list.textContent = "Unable to load requests: " + error.message;
    }
  );
});

function renderRequest(r) {
  const pending = r.status === "pending";

  const name = el("input", {
    value: r.name || "",
    maxLength: 120
  });

  const draft = el("textarea", {
    rows: 10,
    value: r.researchText || "",
    readOnly: !pending
  });

  const note = el("textarea", {
    rows: 2,
    placeholder: "Admin verification notes"
  });

  const sourceLinks = el("div", { className: "sources" });

  (r.sources || []).filter(s => isHttps(s.url)).forEach(s => {
    sourceLinks.append(el("a", {
      textContent: s.title + " — " + s.url,
      href: s.url,
      target: "_blank",
      rel: "noopener noreferrer"
    }));
  });

  const check = el("input", { type: "checkbox" });
  const approve = el("button", {
    className: "go",
    textContent: "Approve & publish",
    disabled: true
  });
  const reject = el("button", { textContent: "Reject" });
  const status = el("p", { role: "status" });

  check.onchange = () => {
    approve.disabled = !check.checked;
  };

  approve.onclick = async () => {
    approve.disabled = true;

    try {
      const personName = name.value.trim();
      const body = draft.value.trim();

      if (!personName || !body || !(r.sources || []).some(s => isHttps(s.url))) {
        throw Error("Name, profile and HTTPS source required.");
      }

      const personId = encodeURIComponent(personName)
        .replace(/%/g, "_").slice(0, 150);

      const personRef = F.doc(db, "people", personId);

      const batch = F.writeBatch(db);

      batch.set(personRef, {
        name: personName,
        summaryText: body,
        intro: "Admin-reviewed public professional information.",
        sources: r.sources.filter(s => isHttps(s.url)),
        verified: true,
        verificationStatus: "verified",
        verificationNote: note.value.trim(),
        publishedAt: Date.now(),
        researchRequestId: r.id
      }, { merge: true });

      batch.update(F.doc(db, "researchRequests", r.id), {
        status: "approved",
        adminNotes: note.value.trim(),
        reviewedAt: Date.now(),
        publishedPersonId: personId
      });

      await batch.commit();

      status.textContent =
        "Published. Page: person.html?id=" + encodeURIComponent(personId);

    } catch (e) {
      status.textContent = "Publish failed: " + e.message;
      approve.disabled = !check.checked;
    }
  };

  reject.onclick = async () => {
    if (!confirm("Reject this research request?")) return;

    reject.disabled = true;

    try {
      await F.updateDoc(
        F.doc(db, "researchRequests", r.id),
        {
          status: "rejected",
          adminNotes: note.value.trim(),
          reviewedAt: Date.now()
        }
      );
    } catch (e) {
      status.textContent = e.message;
      reject.disabled = false;
    }
  };

  const card = el("article", { className: "panel" },
    el("h3", { textContent: r.name || "Unknown" }),
    el("p", { textContent: "Status: " + (r.status || "pending") }),
    el("label", {}, "Name", name),
    el("h4", { textContent: "OSINT draft — verify before publishing" }),
    draft,
    el("h4", { textContent: "Sources" }),
    sourceLinks
  );

  if (pending) {
    card.append(
      el("label", {}, "Admin notes", note),
      el("label", {}, check, "I checked every source and claim"),
      approve,
      reject
    );
  }

  card.append(status);
  return card;
    }
