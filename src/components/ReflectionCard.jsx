import { useState } from "react";
import { Loader2, RefreshCw, Send } from "lucide-react";

// Fixed text (never model-generated) so numbers/links are always correct.
export function SupportNote() {
  return (
    <div className="support-note" role="note">
      <b>You don't have to carry this alone.</b> If you're thinking about hurting yourself or feel unsafe,
      please reach out now: in the US, call or text <b>988</b> (Suicide &amp; Crisis Lifeline); elsewhere,
      find a local line at <a href="https://findahelpline.com" target="_blank" rel="noreferrer">findahelpline.com</a>.
      If you're in immediate danger, call your local emergency number. Talking to someone you trust can help too.
    </div>
  );
}

function FollowUps({ followups, loading, onAsk }) {
  const [draft, setDraft] = useState("");
  const [asked, setAsked] = useState(null); // question shown while waiting
  const submit = async () => {
    const q = draft.trim();
    if (!q || loading) return;
    setAsked(q);
    setDraft("");
    const ok = await onAsk(q);
    setAsked(null);
    if (!ok) setDraft(q); // keep their question so they can retry
  };
  return (
    <div className="followups">
      {followups.map((f, i) => (
        <div className="followup" key={`${f.at}-${i}`}>
          <p className="followup-q">{f.question}</p>
          {f.support && <SupportNote />}
          <p className="followup-a">{f.answer}</p>
        </div>
      ))}
      {asked && (
        <div className="followup">
          <p className="followup-q">{asked}</p>
          <p className="followup-a reflect-loading"><Loader2 size={13} className="spin" /> Thinking...</p>
        </div>
      )}
      <div className="followup-form">
        <textarea
          rows={1}
          placeholder="Ask a follow-up, or push back..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
          disabled={loading}
        />
        <button type="button" onClick={submit} disabled={loading || !draft.trim()} title="Send">
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}

export default function ReflectionCard({ reflection, loading, error, onRetry, onFollowUp }) {
  if (loading && !reflection) {
    return (
      <div className="reflect-card reflect-loading">
        <Loader2 size={14} className="spin" /> Thinking it through with you...
      </div>
    );
  }
  if (!reflection) {
    return error ? <div className="reflect-card reflect-error">{error}</div> : null;
  }
  const { reframe, questions = [], nextStep, pattern, support } = reflection;
  return (
    <div className="reflect-card">
      {support && <SupportNote />}
      {reframe && (
        <section>
          <h4>A different angle</h4>
          <p>{reframe}</p>
        </section>
      )}
      {questions.length > 0 && (
        <section>
          <h4>Questions to sit with</h4>
          <ul>{questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </section>
      )}
      {nextStep && (
        <section>
          <h4>One small step</h4>
          <p>{nextStep}</p>
        </section>
      )}
      {pattern && (
        <section>
          <h4>The pattern</h4>
          <p>{pattern}</p>
        </section>
      )}
      <FollowUps followups={reflection.followups || []} loading={loading} onAsk={onFollowUp} />
      {error && <div className="reflect-error">{error}</div>}
      <button type="button" className="reflect-again" onClick={onRetry} disabled={loading}
        title="Get a fresh reflection (clears this conversation)">
        <RefreshCw size={12} /> Start over
      </button>
    </div>
  );
}
