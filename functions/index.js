const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

const OPENROUTER_API_KEY = defineSecret("OPENROUTER_API_KEY");
const ADMIN_EMAILS = defineString("ADMIN_EMAILS");
const OPENROUTER_MODEL = defineString("OPENROUTER_MODEL", {
  default: "openrouter/free"
});

const DAILY_LIMIT = 25;

exports.researchPerson = onCall({
  region: "asia-south1",
  secrets: [OPENROUTER_API_KEY],
  timeoutSeconds: 90,
  memory: "256MiB",
  maxInstances: 2
}, async (request) => {
  const email = String(request.auth?.token?.email || "").toLowerCase();
  const admins = ADMIN_EMAILS.value()
    .split(",").map(x => x.trim().toLowerCase()).filter(Boolean);

  if (!request.auth || !admins.includes(email)) {
    throw new HttpsError("permission-denied", "Admin access required.");
  }

  const name = String(request.data?.name || "").trim();
  const context = String(request.data?.context || "").trim();
  const sourceMaterial = String(request.data?.sourceMaterial || "").trim();

  if (name.length < 2 || name.length > 120 ||
      context.length > 1000 ||
      sourceMaterial.length < 30 || sourceMaterial.length > 12000) {
    throw new HttpsError("invalid-argument",
      "Enter a valid name and source excerpts (30–12000 characters).");
  }

  const urls = [...new Set(
    (sourceMaterial.match(/https:\/\/[^\s<>"')]+/gi) || [])
      .map(u => u.replace(/[.,;!?]+$/, ""))
      .filter(u => {
        try { return new URL(u).protocol === "https:"; }
        catch (_) { return false; }
      })
  )].slice(0, 15);

  if (!urls.length) {
    throw new HttpsError("invalid-argument",
      "At least one public HTTPS source URL is required.");
  }

  const db = getFirestore();
  const day = new Date().toISOString().slice(0, 10);
  const usageRef = db.doc("aiUsage/" + day);

  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(usageRef);
      const count = snap.exists ? Number(snap.data().count || 0) : 0;
      if (count >= DAILY_LIMIT) {
        throw new HttpsError("resource-exhausted",
          "Daily Pink Archive AI limit reached.");
      }
      tx.set(usageRef, { count: count + 1, day }, { merge: true });
    });
  } catch (error) {
    console.error("Usage counter error:", error);
    if (error instanceof HttpsError) throw error;
    throw new HttpsError("internal",
      "Firestore usage counter failed: " + (error.message || error.code));
  }

  // Failed AI calls should not use up the daily limit.
  const refund = () => usageRef.set(
    { count: FieldValue.increment(-1) }, { merge: true }
  ).catch(() => {});

  const prompt = `
You are Pink Archive's public-source research assistant.

Person: ${name}
Context: ${context || "Not supplied"}

SOURCE MATERIAL:
${sourceMaterial}

Create an AI draft containing:
1. Identity match and same-name ambiguity.
2. Public professional profile.
3. Claims and the supplied URLs supporting each claim.
4. Conflicting or uncertain information.
5. Admin verification checklist.

Rules:
- Use only supplied source material.
- You cannot open URLs or independently verify them.
- Never invent facts, dates, credits, sources or URLs.
- Exclude private addresses, personal phone numbers, private accounts,
  family, health, finances, government IDs and sensitive personal details.
- Do not assume two same-name people are the same person.
- Clearly label all output as an unverified AI draft.
`;

  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + OPENROUTER_API_KEY.value(),
          "Content-Type": "application/json",
          "HTTP-Referer": "https://pinkopenarch.github.io/pink/",
          "X-Title": "Pink Archive"
        },
        body: JSON.stringify({
          model: OPENROUTER_MODEL.value(),
          messages: [
            {
              role: "system",
              content: "Careful source-bound research assistant. Never fabricate evidence."
            },
            { role: "user", content: prompt }
          ],
          temperature: 0.2,
          max_tokens: 4000
        }),
        signal: AbortSignal.timeout(75000)
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("OpenRouter error:", response.status, result);
      if (response.status === 429) {
        throw new HttpsError("resource-exhausted",
          "OpenRouter limit reached. Try later.");
      }
      if (response.status === 401 || response.status === 403) {
        throw new HttpsError("failed-precondition",
          "OpenRouter key is invalid or access is unavailable.");
      }
      const detail = result?.error?.message || JSON.stringify(result).slice(0, 200);
      throw new HttpsError("internal",
        "OpenRouter " + response.status + ": " + detail);
    }

    const researchText = result?.choices?.[0]?.message?.content;
    if (typeof researchText !== "string" || !researchText.trim()) {
      console.error("Empty content from model:", JSON.stringify(result).slice(0, 500));
      throw new HttpsError("internal",
        "Model returned empty text (free model may be busy/reasoning). Try again or set another OPENROUTER_MODEL.");
    }

    const sources = urls.map(url => ({
      title: new URL(url).hostname,
      url
    }));

    const ref = await db.collection("researchRequests").add({
      name,
      notes: context,
      researchText: researchText.trim().slice(0, 12000),
      sources,
      status: "pending",
      createdAt: Date.now(),
      createdBy: email,
      provider: "OpenRouter",
      model: OPENROUTER_MODEL.value(),
      sourceMode: "admin-supplied-excerpts"
    });

    return {
      requestId: ref.id,
      researchText: researchText.trim(),
      sources,
      provider: "OpenRouter"
    };

  } catch (error) {
    console.error("Research error:", error);
    await refund();
    if (error instanceof HttpsError) throw error;
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    throw new HttpsError("internal", timedOut
      ? "OpenRouter timed out. Free model is slow, try again."
      : "AI analysis failed: " + (error.message || error.name));
  }
});
