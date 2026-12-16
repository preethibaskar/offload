// Shared by API routes. The leading underscore keeps Vercel from deploying
// this file as its own endpoint.
import { getServerSupabaseConfigError, createServerClients } from "./supabaseClients.js";

// Very small in-memory rate limit: resets whenever the function cold-starts,
// so it's not a hard guarantee, but it stops a single runaway client from
// hammering the API within one warm instance.
export function createRateLimiter(maxPerHour) {
  const callLog = new Map(); // userId -> [timestamps]
  return function isRateLimited(userId) {
    const now = Date.now();
    const hourAgo = now - 60 * 60 * 1000;
    const calls = (callLog.get(userId) || []).filter((t) => t > hourAgo);
    calls.push(now);
    callLog.set(userId, calls);
    return calls.length > maxPerHour;
  };
}

// Requires a valid Supabase session — only invited users can have one.
// Returns { user, supabaseAdmin } or sends an error response and returns null.
export async function requireUser(req, res) {
  const { supabaseAdmin } = createServerClients();
  if (!supabaseAdmin || getServerSupabaseConfigError()) {
    res.status(503).json({ error: "Server auth is not configured." });
    return null;
  }
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (!token) {
    res.status(401).json({ error: "Not signed in" });
    return null;
  }
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    res.status(401).json({ error: "Invalid session" });
    return null;
  }
  return { user: data.user, supabaseAdmin };
}
