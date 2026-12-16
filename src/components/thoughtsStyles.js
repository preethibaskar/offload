// Styles for the Thoughts tab. Uses the CSS variables defined on .offload-app.
export const THOUGHTS_CSS = `
  .thoughts-tab { --worry: #b0503f; --worry-bg: #f4e6e1; }
  .thoughts-error { margin: 0 0 18px; }
  .tab-error { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .thoughts-empty { background: var(--paper-raised); border: 1px dashed var(--line); border-radius: 12px;
    padding: 22px 18px; font-size: 14px; line-height: 1.55; color: var(--ink-soft); }

  .repeat-alert { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: var(--tomorrow-bg);
    color: var(--tomorrow); border: 1px solid var(--tomorrow); border-radius: 12px; padding: 12px 14px;
    font-size: 13.5px; margin-bottom: 14px; }
  .repeat-alert-text { flex: 1; min-width: 200px; line-height: 1.45; }
  .repeat-alert-actions { display: flex; align-items: center; gap: 4px; }
  .repeat-btn { border: none; background: var(--tomorrow); color: var(--paper); border-radius: 8px;
    padding: 7px 12px; font-size: 12.5px; font-weight: 600; cursor: pointer; font-family: inherit; }
  .repeat-btn:hover { opacity: 0.9; }

  .thought-section { background: var(--paper-raised); border: 1px solid var(--line); border-radius: 12px;
    padding: 14px; margin-bottom: 16px; }
  .thought-section-title { display: flex; align-items: center; gap: 7px; margin: 0 0 8px; font-size: 13px;
    font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--ink-soft); }
  .thought-section-title .tray-count { margin-left: auto; }

  .thought-card { padding: 10px 6px; border-radius: 8px; border-bottom: 1px solid var(--line); }
  .thought-card:last-of-type { border-bottom: none; }
  .thought-row { display: flex; align-items: flex-start; gap: 10px; }
  .thought-emoji { font-size: 16px; line-height: 1.3; flex-shrink: 0; }
  .thought-body { flex: 1; min-width: 0; }
  .thought-text { margin: 0; font-size: 14.5px; line-height: 1.45; overflow-wrap: anywhere; }
  .thought-meta { display: flex; align-items: center; gap: 8px; margin-top: 4px; font-size: 11.5px;
    color: var(--ink-soft); font-family: 'IBM Plex Mono', monospace; flex-wrap: wrap; }
  .theme-chip { background: var(--week-bg); color: var(--week); border-radius: 4px; padding: 1px 6px; }

  .help-btn { display: inline-flex; align-items: center; gap: 5px; margin: 8px 0 0 26px; border: 1px solid var(--line);
    background: var(--paper); color: var(--ink-soft); border-radius: 999px; padding: 4px 10px; font-size: 12px;
    cursor: pointer; font-family: inherit; }
  .help-btn:hover { color: var(--tomorrow); border-color: var(--tomorrow); }
  .help-btn.subtle { border: none; background: none; padding: 2px 0; }

  .reflect-card { margin: 10px 0 0 26px; background: var(--paper); border-radius: 10px; padding: 12px 14px;
    font-size: 13.5px; line-height: 1.5; }
  .reflect-card section + section { margin-top: 10px; }
  .reflect-card h4 { margin: 0 0 3px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em;
    color: var(--tomorrow); font-weight: 600; }
  .reflect-card p { margin: 0; }
  .reflect-card ul { margin: 0; padding-left: 18px; }
  .reflect-loading { display: flex; align-items: center; gap: 8px; color: var(--ink-soft); }
  .reflect-error { color: var(--waiting); font-size: 12.5px; margin-top: 8px; }
  .reflect-again { display: inline-flex; align-items: center; gap: 5px; margin-top: 12px; border: none;
    background: none; color: var(--ink-soft); font-size: 12px; cursor: pointer; padding: 0; font-family: inherit; }
  .reflect-again:hover:not(:disabled) { color: var(--ink); }

  .support-note { margin: 10px 0 0 26px; background: var(--worry-bg); color: var(--ink); border-left: 3px solid var(--worry);
    border-radius: 8px; padding: 10px 12px; font-size: 13px; line-height: 1.5; }
  .reflect-card .support-note { margin: 0 0 12px; }
  .support-note a { color: var(--worry); }

  .show-more { border: none; background: none; color: var(--ink-soft); font-size: 12.5px; cursor: pointer;
    padding: 8px 6px 0; font-family: inherit; }
  .show-more:hover { color: var(--ink); }

  .thought-actions { display: flex; align-items: center; gap: 1px; flex-shrink: 0; }
  .thought-actions .icon-btn:not(:last-child) { opacity: 0; transition: opacity 0.12s ease; }
  .thought-card:hover .thought-actions .icon-btn, .thought-actions .icon-btn:focus-visible { opacity: 1; }
  @media (hover: none) { .thought-actions .icon-btn:not(:last-child) { opacity: 1; } }

  .thought-edit textarea { width: 100%; min-height: 60px; font-family: inherit; font-size: 14.5px; line-height: 1.45;
    border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; background: var(--paper); color: var(--ink);
    outline: none; resize: vertical; }
  .thought-edit textarea:focus { border-color: var(--ink-soft); }
  .thought-edit-row { display: flex; align-items: center; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
  .thought-edit-row select { font-size: 12.5px; border: 1px solid var(--line); border-radius: 6px; padding: 5px 6px;
    background: var(--paper-raised); font-family: inherit; color: var(--ink); }
  .edit-save, .confirm-yes { border: none; background: var(--ink); color: var(--paper); border-radius: 6px;
    padding: 6px 12px; font-size: 12.5px; font-weight: 600; cursor: pointer; font-family: inherit; }
  .edit-save:disabled { opacity: 0.5; cursor: default; }
  .confirm-yes { background: var(--waiting); }
  .edit-cancel { border: 1px solid var(--line); background: var(--paper-raised); color: var(--ink-soft);
    border-radius: 6px; padding: 6px 12px; font-size: 12.5px; cursor: pointer; font-family: inherit; }
  .edit-cancel:hover { color: var(--ink); border-color: var(--ink-soft); }
  .confirm-delete { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0 0 26px;
    background: var(--waiting-bg); color: var(--waiting); border-radius: 8px; padding: 8px 10px; font-size: 13px; }
  .confirm-delete span { flex: 1; min-width: 140px; }
  .card-error { margin-left: 26px; }

  .followups { margin-top: 12px; border-top: 1px solid var(--line); padding-top: 10px; }
  .followup { margin-bottom: 10px; }
  .followup-q { margin: 0 0 4px auto; max-width: 85%; width: fit-content; background: var(--tomorrow-bg);
    color: var(--ink); border-radius: 10px 10px 2px 10px; padding: 6px 10px; white-space: pre-wrap; }
  .followup-a { margin: 0; white-space: pre-wrap; }
  .followup .support-note { margin: 6px 0; }
  .followup-form { display: flex; gap: 6px; align-items: flex-end; }
  .followup-form textarea { flex: 1; min-height: 36px; max-height: 140px; field-sizing: content; resize: none;
    font-family: inherit; font-size: 13.5px; line-height: 1.4; border: 1px solid var(--line); border-radius: 8px;
    padding: 8px 10px; background: var(--paper-raised); color: var(--ink); outline: none; }
  .followup-form textarea:focus { border-color: var(--tomorrow); }
  .followup-form button { border: none; background: var(--tomorrow); color: var(--paper); border-radius: 8px;
    width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
  .followup-form button:disabled { opacity: 0.45; cursor: default; }

  @media (max-width: 640px) {
    .help-btn, .reflect-card, .support-note, .confirm-delete, .card-error { margin-left: 0; }
    .followup-form textarea { font-size: 16px; }
  }
`;
