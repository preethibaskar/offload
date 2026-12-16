// Single source of truth for the sorting prompt. Both api/sort.js (what
// users actually hit) and eval/run-eval.js (what tests accuracy) import
// this, so a prompt tweak is automatically what gets evaluated.

import { ENERGY_TAG_IDS } from "../src/lib/energyTags.js";
import { BUCKET_LABELS, ENERGY_BUCKETS } from "./preferences.js";
import { formatSortProfileBlock } from "./sortProfile.js";
import { THOUGHT_TYPES, normalizeTheme, normalizeThoughtType } from "./thoughts.js";

export const CATEGORIES = ["today", "tomorrow", "week", "someday"];
export { THOUGHT_TYPES };

export const CLARIFY_OPTIONS = ["Today", "Tomorrow", "This week", "Someday"];

function formatContextBlock({ existingItems, preferences, planDay, capacity }) {
  const parts = [];

  if (existingItems?.length) {
    parts.push(
      "Open items already on the user's list (do NOT return duplicates or near-duplicates of these — skip or merge urgency only):"
    );
    for (const it of existingItems) {
      const tags = it.tags?.length ? ` (${it.tags.join(", ")})` : "";
      parts.push(`- [${it.category}] ${it.text}${tags}`);
    }
  }

  if (preferences && capacity) {
    parts.push(`Daily capacity for plan day ${planDay || "today"} (respect when assigning "today"):`);
    for (const bucket of ENERGY_BUCKETS) {
      const limit = preferences.dailyMinutes[bucket];
      const used = capacity.used[bucket] || 0;
      const remaining = capacity.remaining[bucket] ?? Math.max(0, limit - used);
      parts.push(`- ${BUCKET_LABELS[bucket]}: ${remaining} min remaining (${used}/${limit} min used)`);
    }
    parts.push(
      `- Today tray: ${capacity.todaySlotsRemaining} slots remaining (${capacity.todayCount}/${preferences.maxTodayItems} items)`
    );
    parts.push(
      "When today is full for a work type or item count, assign new items to \"tomorrow\" or \"week\" instead of \"today\". Urgent same-day items that cannot fit may go to tomorrow."
    );
  }

  if (!parts.length) return "";
  return "\n" + parts.join("\n") + "\n";
}

function formatClarificationsBlock(clarifications) {
  if (!clarifications?.length) return "";
  const lines = clarifications.map(
    (c) => `- Regarding "${c.raw}": ${c.answer}`
  );
  return (
    "\nThe user answered follow-up questions about ambiguous parts of the dump:\n"
    + lines.join("\n")
    + "\nSort ONLY the clarified fragments above into items. Do not ask more questions — return an empty pending array.\n"
  );
}

