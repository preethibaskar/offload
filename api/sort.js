import { buildSortPrompt } from "../shared/sortPrompt.js";
import { computeCapacitySnapshot, normalizePreferences } from "../shared/preferences.js";
import { requireUser, createRateLimiter } from "./_auth.js";
import { sanitizeEnvValue } from "./env.js";
import { CLAUDE_MODEL } from "../shared/model.js";
import { normalizeTheme } from "../shared/thoughts.js";

// This runs on the server (Vercel), never in the browser. The Anthropic API
// key below is read from an environment variable set in the Vercel project
// dashboard — it never appears in any file the browser downloads.

// Soft limit (resets on cold start) to protect the Anthropic quota.
const isRateLimited = createRateLimiter(30);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const auth = await requireUser(req, res);
  if (!auth) return;

  if (isRateLimited(auth.user.id)) {
    return res.status(429).json({ error: "Rate limit exceeded, try again later" });
  }

  const { dump, existingItems, preferences, planDay, clarifications, sortProfile, themes } = req.body || {};
  if (!dump || !dump.trim()) {
    return res.status(400).json({ error: "Empty dump" });
  }

  const prefs = normalizePreferences(preferences);
  const openItems = Array.isArray(existingItems)
    ? existingItems.filter((it) => it && it.text && !it.done)
    : [];
  const capacity = computeCapacitySnapshot(openItems, prefs);
  const clarificationsList = Array.isArray(clarifications)
    ? clarifications.filter((c) => c && c.raw && c.answer)
    : null;

  const prompt = buildSortPrompt(dump, {
    existingItems: openItems,
    preferences: prefs,
    planDay,
    capacity,
    clarifications: clarificationsList?.length ? clarificationsList : null,
    sortProfile: sortProfile?.rules?.length || sortProfile?.examples?.length ? sortProfile : null,
    existingThemes: Array.isArray(themes)
      ? [...new Set(themes.map(normalizeTheme).filter(Boolean))].slice(0, 40)
      : [],
  });

  const anthropicKey = sanitizeEnvValue(process.env.ANTHROPIC_API_KEY);
  if (!anthropicKey) {
    console.error("[api/sort] missing ANTHROPIC_API_KEY");
    return res.status(503).json({
      error: "Sort is not configured — add ANTHROPIC_API_KEY on Vercel and redeploy.",
    });
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": anthropicKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      const message = data?.error?.message || "Anthropic request failed";
      console.error("[api/sort] anthropic:", response.status, message);
      return res.status(502).json({ error: message });
    }
    return res.status(200).json(data);
  } catch (err) {
    console.error("[api/sort]", err);
    return res.status(500).json({ error: "Anthropic request failed" });
  }
}
