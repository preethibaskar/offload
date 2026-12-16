import { requireUser, createRateLimiter } from "./_auth.js";
import { sanitizeEnvValue } from "./env.js";
import { CLAUDE_MODEL } from "../shared/model.js";
import {
  buildReflectPrompt, parseReflectResponse,
  buildFollowUpMessages, parseFollowUpResponse, MAX_FOLLOWUPS,
} from "../shared/reflectPrompt.js";

async function callClaude(apiKey, messages, maxTokens) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model: CLAUDE_MODEL, max_tokens: maxTokens, messages }),
  });
  const data = await response.json();
  if (!response.ok) {
    const err = new Error(data?.error?.message || "Anthropic request failed");
    err.status = response.status;
    throw err;
  }
  return data;
}

// "Help me think about this" for one thought. The thought and its history are
// read server-side (scoped to the signed-in user), so the client only sends an id.

const isRateLimited = createRateLimiter(30);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const auth = await requireUser(req, res);
  if (!auth) return;
  const { user, supabaseAdmin } = auth;

  if (isRateLimited(user.id)) {
    return res.status(429).json({ error: "Rate limit exceeded, try again later" });
  }

  const { thoughtId, timeZone, followUp } = req.body || {};
  const question = typeof followUp === "string" ? followUp.trim().slice(0, 1000) : "";
  if (!thoughtId || typeof thoughtId !== "string") {
    return res.status(400).json({ error: "Missing thoughtId" });
  }
  let tz = "UTC";
  try {
    if (typeof timeZone === "string") {
      new Intl.DateTimeFormat("en-US", { timeZone });
      tz = timeZone;
    }
  } catch { /* fall back to UTC */ }

  const { data: thought, error: thoughtError } = await supabaseAdmin
    .from("thoughts")
    .select("id, text, type, theme, created_at, reflection")
    .eq("id", thoughtId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (thoughtError) {
    console.error("[api/reflect] load thought:", thoughtError.message);
    return res.status(500).json({ error: "Couldn't load that thought." });
  }
  if (!thought) {
    return res.status(404).json({ error: "Thought not found" });
  }

  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  let related = [];
  if (thought.theme) {
    const { data } = await supabaseAdmin
      .from("thoughts")
      .select("text, type, created_at")
      .eq("user_id", user.id)
      .eq("theme", thought.theme)
      .neq("id", thought.id)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(20);
    related = (data || []).reverse();
  }
  const { data: recentData } = await supabaseAdmin
    .from("thoughts")
    .select("text, type, theme, created_at")
    .eq("user_id", user.id)
    .in("type", ["worry", "feeling"])
    .neq("id", thought.id)
    .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
    .order("created_at", { ascending: false })
    .limit(30);
  const recent = (recentData || []).reverse();

  const anthropicKey = sanitizeEnvValue(process.env.ANTHROPIC_API_KEY);
  if (!anthropicKey) {
    return res.status(503).json({ error: "Not configured — add ANTHROPIC_API_KEY and redeploy." });
  }

  try {
    let reflection;
    if (question) {
      if (!thought.reflection?.reframe) {
        return res.status(400).json({ error: "Ask for a reflection first." });
      }
      const followups = Array.isArray(thought.reflection.followups) ? thought.reflection.followups : [];
      const data = await callClaude(anthropicKey, buildFollowUpMessages({
        thought, related, recent, timeZone: tz,
        reflection: thought.reflection, followups, question,
      }), 600);
      const { answer, support } = parseFollowUpResponse(data);
      if (!answer) {
        return res.status(502).json({ error: "Couldn't answer that — try again." });
      }
      reflection = {
        ...thought.reflection,
        followups: [...followups, { question, answer, support, at: new Date().toISOString() }].slice(-MAX_FOLLOWUPS),
      };
    } else {
      const data = await callClaude(anthropicKey, [
        { role: "user", content: buildReflectPrompt({ thought, related, recent, timeZone: tz }) },
      ], 800);
      reflection = parseReflectResponse(data);
      if (!reflection.reframe) {
        return res.status(502).json({ error: "Couldn't come up with a reflection — try again." });
      }
    }
    const reflectedAt = new Date().toISOString();
    const { error: saveError } = await supabaseAdmin
      .from("thoughts")
      .update({ reflection, reflected_at: reflectedAt })
      .eq("id", thought.id)
      .eq("user_id", user.id);
    if (saveError) console.error("[api/reflect] save:", saveError.message);
    return res.status(200).json({ reflection, reflected_at: reflectedAt });
  } catch (err) {
    console.error("[api/reflect]", err.status || "", err.message);
    return res.status(err.status ? 502 : 500).json({ error: err.status ? err.message : "Reflection failed — try again." });
  }
}
