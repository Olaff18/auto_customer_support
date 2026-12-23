import React, { useState } from "react";

const CATEGORIES = ["billing", "shipping", "product", "account", "technical", "other"];
const PRIORITIES = ["low", "normal", "high", "urgent"];

const FILTERS = [
  ["", "All"],
  ["unresolved", "Unresolved"],
  ["resolved", "Resolved"],
];

export default function MessageList({
  messages,
  selectedId,
  onSelect,
  status,
  onStatus,
  page,
  limit,
  total,
  onPage,
  loading,
  error,
  onRetry,
  onLogout,
  filters,
  onFilters,
  onOpenKb,
  onExport,
  onOpenCanned,
}) {
  const [draft, setDraft] = useState(filters.q);
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="sidebar">
      <h2>Inbox</h2>
      <button onClick={onLogout}>Log out</button>
      <button onClick={onOpenKb} style={{ marginLeft: 8 }}>
        Knowledge base
      </button>
      <button onClick={onOpenCanned} style={{ marginTop: 8 }}>
        Canned replies
      </button>
      <button onClick={onExport} style={{ marginLeft: 8 }}>
        Export CSV
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onFilters({ ...filters, q: draft.trim() });
        }}
        style={{ marginTop: 12 }}
      >
        <input
          type="search"
          aria-label="Search messages"
          placeholder="Search email, message, reply"
          value={draft}
          maxLength={100}
          onChange={(e) => setDraft(e.target.value)}
          style={{ width: "100%", boxSizing: "border-box", padding: 6 }}
        />
      </form>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <select
          aria-label="Category filter"
          value={filters.category}
          onChange={(e) => onFilters({ ...filters, category: e.target.value })}
        >
          <option value="">Any category</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Priority filter"
          value={filters.priority}
          onChange={(e) => onFilters({ ...filters, priority: e.target.value })}
        >
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select
          aria-label="Assignment filter"
          value={filters.unassigned}
          onChange={(e) => onFilters({ ...filters, unassigned: e.target.value })}
        >
          <option value="">Anyone</option>
          <option value="true">Unassigned</option>
        </select>
      </div>
      <div className="filters" style={{ marginTop: 16 }}>
        {FILTERS.map(([value, label]) => (
          <button
            key={label}
            className={status === value ? "active" : ""}
            onClick={() => onStatus(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="banner" role="alert">
          {error}{" "}
          <button onClick={onRetry} style={{ margin: 0, padding: "2px 8px" }}>
            Retry
          </button>
        </div>
      )}
      {loading && <p>Loading...</p>}
      {!loading && !error && messages.length === 0 && <p>No messages.</p>}

      {messages.map((m) => (
        <div
          key={m.id}
          className={`message-item ${selectedId === m.id ? "active" : ""}`}
          onClick={() => onSelect(m)}
        >
          <p>
            <strong>{m.customerEmail}</strong>
          </p>
          <p className="preview">{m.text.length > 40 ? `${m.text.slice(0, 40)}...` : m.text}</p>
          <span className={`status ${m.status}`}>{m.status}</span>
          {m.priority && (
            <span className={`status prio-${m.priority}`} style={{ marginLeft: 6 }}>
              {m.priority}
            </span>
          )}
          {m.category && (
            <span className="status" style={{ marginLeft: 6, background: "#eef" }}>
              {m.category}
            </span>
          )}
          {m.assignedTo && (
            <span className="status" style={{ marginLeft: 6, background: "#efe" }}>
              {m.assignedTo}
            </span>
          )}
          {m.deliveryStatus === "failed" && (
            <span className="status failed" style={{ marginLeft: 6 }}>
              email failed
            </span>
          )}
        </div>
      ))}

      <div className="pager">
        <button
          disabled={page <= 1 || loading}
          onClick={() => onPage(page - 1)}
          style={{ margin: 0 }}
        >
          Prev
        </button>
        <span>
          {page} / {pages}
        </span>
        <button
          disabled={page >= pages || loading}
          onClick={() => onPage(page + 1)}
          style={{ margin: 0 }}
        >
          Next
        </button>
      </div>
    </div>
  );
}
