import React, { useCallback, useEffect, useState } from "react";
import client from "../api/client";

const EMPTY = { id: null, title: "", body: "" };

// Knowledge base editor. AI reply drafts are grounded in these articles.
export default function KbPanel({ onBack, onUnauthorized }) {
  const [articles, setArticles] = useState([]);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const fail = useCallback(
    (err, fallback) => {
      if (err.response?.status === 401) onUnauthorized();
      else setError(err.response?.data?.error || fallback);
    },
    [onUnauthorized],
  );

  const load = useCallback(
    async (query) => {
      try {
        const res = await client.get("/kb", { params: { limit: 100, ...(query && { q: query }) } });
        setArticles(res.data.data);
        setError("");
      } catch (err) {
        fail(err, "Failed to load articles.");
      }
    },
    [fail],
  );

  useEffect(() => {
    // Initial fetch; load() only sets state after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load("");
  }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { title: form.title, body: form.body };
      if (form.id) await client.put(`/kb/${form.id}`, body);
      else await client.post("/kb", body);
      setForm(EMPTY);
      await load(q);
    } catch (err) {
      fail(err, "Failed to save article.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.title}"?`)) return;
    try {
      await client.delete(`/kb/${a.id}`);
      if (form.id === a.id) setForm(EMPTY);
      await load(q);
    } catch (err) {
      fail(err, "Failed to delete article.");
    }
  };

  return (
    <div className="content" style={{ maxWidth: 800 }}>
      <button onClick={onBack} style={{ marginTop: 0 }}>
        Back to inbox
      </button>
      <h2>Knowledge base</h2>
      <p className="preview">
        AI reply drafts only state policies found in these articles. Keep them short and current.
      </p>
      {error && (
        <div className="banner" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={save}>
        <h3>{form.id ? "Edit article" : "New article"}</h3>
        <input
          aria-label="Title"
          placeholder="Title"
          value={form.title}
          maxLength={200}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          style={{ width: "100%", boxSizing: "border-box", padding: 6 }}
        />
        <textarea
          aria-label="Body"
          placeholder="What should the assistant know? e.g. Refunds are issued within 14 days of purchase."
          value={form.body}
          maxLength={10000}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
        />
        <button type="submit" disabled={busy || !form.title.trim() || !form.body.trim()}>
          {busy ? "Saving..." : form.id ? "Save changes" : "Add article"}
        </button>
        {form.id && (
          <button type="button" onClick={() => setForm(EMPTY)} style={{ marginLeft: 8 }}>
            Cancel
          </button>
        )}
      </form>

      <h3>Articles</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          load(q.trim());
        }}
      >
        <input
          type="search"
          aria-label="Search articles"
          placeholder="Search articles"
          value={q}
          maxLength={100}
          onChange={(e) => setQ(e.target.value)}
          style={{ padding: 6 }}
        />
      </form>
      {articles.length === 0 && <p>No articles.</p>}
      {articles.map((a) => (
        <div className="kb-row" key={a.id}>
          <strong>{a.title}</strong>
          <p className="preview">{a.body.length > 200 ? `${a.body.slice(0, 200)}...` : a.body}</p>
          <button
            onClick={() => setForm({ id: a.id, title: a.title, body: a.body })}
            style={{ marginTop: 0 }}
          >
            Edit
          </button>
          <button
            onClick={() => remove(a)}
            style={{ marginTop: 0, marginLeft: 8, background: "#c0392b" }}
          >
            Delete
          </button>
        </div>
      ))}
    </div>
  );
}
