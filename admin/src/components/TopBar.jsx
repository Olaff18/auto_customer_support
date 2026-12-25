import React from "react";

const TABS = [
  ["inbox", "Inbox"],
  ["kb", "Knowledge base"],
  ["canned", "Canned replies"],
];

export default function TopBar({ view, onView, onExport, onLogout }) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          S
        </span>
        Support desk
      </div>
      <nav aria-label="Main">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            className={`tab ${view === value ? "active" : ""}`}
            aria-current={view === value ? "page" : undefined}
            onClick={() => onView(value)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="topbar-actions">
        {view === "inbox" && (
          <button className="btn-sm" onClick={onExport}>
            Export CSV
          </button>
        )}
        <button className="btn-sm" onClick={onLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
