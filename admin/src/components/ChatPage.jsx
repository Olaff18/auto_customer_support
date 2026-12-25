import React, { useEffect, useRef, useState } from "react";
import client from "../api/client";
import { useSlow } from "../lib/useSlow";

const GREETING = {
  role: "assistant",
  content: "Hi! I'm the support assistant. Ask me about shipping, refunds or your account.",
  local: true,
};

function errorText(err) {
  const s = err.response?.status;
  if (s === 429) return "You're sending messages too fast. Please wait a moment.";
  if (s === 502) return "The assistant is unavailable right now. You can still contact our team.";
  return "Could not reach the server. Please try again.";
}

// Public customer chat: answers from the knowledge base, hands over to the team inbox on request.
export default function ChatPage() {
  const [turns, setTurns] = useState([GREETING]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [handoff, setHandoff] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const [sending, setSending] = useState(false);
  const slow = useSlow(busy || sending);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [turns, handoff, sent]);

  const ask = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    const next = [...turns, { role: "user", content }];
    setTurns(next);
    setText("");
    setBusy(true);
    setError("");
    try {
      // The server is stateless: send the running conversation (without our local greeting).
      const messages = next
        .filter((t) => !t.local)
        .slice(-11)
        .map(({ role, content: c }) => ({ role, content: c }));
      const res = await client.post("/chat", { messages });
      setTurns([...next, { role: "assistant", content: res.data.reply }]);
      if (res.data.handoff) setHandoff(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const sendToTeam = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    const transcript = turns
      .filter((t) => !t.local)
      .map((t) => `${t.role === "user" ? "Customer" : "Assistant"}: ${t.content}`)
      .join("\n");
    try {
      await client.post("/messages", {
        customerEmail: email.trim(),
        text: `Chat transcript (passed on from the AI chat):\n${transcript}`.slice(-5000),
      });
      setSent(email.trim());
    } catch (err) {
      const s = err.response?.status;
      setError(
        s === 400
          ? "Please enter a valid email address."
          : s === 429
            ? "Too many requests. Please wait a moment."
            : "Could not send your request. Please try again.",
      );
    } finally {
      setSending(false);
    }
  };

  const hasQuestion = turns.some((t) => t.role === "user");

  return (
    <div className="chat-wrap">
      <div className="chat-card">
        <header className="chat-head">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            Support chat
          </div>
          <a href="#/" className="preview">
            Staff sign in
          </a>
        </header>

        <div className="chat-log" role="log" aria-live="polite" aria-label="Conversation">
          {turns.map((t, i) => (
            <div key={i} className={`bubble ${t.role}`}>
              {t.content}
            </div>
          ))}
          {busy && <div className="bubble assistant typing">Typing...</div>}

          {handoff && !sent && (
            <form className="handoff card" onSubmit={sendToTeam}>
              <strong>Talk to our team</strong>
              <p className="preview">
                Leave your email and we'll reply to you. Your chat is attached so you don't need to
                repeat yourself.
              </p>
              <input
                type="email"
                required
                aria-label="Your email"
                placeholder="you@example.com"
                value={email}
                maxLength={254}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit" className="btn-primary" disabled={sending || !email.trim()}>
                {sending ? "Sending..." : "Send to support team"}
              </button>
            </form>
          )}
          {sent && (
            <div className="bubble assistant" role="status">
              Thanks! Our team will reply to {sent} by email.
            </div>
          )}
          <div ref={endRef} />
        </div>

        {slow && (
          <div className="notice" role="status">
            Waking up the server (free hosting). This can take up to a minute.
          </div>
        )}
        {error && (
          <div className="banner" role="alert">
            {error}
          </div>
        )}

        {!sent && (
          <form className="chat-input" onSubmit={ask}>
            <input
              aria-label="Your message"
              placeholder="Type your question..."
              value={text}
              maxLength={1000}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="btn-primary" disabled={busy || !text.trim()}>
              Send
            </button>
          </form>
        )}
        {!sent && !handoff && hasQuestion && (
          <button className="link-btn" onClick={() => setHandoff(true)}>
            Talk to a human instead
          </button>
        )}
      </div>
    </div>
  );
}
