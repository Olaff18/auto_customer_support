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
      <div className="toolbar">
        <button className="btn-sm" onClick={onOpenKb}>
          Knowledge base
        </button>
        <button className="btn-sm" onClick={onOpenCanned}>
          Canned replies
        </button>
        <button className="btn-sm" onClick={onExport}>
          Export CSV
        </button>
        <button className="btn-sm" onClick={onLogout}>
          Log out
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onFilters({ ...filters, q: draft.trim() });
        }}
      >
        <input
          type="search"
          aria-label="Search messages"
          placeholder="Search email, message, reply"
          value={draft}
          maxLength={100}
          onChange={(e) => setDraft(e.target.value)}
          className="field-full"
        />
      </form>
      <div className="row gap-top">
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
      <div className="filters">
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
          <button onClick={onRetry} className="btn-sm">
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
          {m.priority && <span className={`status prio-${m.priority}`}>{m.priority}</span>}
          {m.category && <span className="status tag-category">{m.category}</span>}
          {m.assignedTo && <span className="status tag-assignee">{m.assignedTo}</span>}
          {m.deliveryStatus === "failed" && <span className="status failed">email failed</span>}
        </div>
      ))}

      <div className="pager">
        <button disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}>
          Prev
        </button>
        <span>
          {page} / {pages}
        </span>
        <button disabled={page >= pages || loading} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
