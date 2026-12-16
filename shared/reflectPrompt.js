// Prompt for "Help me think about this" on a thought (api/reflect.js).

function fmtWhen(iso, timeZone) {
  const d = new Date(iso);
  const opts = { weekday: "short", month: "short", day: "numeric", hour: "numeric", timeZone };
  try {
    return d.toLocaleString("en-US", opts);
  } catch {
    return d.toLocaleString("en-US", { ...opts, timeZone: "UTC" });
  }
}

export function buildReflectPrompt({ thought, related = [], recent = [], timeZone = "UTC", now = new Date() }) {
  const relatedLines = related.length
    ? related.map((t) => `- ${fmtWhen(t.created_at, timeZone)} [${t.type}] ${t.text}`).join("\n")
    : "(none)";
  const recentLines = recent.length
    ? recent.map((t) => `- ${fmtWhen(t.created_at, timeZone)} [${t.type}${t.theme ? `, ${t.theme}` : ""}] ${t.text}`).join("\n")
    : "(none)";

  return `You help someone with brain fog look at one of their own thoughts from a calmer, clearer angle. Be warm, plain-spoken and brief — like a thoughtful friend, not a therapist or a productivity coach. No toxic positivity, no dismissing the feeling, no diagnosing.

Right now it is ${fmtWhen(now.toISOString(), timeZone)}.

The thought (${thought.type}${thought.theme ? `, theme "${thought.theme}"` : ""}), written ${fmtWhen(thought.created_at, timeZone)}:
"""${thought.text}"""

Earlier thoughts with the same theme (oldest first):
${relatedLines}

Other recent worries and feelings, for context (oldest first):
${recentLines}

Return ONLY raw JSON, no markdown fences:
{"reframe":"...","questions":["..."],"nextStep":"...","pattern":"...","support":false}

- "reframe": 2-3 sentences offering a different, more balanced angle on the thought. For an idea, a fresh angle on what makes it interesting or how to think about it without pressure.
- "questions": 1-2 short open questions they can reflect on themselves.
- "nextStep": one small, concrete thing within their control, doable in about 10 minutes, under 15 words. Use null if there is genuinely nothing to do (e.g. it is purely a feeling to let be).
- "pattern": only if there are 2+ earlier thoughts with the same theme. One or two sentences on how often it comes up and anything visible in the data — time of day, day of week, or other themes that tend to show up around the same time. Only state what the listed data actually shows; never invent. Otherwise null.
- "support": true ONLY if anything suggests self-harm, suicidal thoughts, or feeling unsafe. When true, make the reframe gentle and caring, set nextStep to reaching out to someone they trust or a crisis line, and do not give productivity advice. Do not include phone numbers.`;
}

export function parseReflectResponse(anthropicData) {
  const text = (anthropicData.content || []).map((b) => b.text || "").join("").trim();
  const clean = text.replace(/^```json\s*|^```\s*|```$/g, "").trim();
  const parsed = JSON.parse(clean);
  const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
  return {
    reframe: str(parsed.reframe),
    questions: Array.isArray(parsed.questions) ? parsed.questions.map(str).filter(Boolean).slice(0, 2) : [],
    nextStep: str(parsed.nextStep),
    pattern: str(parsed.pattern),
    support: parsed.support === true,
  };
}

export const MAX_FOLLOWUPS = 20;

// Follow-up chat on a reflection: the original prompt and reflection are
// replayed as the first turn, then each earlier follow-up, then the new one.
export function buildFollowUpMessages({ thought, related, recent, timeZone, reflection, followups = [], question }) {
  const first = buildReflectPrompt({ thought, related, recent, timeZone });
  const prior = {
    reframe: reflection?.reframe ?? null,
    questions: reflection?.questions ?? [],
    nextStep: reflection?.nextStep ?? null,
    pattern: reflection?.pattern ?? null,
    support: !!reflection?.support,
  };
  const instructions = `Reply to the follow-up as the same thoughtful friend. Plain-spoken, warm, 2-5 sentences, no lists unless they asked for steps. Stay grounded in what they've shared; never invent facts about their life. If they push back, take it seriously rather than repeating yourself.
If anything suggests self-harm, suicidal thoughts, or feeling unsafe, set "support": true and gently encourage reaching out to someone they trust or a crisis line (no phone numbers).
Return ONLY raw JSON: {"answer":"...","support":false}`;
  const messages = [
    { role: "user", content: first },
    { role: "assistant", content: JSON.stringify(prior) },
  ];
  for (const f of followups.slice(-MAX_FOLLOWUPS)) {
    messages.push({ role: "user", content: `Follow-up: """${f.question}"""\n\n${instructions}` });
    messages.push({ role: "assistant", content: JSON.stringify({ answer: f.answer, support: !!f.support }) });
  }
  messages.push({ role: "user", content: `Follow-up: """${question}"""\n\n${instructions}` });
  return messages;
}

export function parseFollowUpResponse(anthropicData) {
  const text = (anthropicData.content || []).map((b) => b.text || "").join("").trim();
  const clean = text.replace(/^```json\s*|^```\s*|```$/g, "").trim();
  try {
    const parsed = JSON.parse(clean);
    const answer = typeof parsed.answer === "string" ? parsed.answer.trim() : "";
    return { answer, support: parsed.support === true };
  } catch {
    // Model answered in plain text — still usable.
    return { answer: clean, support: false };
  }
}
