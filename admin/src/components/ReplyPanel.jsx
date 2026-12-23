import React, { useState } from "react";
import client from "../api/client";

export default function ReplyPanel({ message, onUpdated, onUnauthorized }) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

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

  return (
    <div className="content">
      <h2>Message from {message.customerEmail}</h2>
      <p className="full-message">{message.text}</p>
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
    </div>
  );
}
