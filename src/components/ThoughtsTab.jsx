import { useState } from "react";
import { Pin, PinOff, Sparkles, Repeat2, X, Pencil, Trash2 } from "lucide-react";
import { THOUGHT_TYPES, THOUGHT_META, REFLECTABLE_TYPES, displayTheme } from "../../shared/thoughts.js";
import ReflectionCard, { SupportNote } from "./ReflectionCard";
import { THOUGHTS_CSS } from "./thoughtsStyles";

const SECTION_PREVIEW = 5;

function fmtWhen(iso) {
  const d = new Date(iso);
  const now = new Date();
  const days = Math.floor((new Date(now.toDateString()) - new Date(d.toDateString())) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function ThoughtCard({ thought, open, onToggleOpen, api, onError }) {
  const meta = THOUGHT_META[thought.type];
  const canReflect = REFLECTABLE_TYPES.includes(thought.type);
  const loading = !!api.reflecting[thought.id];
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(thought.text);
  const [draftType, setDraftType] = useState(thought.type);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [cardError, setCardError] = useState("");

  const startEdit = () => {
    setDraftText(thought.text);
    setDraftType(thought.type);
    setCardError("");
    setEditing(true);
  };
  const saveEdit = async () => {
    const err = await api.editThought(thought.id, { text: draftText, type: draftType });
    if (err) setCardError(err);
    else setEditing(false);
  };
  const doDelete = async () => {
    const err = await api.deleteThought(thought.id);
    // The card unmounts while deleting, so report failures at the tab level.
    if (err) onError(err);
  };
  const startOver = () => {
    if (thought.reflection?.followups?.length && !window.confirm("Start over? This clears the follow-up conversation.")) return;
    api.reflect(thought.id);
  };

  const startHelp = () => {
    onToggleOpen(thought.id, true);
    if (!thought.reflection && !loading) api.reflect(thought.id);
  };
  return (
    <div className={`thought-card ${thought.pinned ? "pinned" : ""}`}>
      <div className="thought-row">
        <span className="thought-emoji" aria-label={meta.single}>{meta.emoji}</span>
        <div className="thought-body">
          {editing ? (
            <div className="thought-edit">
              <textarea
                autoFocus
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveEdit(); }
                  if (e.key === "Escape") setEditing(false);
                }}
              />
              <div className="thought-edit-row">
                <select value={draftType} onChange={(e) => setDraftType(e.target.value)} aria-label="Type">
                  {THOUGHT_TYPES.map((t) => (
                    <option key={t} value={t}>{THOUGHT_META[t].emoji} {THOUGHT_META[t].single}</option>
                  ))}
                </select>
                <button type="button" className="edit-save" onClick={saveEdit} disabled={!draftText.trim()}>Save</button>
                <button type="button" className="edit-cancel" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <>
              <p className="thought-text">{thought.text}</p>
              <div className="thought-meta">
                <span>{fmtWhen(thought.created_at)}</span>
                {thought.theme && <span className="theme-chip">{displayTheme(thought.theme)}</span>}
              </div>
            </>
          )}
        </div>
        {!editing && (
          <div className="thought-actions">
            <button type="button" className="icon-btn" title="Edit" onClick={startEdit}><Pencil size={13} /></button>
            <button type="button" className="icon-btn danger" title="Delete" onClick={() => setConfirmDelete(true)}><Trash2 size={13} /></button>
            <button
              type="button"
              className="icon-btn"
              title={thought.pinned ? "Unpin" : "Pin to top"}
              onClick={() => api.togglePin(thought.id)}
            >
              {thought.pinned ? <PinOff size={14} /> : <Pin size={14} />}
            </button>
          </div>
        )}
      </div>
      {confirmDelete && (
        <div className="confirm-delete">
          <span>Delete this {meta.single.toLowerCase()} for good?</span>
          <button type="button" className="confirm-yes" onClick={doDelete}>Delete</button>
          <button type="button" className="edit-cancel" onClick={() => setConfirmDelete(false)}>Keep</button>
        </div>
      )}
      {cardError && <div className="reflect-error card-error">{cardError}</div>}
      {thought.distress && !open && <SupportNote />}
      {canReflect && (
        open ? (
          <>
            <ReflectionCard
              reflection={thought.reflection}
              loading={loading}
              error={api.reflectErrors[thought.id]}
              onRetry={startOver}
              onFollowUp={(q) => api.reflect(thought.id, q)}
            />
            <button type="button" className="help-btn subtle" onClick={() => onToggleOpen(thought.id, false)}>Hide</button>
          </>
        ) : (
          <button type="button" className="help-btn" onClick={startHelp}>
            <Sparkles size={12} /> {thought.reflection ? "Show reflection" : "Help me think about this"}
          </button>
        )
      )}
    </div>
  );
}