export function buildSortPrompt(dump, options = {}) {
  const {
    existingItems = [],
    preferences = null,
    planDay = null,
    capacity = null,
    clarifications = null,
    sortProfile = null,
    existingThemes = [],
  } = options;

  const contextBlock = formatContextBlock({
    existingItems,
    preferences,
    planDay,
    capacity,
  });

  const clarificationsBlock = formatClarificationsBlock(clarifications);
  const sortProfileBlock = formatSortProfileBlock(sortProfile);

  const dedupRule = existingItems?.length
    ? "If the dump mentions something already on the list, do NOT add it again — skip it entirely."
    : "Merge near-duplicates within the dump.";

  const pendingRules = clarifications?.length
    ? ""
    : `
Ambiguity / follow-up rules:
- If you cannot confidently assign a day bucket (today/tomorrow/week/someday) because the dump is vague, references something unclear ("that thing", "the project", "follow up"), or lacks timing context, put it in "pending" — NOT in "items".
- Do not guess on ambiguous fragments. Clear, actionable items still go in "items" even when other parts are unclear.
- Ask at most 2 follow-up questions total. Combine related ambiguity into one question when possible.
- Each pending entry needs: "id" (short id like p1), "raw" (the vague phrase from the dump), "question" (one concise question), and "options" (use exactly: ${CLARIFY_OPTIONS.map((o) => `"${o}"`).join(", ")}).
`;

  const themeHint = existingThemes?.length
    ? `Existing themes (reuse one of these exact labels when it fits; only invent a new one if none fit): ${existingThemes.map((t) => `"${t}"`).join(", ")}.`
    : "";

  const thoughtRules = `
Thoughts vs tasks:
- Not everything is a task. Things the user does NOT need to act on go in "thoughts", not "items":
  - "worry": an anxious concern or what-if ("worried the project slips", "what if rent goes up").
  - "feeling": how they feel right now ("exhausted", "slept badly", "proud of today").
  - "idea": a creative concept or possibility, not a to-do ("app idea: plant tracker", "what if we did a road trip in spring", "a blog about my garden could be fun").
  - "note": a fact to remember, not do ("Sam's birthday is March 12", "wifi password is on the router").
- Anything phrased as something to do, even eventually or "maybe" ("learn guitar eventually", "maybe try yoga", "look into a new laptop at some point"), is a task in "items" — use "someday" for low urgency. Only concepts/possibilities that are not yet a to-do are ideas. "Think about doing X" (e.g. "think about getting a bike") is a someday task, not an idea.
- Waiting on someone else (a reply, a repair, a refund, an approval) is a task in "week" — never a note or worry, even if it sounds anxious.
- If one fragment has both (e.g. "stressed about the dentist, need to book it"), create the task AND a thought for the feeling/worry.
- Thought "text": short, in the user's own framing, under 20 words. Do not turn thoughts into tasks.
- Thought "theme": a 1-3 word lowercase topic (e.g. "money", "work stress", "sleep", "family"). ${themeHint}
- Set "distress": true ONLY if the thought suggests self-harm, suicidal thoughts, or feeling unsafe; otherwise omit it.
- Never ask follow-up questions about thoughts — only tasks can be pending.
`;

  const thoughtFormat = `"thoughts":[{"text":"...","type":"worry","theme":"money"}]`;

  const outputFormat = clarifications?.length
    ? `Return ONLY raw JSON, no markdown fences, no commentary. Format: {"items":[{"text":"...","category":"today","tags":["5min","quick-call"]}],"pending":[],"thoughts":[]}`
    : `Return ONLY raw JSON, no markdown fences, no commentary. Format: {"items":[{"text":"...","category":"today","tags":["5min","quick-call"]}],"pending":[{"id":"p1","raw":"...","question":"...","options":["Today","Tomorrow","This week","Someday"]}],${thoughtFormat}}. "items", "pending" and "thoughts" may each be empty arrays.`;

  return `You organize a person's raw stream-of-consciousness thought dump into an actionable plan, and set aside the non-actionable thoughts so their head feels clear.
Task categories: "today" (must happen today), "tomorrow" (must happen tomorrow), "week" (later this week, not today or tomorrow), "someday" (no urgency, low priority).
Rules: split into short, concrete, actionable items. ${dedupRule} Drop pure filler ("um", "also"). Keep each item under 12 words, written as a task, not a sentence.
Use "tomorrow" when the dump clearly says tomorrow, next day, or a specific task for the next calendar day. Use "today" for same-day urgency.
If blocked on someone else, put it in "week" (not a separate category).
Optionally include "due" as YYYY-MM-DD when the dump mentions a specific date.
For each item, you MUST include a "tags" array with 1-2 values from this list only: ${ENERGY_TAG_IDS.join(", ")}.
- Time tags (always pick exactly one): 5min, 15min, 30min, 60min — estimate duration.
- Energy tags (pick one when it fits): quick-call, needs-focus, low-energy, errand, deep-work.
Every item needs tags. Never return an item without a tags array.
${clarifications?.length ? "" : thoughtRules}${pendingRules}
${outputFormat}
${contextBlock}${sortProfileBlock}${clarificationsBlock}
Dump:
"""${dump}"""`;
}

export function parseSortResponse(anthropicData) {
  const text = (anthropicData.content || []).map((b) => b.text || "").join("").trim();
  const clean = text.replace(/^```json\s*|^```\s*|```$/g, "").trim();
  const parsed = JSON.parse(clean);

  if (Array.isArray(parsed)) {
    return { items: parsed, pending: [], thoughts: [] };
  }

  return {
    items: (parsed.items || []).filter((p) => p && p.text),
    pending: (parsed.pending || []).filter((p) => p && p.question),
    thoughts: (parsed.thoughts || [])
      .filter((t) => t && typeof t.text === "string" && t.text.trim() && normalizeThoughtType(t.type))
      .map((t) => ({
        text: t.text.trim().slice(0, 500),
        type: normalizeThoughtType(t.type),
        theme: normalizeTheme(t.theme),
        distress: t.distress === true,
      })),
  };
}
