import React, { useCallback, useEffect, useState } from "react";
import client from "../api/client";

const EMPTY = { id: null, title: "", body: "" };

// Canned reply editor. These appear in the "Insert canned reply" picker when answering.
export default function CannedPanel({ onBack, onUnauthorized }) {
  const [items, setItems] = useState([]);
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

  const load = useCallback(async () => {
    try {
      setItems((await client.get("/canned")).data.data);
      setError("");
    } catch (err) {
      fail(err, "Failed to load canned replies.");
    }
  }, [fail]);

  useEffect(() => {
    // Initial fetch; load() only sets state after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { title: form.title, body: form.body };
      if (form.id) await client.put(`/canned/${form.id}`, body);
      else await client.post("/canned", body);
      setForm(EMPTY);
      await load();
    } catch (err) {
      fail(err, "Failed to save canned reply.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    try {
      await client.delete(`/canned/${item.id}`);
      if (form.id === item.id) setForm(EMPTY);
      await load();
    } catch (err) {
      fail(err, "Failed to delete canned reply.");
    }
  };

  return (
    <div className="content" style={{ maxWidth: 800 }}>
      <button onClick={onBack} style={{ marginTop: 0 }}>
        Back to inbox
      </button>
      <h2>Canned replies</h2>
      {error && (
        <div className="banner" role="alert">
          {error}
        </div>
      )}
      <form onSubmit={save}>
        <h3>{form.id ? "Edit canned reply" : "New canned reply"}</h3>
        <input
          aria-label="Title"
          placeholder="Title"
          value={form.title}
          maxLength={100}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          style={{ width: "100%", boxSizing: "border-box", padding: 6 }}
        />
        <textarea
          aria-label="Body"
          placeholder="Reply text"
          value={form.body}
          maxLength={5000}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
        />
        <button type="submit" disabled={busy || !form.title.trim() || !form.body.trim()}>
          {busy ? "Saving..." : form.id ? "Save changes" : "Add canned reply"}
        </button>
        {form.id && (
          <button type="button" onClick={() => setForm(EMPTY)} style={{ marginLeft: 8 }}>
            Cancel
          </button>
        )}
      </form>
      <h3>Saved replies</h3>
      {items.length === 0 && <p>No canned replies.</p>}
      {items.map((c) => (
        <div className="kb-row" key={c.id}>
          <strong>{c.title}</strong>
          <p className="preview">{c.body.length > 200 ? `${c.body.slice(0, 200)}...` : c.body}</p>
          <button
            onClick={() => setForm({ id: c.id, title: c.title, body: c.body })}
            style={{ marginTop: 0 }}
          >
            Edit
          </button>
          <button
            onClick={() => remove(c)}
            style={{ marginTop: 0, marginLeft: 8, background: "#c0392b" }}
          >
            Delete
          </button>
        </div>
      ))}
    </div>
  );
}
