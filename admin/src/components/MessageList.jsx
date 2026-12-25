import React, { useState } from "react";
import { timeAgo } from "../lib/time";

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
  filters,
  onFilters,
}) {
  const [draft, setDraft] = useState(filters.q);
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="sidebar">
      <h2>
        Inbox <span className="count">{total}</span>
      </h2>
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
      {loading && messages.length === 0 && (
        <div aria-busy="true" aria-label="Loading messages">
          {[0, 1, 2].map((n) => (
            <div key={n} className="message-item skeleton" />
          ))}
        </div>
      )}
      {!loading && !error && messages.length === 0 && <p>No messages.</p>}

      {messages.map((m) => (
        <div
          key={m.id}
          className={`message-item ${selectedId === m.id ? "active" : ""}`}
          tabIndex={0}
          aria-current={selectedId === m.id ? "true" : undefined}
          onClick={() => onSelect(m)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(m);
            }
          }}
        >
          <div className="item-head">
            <span className="avatar" aria-hidden="true">
              {(m.customerEmail || "?").charAt(0).toUpperCase()}
            </span>
            <strong className="item-email">{m.customerEmail}</strong>
            <time className="item-time" dateTime={m.createdAt} title={m.createdAt}>
              {m.createdAt ? timeAgo(m.createdAt) : ""}
            </time>
          </div>
          <p className="preview">{m.text.length > 80 ? `${m.text.slice(0, 80)}...` : m.text}</p>
          <div className="badges">
            <span className={`status ${m.status}`}>{m.status}</span>
            {m.priority && <span className={`status prio-${m.priority}`}>{m.priority}</span>}
            {m.category && <span className="status tag-category">{m.category}</span>}
            {m.assignedTo && <span className="status tag-assignee">{m.assignedTo}</span>}
            {m.deliveryStatus === "failed" && <span className="status failed">email failed</span>}
          </div>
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