export default function ThoughtsTab({ api }) {
  const { thoughts, loaded, loadError, repeatAlerts, dismissAlert } = api;
  const [openIds, setOpenIds] = useState({});
  const [expanded, setExpanded] = useState({});
  const [tabError, setTabError] = useState("");
  const toggleOpen = (id, value) => setOpenIds((prev) => ({ ...prev, [id]: value }));

  const lookDifferently = (alert) => {
    toggleOpen(alert.latest.id, true);
    api.reflect(alert.latest.id);
    setTimeout(() => {
      document.getElementById(`thought-${alert.latest.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };

  const pinned = thoughts.filter((t) => t.pinned);
  const renderCard = (t) => (
    <div id={`thought-${t.id}`} key={t.id}>
      <ThoughtCard thought={t} open={!!openIds[t.id]} onToggleOpen={toggleOpen} api={api} onError={setTabError} />
    </div>
  );

  return (
    <div className="thoughts-tab">
      <style>{THOUGHTS_CSS}</style>

      {loadError && <div className="error-banner thoughts-error">{loadError}</div>}
      {tabError && (
        <div className="error-banner thoughts-error tab-error">
          <span>{tabError}</span>
          <button type="button" className="icon-btn" title="Dismiss" onClick={() => setTabError("")}><X size={13} /></button>
        </div>
      )}

      {repeatAlerts.map((alert) => (
        <div className="repeat-alert" key={alert.theme}>
          <Repeat2 size={16} />
          <span className="repeat-alert-text">
            <b>{displayTheme(alert.theme)}</b> keeps coming back — {alert.count} times in the last 2 weeks.
            Want to look at it differently?
          </span>
          <div className="repeat-alert-actions">
            <button type="button" className="repeat-btn" onClick={() => lookDifferently(alert)}>Look at it differently</button>
            <button type="button" className="icon-btn" title="Dismiss" onClick={() => dismissAlert(alert.theme, alert.count)}>
              <X size={14} />
            </button>
          </div>
        </div>
      ))}

      {loaded && thoughts.length === 0 && !loadError && (
        <div className="thoughts-empty">
          Nothing here yet. Worries, feelings, ideas and things to remember from your brain dumps
          land here automatically — just dump everything on the Tasks tab.
        </div>
      )}

      {pinned.length > 0 && (
        <section className="thought-section">
          <h3 className="thought-section-title"><Pin size={13} /> Pinned</h3>
          {pinned.map(renderCard)}
        </section>
      )}

      {THOUGHT_TYPES.map((type) => {
        const list = thoughts.filter((t) => t.type === type && !t.pinned);
        if (!list.length) return null;
        const showAll = expanded[type];
        const visible = showAll ? list : list.slice(0, SECTION_PREVIEW);
        return (
          <section className="thought-section" key={type}>
            <h3 className="thought-section-title">
              {THOUGHT_META[type].emoji} {THOUGHT_META[type].label}
              <span className="tray-count">{list.length}</span>
            </h3>
            {visible.map(renderCard)}
            {list.length > SECTION_PREVIEW && (
              <button type="button" className="show-more" onClick={() => setExpanded((p) => ({ ...p, [type]: !showAll }))}>
                {showAll ? "Show fewer" : `Show all ${list.length}`}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
