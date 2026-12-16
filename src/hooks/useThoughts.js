import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../supabaseClient";
import { storage } from "../lib/storage";
import { findRepeatThemes, topThemes, normalizeThoughtType } from "../../shared/thoughts.js";

const ALERTS_KEY = "thought-alerts-dismissed";
const COLUMNS = "id, text, type, theme, pinned, distress, reflection, reflected_at, created_at";

const normText = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

// Thoughts tab data: loads from the `thoughts` table, saves new ones from
// sorts, pins, reflections and repeat-theme alerts.
export function useThoughts() {
  const [thoughts, setThoughts] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [dismissedAlerts, setDismissedAlerts] = useState({});
  const [reflecting, setReflecting] = useState({}); // id -> true
  const [reflectErrors, setReflectErrors] = useState({}); // id -> message
  const thoughtsRef = useRef([]);

  useEffect(() => { thoughtsRef.current = thoughts; }, [thoughts]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("thoughts")
        .select(COLUMNS)
        .order("created_at", { ascending: false })
        .limit(1000);
      if (cancelled) return;
      if (error) {
        console.error("Failed to load thoughts:", error.message);
        setLoadError("Couldn't load your thoughts. If this is a new install, re-run supabase/schema.sql.");
      } else {
        setThoughts(data || []);
      }
      setLoaded(true);
    })();
    storage.get(ALERTS_KEY)
      .then((res) => { if (!cancelled && res?.value) setDismissedAlerts(JSON.parse(res.value)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Saves thoughts returned by a sort. Resolves to the saved rows; throws if
  // the insert fails so the caller can put the text back in the dump.
  const addThoughts = useCallback(async (rawThoughts) => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recentTexts = new Set(
      thoughtsRef.current
        .filter((t) => new Date(t.created_at).getTime() > weekAgo)
        .map((t) => normText(t.text))
    );
    const rows = [];
    for (const t of rawThoughts) {
      const key = normText(t.text);
      if (!key || recentTexts.has(key)) continue;
      recentTexts.add(key);
      rows.push({ text: t.text, type: t.type, theme: t.theme || null, distress: !!t.distress });
    }
    if (!rows.length) return [];
    const { data, error } = await supabase.from("thoughts").insert(rows).select(COLUMNS);
    if (error) throw new Error(error.message);
    setThoughts((prev) => [...(data || []), ...prev]);
    return data || [];
  }, []);

  const togglePin = useCallback(async (id) => {
    const target = thoughtsRef.current.find((t) => t.id === id);
    if (!target) return;
    const pinned = !target.pinned;
    setThoughts((prev) => prev.map((t) => (t.id === id ? { ...t, pinned } : t)));
    const { error } = await supabase.from("thoughts").update({ pinned }).eq("id", id);
    if (error) {
      console.error("Failed to pin thought:", error.message);
      setThoughts((prev) => prev.map((t) => (t.id === id ? { ...t, pinned: !pinned } : t)));
    }
  }, []);

  const reflect = useCallback(async (id, followUp = null) => {
    setReflecting((prev) => ({ ...prev, [id]: true }));
    setReflectErrors((prev) => ({ ...prev, [id]: undefined }));
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      let timeZone = "UTC";
      try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { /* default */ }
      const response = await fetch("/api/reflect", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ thoughtId: id, timeZone, followUp }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Couldn't get a reflection — try again.");
      setThoughts((prev) => prev.map((t) => (
        t.id === id ? { ...t, reflection: body.reflection, reflected_at: body.reflected_at } : t
      )));
      return true;
    } catch (err) {
      setReflectErrors((prev) => ({ ...prev, [id]: err.message }));
      return false;
    } finally {
      setReflecting((prev) => ({ ...prev, [id]: false }));
    }
  }, []);

  // Returns an error message, or null on success.
  const editThought = useCallback(async (id, { text, type }) => {
    const target = thoughtsRef.current.find((t) => t.id === id);
    const cleanText = (text || "").trim().slice(0, 500);
    const cleanType = normalizeThoughtType(type) || target?.type;
    if (!target || !cleanText) return "A thought can't be empty.";
    const patch = { text: cleanText, type: cleanType };
    setThoughts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    const { error } = await supabase.from("thoughts").update(patch).eq("id", id);
    if (error) {
      setThoughts((prev) => prev.map((t) => (t.id === id ? target : t)));
      return "Couldn't save that edit — try again.";
    }
    return null;
  }, []);

  const deleteThought = useCallback(async (id) => {
    const target = thoughtsRef.current.find((t) => t.id === id);
    if (!target) return null;
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    const { data, error } = await supabase.from("thoughts").delete().eq("id", id).select("id");
    if (error || !data?.length) {
      // No row deleted usually means the delete policy hasn't been added yet.
      setThoughts((prev) => [target, ...prev].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
      return "Couldn't delete — re-run supabase/schema.sql to enable deleting thoughts.";
    }
    return null;
  }, []);

  const repeatAlerts = useMemo(
    () => findRepeatThemes(thoughts).filter((a) => (dismissedAlerts[a.theme] || 0) < a.count),
    [thoughts, dismissedAlerts]
  );

  // Hidden until the theme comes up again (count goes up).
  const dismissAlert = useCallback((theme, count) => {
    setDismissedAlerts((prev) => {
      const next = { ...prev, [theme]: count };
      storage.set(ALERTS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const themes = useMemo(() => topThemes(thoughts), [thoughts]);

  return {
    thoughts, loaded, loadError, themes,
    addThoughts, togglePin, reflect, reflecting, reflectErrors,
    editThought, deleteThought,
    repeatAlerts, dismissAlert,
  };
}
