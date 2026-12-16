// Non-task "thoughts" that the sorter pulls out of a dump: worries, feelings,
// ideas and notes. Shared by the prompt (server + eval) and the UI.

export const THOUGHT_TYPES = ["worry", "feeling", "idea", "note"];

export const THOUGHT_META = {
  worry: { label: "Worries", single: "Worry", emoji: "😟" },
  feeling: { label: "Feelings", single: "Feeling", emoji: "😮‍💨" },
  idea: { label: "Ideas", single: "Idea", emoji: "💡" },
  note: { label: "Notes", single: "Note", emoji: "📝" },
};

// Types that get a "Help me think about this" button and repeat alerts.
export const REFLECTABLE_TYPES = ["worry", "feeling", "idea"];
export const ALERT_TYPES = ["worry", "feeling"];

export const REPEAT_THRESHOLD = 3;
export const REPEAT_WINDOW_DAYS = 14;

export function normalizeTheme(theme) {
  if (typeof theme !== "string") return null;
  const t = theme.toLowerCase().replace(/[^a-z0-9 /&'-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  return t || null;
}

export function normalizeThoughtType(type) {
  const t = String(type || "").toLowerCase().trim();
  return THOUGHT_TYPES.includes(t) ? t : null;
}

export function displayTheme(theme) {
  if (!theme) return "";
  return theme.charAt(0).toUpperCase() + theme.slice(1);
}

// Themes ordered by how often they appear — sent to the sorter so it reuses
// existing labels instead of inventing near-duplicates.
export function topThemes(thoughts, limit = 40) {
  const counts = new Map();
  for (const t of thoughts || []) {
    if (!t?.theme) continue;
    counts.set(t.theme, (counts.get(t.theme) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([theme]) => theme);
}

// Worry/feeling themes that came up REPEAT_THRESHOLD+ times in the window.
export function findRepeatThemes(thoughts, now = new Date()) {
  const cutoff = now.getTime() - REPEAT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const byTheme = new Map();
  for (const t of thoughts || []) {
    if (!t?.theme || !ALERT_TYPES.includes(t.type)) continue;
    if (new Date(t.created_at).getTime() < cutoff) continue;
    const list = byTheme.get(t.theme) || [];
    list.push(t);
    byTheme.set(t.theme, list);
  }
  return [...byTheme.entries()]
    .filter(([, list]) => list.length >= REPEAT_THRESHOLD)
    .map(([theme, list]) => {
      const sorted = [...list].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return { theme, count: list.length, latest: sorted[0] };
    })
    .sort((a, b) => b.count - a.count);
}
