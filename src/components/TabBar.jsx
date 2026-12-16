import { ListChecks, MessageCircle } from "lucide-react";

const TABS = [
  { id: "tasks", label: "Tasks", icon: ListChecks },
  { id: "thoughts", label: "Thoughts", icon: MessageCircle },
];

// Top tabs on desktop; fixed bottom bar at phone width.
export default function TabBar({ active, onChange, badges = {} }) {
  return (
    <>
      <style>{`
        .tabbar { display: flex; gap: 4px; border-bottom: 1px solid var(--line); margin: 0 0 22px; }
        .tabbar-btn { display: flex; align-items: center; gap: 7px; border: none; background: none; cursor: pointer;
          font-family: inherit; font-size: 14px; font-weight: 500; color: var(--ink-soft);
          padding: 10px 14px; border-bottom: 2px solid transparent; margin-bottom: -1px; }
        .tabbar-btn:hover { color: var(--ink); }
        .tabbar-btn.active { color: var(--ink); border-bottom-color: var(--ink); font-weight: 600; }
        .tabbar-badge { font-family: 'IBM Plex Mono', monospace; font-size: 10.5px; background: var(--tomorrow);
          color: var(--paper); border-radius: 999px; padding: 1px 6px; line-height: 1.4; }
        @media (max-width: 640px) {
          .tabbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; margin: 0; gap: 0;
            background: var(--paper-raised); border-top: 1px solid var(--line); border-bottom: none;
            padding-bottom: env(safe-area-inset-bottom); }
          .tabbar-btn { flex: 1; flex-direction: column; gap: 3px; font-size: 11.5px; padding: 9px 0 8px;
            border-bottom: none; border-top: 2px solid transparent; margin: 0; position: relative; }
          .tabbar-btn.active { border-top-color: var(--ink); border-bottom-color: transparent; }
          .tabbar-badge { position: absolute; top: 5px; left: calc(50% + 6px); }
          .offload-app { padding-bottom: calc(90px + env(safe-area-inset-bottom)) !important; }
        }
      `}</style>
      <nav className="tabbar" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active === id}
            className={`tabbar-btn ${active === id ? "active" : ""}`}
            onClick={() => onChange(id)}
          >
            <Icon size={16} />
            <span>{label}</span>
            {badges[id] > 0 && <span className="tabbar-badge">{badges[id]}</span>}
          </button>
        ))}
      </nav>
    </>
  );
}
