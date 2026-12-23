import React from "react";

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
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="sidebar">
      <h2>Inbox</h2>
      <button onClick={onLogout}>Log out</button>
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
