import React, { useEffect, useState } from "react";
import client from "../api/client";

const CATEGORIES = ["billing", "shipping", "product", "account", "technical", "other"];
const PRIORITIES = ["low", "normal", "high", "urgent"];

export default function ReplyPanel({ message, onUpdated, onUnauthorized }) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [sources, setSources] = useState([]);
  const [events, setEvents] = useState([]);
  const messageId = message?.id;
  const stamp = message?.updatedAt;

  // Re-fetch the history whenever this message changes (reply, triage, resend...).
  useEffect(() => {
    if (!messageId) return;
    let live = true;
    client
      .get(`/messages/${messageId}/audit`)
      .then((res) => live && setEvents(res.data.data))
      .catch(() => live && setEvents([]));
    return () => {
      live = false;
    };
  }, [messageId, stamp]);

  if (!message)
    return (
      <div className="content">
        <p>Select a message from the left.</p>
      </div>
    );

  const resolved = message.status === "resolved";

  const run = async (kind, fn, fallback) => {
    setBusy(kind);
    setError("");
    try {
      await fn();
    } catch (err) {
      if (err.response?.status === 401) onUnauthorized();
      else setError(err.response?.data?.error || fallback);
    } finally {
      setBusy("");
    }
  };

  const generate = () =>
    run(
      "ai",
      async () => {
        const res = await client.post(`/messages/${message.id}/ai-reply`);
        setReply(res.data.reply);
        setSources(res.data.sources || []);
      },
      "Failed to generate AI reply.",
    );

  const send = () =>
    run(
      "send",
      async () => {
        const res = await client.post(`/messages/${message.id}/reply`, { reply });
        setReply("");
        onUpdated(res.data);
      },
      "Failed to send reply.",
    );

  const resend = () =>
    run(
      "resend",
      async () => {
        const res = await client.post(`/messages/${message.id}/resend`);
        onUpdated(res.data);
      },
      "Failed to resend email.",
    );

  const triage = () =>
    run(
      "triage",
      async () => onUpdated((await client.post(`/messages/${message.id}/triage`)).data),
      "Failed to triage message.",
    );

  const override = (field, value) =>
    run(
      "override",
      async () =>
        onUpdated((await client.patch(`/messages/${message.id}`, { [field]: value })).data),
      "Failed to update message.",
    );

  return (
    <div className="content">
      <h2>Message from {message.customerEmail}</h2>
      <p className="full-message">{message.text}</p>
      <div className="triage" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <select
          aria-label="Category"
          value={message.category || ""}
          disabled={!!busy}
          onChange={(e) => override("category", e.target.value)}
        >
          <option value="" disabled>
            category: not set
          </option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Priority"
          value={message.priority || ""}
          disabled={!!busy}
          onChange={(e) => override("priority", e.target.value)}
        >
          <option value="" disabled>
            priority: not set
          </option>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <button onClick={triage} disabled={!!busy} style={{ margin: 0 }}>
          {busy === "triage" ? "Suggesting..." : "AI suggest"}
        </button>
      </div>
      {error && (
        <div className="banner" role="alert">
          {error}
        </div>
      )}

      {resolved ? (
        <>
          <h3>
            Reply sent {message.repliedAt && `(${new Date(message.repliedAt).toLocaleString()})`}
          </h3>
          <p className="full-message">{message.reply}</p>
          {message.repliedBy && <p className="preview">Replied by {message.repliedBy}</p>}
          <span className={`status ${message.deliveryStatus === "sent" ? "sent" : "failed"}`}>
            email {message.deliveryStatus || "not sent"}
          </span>
          {message.deliveryStatus === "failed" && (
            <>
              {message.deliveryError && <p className="preview">{message.deliveryError}</p>}
              <button onClick={resend} disabled={!!busy}>
                {busy === "resend" ? "Resending..." : "Retry email"}
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <h3>Your Reply:</h3>
          {sources.length > 0 && (
            <p className="preview">Drafted using: {sources.map((x) => x.title).join(", ")}</p>
          )}
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Write your response..."
          />
          <button
            onClick={generate}
            disabled={!!busy}
            style={{ background: "#28a745", marginRight: 10 }}
          >
            {busy === "ai" ? "Generating..." : "Generate AI Reply"}
          </button>
          <button onClick={send} disabled={!!busy || !reply.trim()}>
            {busy === "send" ? "Sending..." : "Send Reply"}
          </button>
        </>
      )}
      {events.length > 0 && (
        <>
          <h3>History</h3>
          <ul className="preview">
            {events.map((e) => (
              <li key={e.id}>
                {new Date(e.createdAt).toLocaleString()} - {e.actor}: {e.action.replace("_", " ")}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
