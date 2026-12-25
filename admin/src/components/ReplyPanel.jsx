import React, { useEffect, useState } from "react";
import client from "../api/client";
import { useToast } from "../lib/toast-context";
import { timeAgo } from "../lib/time";

const CATEGORIES = ["billing", "shipping", "product", "account", "technical", "other"];
const PRIORITIES = ["low", "normal", "high", "urgent"];

export default function ReplyPanel({ message, onUpdated, onUnauthorized, onBack }) {
  const notify = useToast();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [sources, setSources] = useState([]);
  const [events, setEvents] = useState([]);
  const [canned, setCanned] = useState([]);
  const [assignee, setAssignee] = useState(message?.assignedTo || "");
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

  // Canned replies are small and rarely change: load once per opened message.
  useEffect(() => {
    let live = true;
    client
      .get("/canned")
      .then((res) => live && setCanned(res.data.data))
      .catch(() => live && setCanned([]));
    return () => {
      live = false;
    };
  }, [messageId]);

  if (!message)
    return (
      <div className="content empty-state">
        <p>Select a message from the left.</p>
        <p className="preview">Pick a conversation to read it, draft an AI reply and send it.</p>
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
        notify(
          res.data.deliveryStatus === "failed" ? "Reply saved, email failed" : "Reply sent",
          res.data.deliveryStatus === "failed" ? "error" : "success",
        );
      },
      "Failed to send reply.",
    );

  const resend = () =>
    run(
      "resend",
      async () => {
        const res = await client.post(`/messages/${message.id}/resend`);
        onUpdated(res.data);
        notify(
          res.data.deliveryStatus === "sent" ? "Email sent" : "Email failed again",
          res.data.deliveryStatus === "sent" ? "success" : "error",
        );
      },
      "Failed to resend email.",
    );

  const triage = () =>
    run(
      "triage",
      async () => {
        onUpdated((await client.post(`/messages/${message.id}/triage`)).data);
        notify("Category and priority suggested");
      },
      "Failed to triage message.",
    );

  const override = (field, value) =>
    run(
      "override",
      async () =>
        onUpdated((await client.patch(`/messages/${message.id}`, { [field]: value })).data),
      "Failed to update message.",
    );

  const assign = (value) =>
    run(
      "assign",
      async () => {
        onUpdated((await client.patch(`/messages/${message.id}`, { assignedTo: value })).data);
        notify(value ? `Assigned to ${value}` : "Unassigned");
      },
      "Failed to assign message.",
    );

  return (
    <div className="content">
      {onBack && (
        <button className="back-btn btn-sm" onClick={onBack}>
          ← Inbox
        </button>
      )}
      <div className="detail-head">
        <h2>{message.customerEmail}</h2>
        <div className="badges">
          <span className={`status ${message.status}`}>{message.status}</span>
          {message.priority && (
            <span className={`status prio-${message.priority}`}>{message.priority}</span>
          )}
          {message.category && <span className="status tag-category">{message.category}</span>}
          {message.createdAt && (
            <span className="preview" title={new Date(message.createdAt).toLocaleString()}>
              received {timeAgo(message.createdAt)}
            </span>
          )}
        </div>
      </div>
      <h3>Customer message</h3>
      <p className="full-message">{message.text}</p>
      <div className="row">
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
        <button className="btn-ai" onClick={triage} disabled={!!busy}>
          {busy === "triage" ? "Suggesting..." : "AI suggest"}
        </button>
      </div>
      <form
        className="row gap-top"
        onSubmit={(e) => {
          e.preventDefault();
          assign(assignee.trim() || null);
        }}
      >
        <input
          aria-label="Assigned to"
          placeholder="Assign to..."
          maxLength={100}
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
        />
        <button type="submit" disabled={!!busy}>
          {assignee.trim() ? "Assign" : "Unassign"}
        </button>
      </form>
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
              <button className="btn-primary" onClick={resend} disabled={!!busy}>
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
          {canned.length > 0 && (
            <select
              aria-label="Canned reply"
              value=""
              onChange={(e) => {
                const item = canned.find((c) => String(c.id) === e.target.value);
                if (item) setReply((r) => (r ? `${r}\n\n${item.body}` : item.body));
              }}
            >
              <option value="">Insert canned reply...</option>
              {canned.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          )}
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Write your response..."
          />
          <div className="row gap-top">
            <button className="btn-ai" onClick={generate} disabled={!!busy}>
              {busy === "ai" ? "Generating..." : "Generate AI Reply"}
            </button>
            <button className="btn-primary" onClick={send} disabled={!!busy || !reply.trim()}>
              {busy === "send" ? "Sending..." : "Send Reply"}
            </button>
          </div>
        </>
      )}
      {events.length > 0 && (
        <>
          <h3>History</h3>
          <ul className="preview history">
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
