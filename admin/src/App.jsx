import React, { useEffect, useState } from "react";
import "./App.css";
import client, { setToken } from "./api/client";

function Login({ onLogin }) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      const res = await client.post("/auth/login", { username, password });
      setToken(res.data.token);
      onLogin();
    } catch {
      setError("Invalid credentials");
    }
  };

  return (
    <form className="content" onSubmit={submit} style={{ maxWidth: 320, margin: "80px auto" }}>
      <h2>Admin login</h2>
      <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      <button type="submit">Log in</button>
    </form>
  );
}

function App() {
  const [authed, setAuthed] = useState(!!sessionStorage.getItem("token"));
  const [messages, setMessages] = useState([]);
  const [selected, setSelected] = useState(null);
  const [reply, setReply] = useState("");

  const logout = () => { setToken(null); setAuthed(false); setMessages([]); setSelected(null); };

  const loadMessages = () =>
    client.get("/messages", { params: { limit: 100 } })
      .then((res) => setMessages(res.data.data))
      .catch((err) => { if (err.response?.status === 401) logout(); else alert("Failed to load messages."); });

  useEffect(() => { if (authed) loadMessages(); }, [authed]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendReply = async () => {
    try {
      await client.post(`/messages/${selected.id}/reply`, { reply });
      setReply("");
      setSelected(null);
      loadMessages();
    } catch (err) {
      if (err.response?.status === 401) logout(); else alert("Failed to save reply.");
    }
  };

  const generateAIReply = async () => {
    if (!selected) return;
    try {
      const res = await client.post(`/messages/${selected.id}/ai-reply`);
      setReply(res.data.reply);
    } catch (err) {
      if (err.response?.status === 401) logout(); else alert("Failed to generate AI reply.");
    }
  };

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  return (
    <div className="app-container">
      <div className="sidebar">
        <h2>Inbox</h2>
        <button onClick={logout}>Log out</button>

        {messages.map((m) => (
          <div
            key={m.id}
            className={`message-item ${
              selected?.id === m.id ? "active" : ""
            }`}
            onClick={() => setSelected(m)}
          >
            <p><strong>{m.customerEmail}</strong></p>
            <p className="preview">{m.text.slice(0, 40)}...</p>
            <span className={`status ${m.status}`}>
              {m.status}
            </span>
          </div>
        ))}
      </div>

      <div className="content">
        {selected ? (
          <>
            <h2>Message from {selected.customerEmail}</h2>
            <p className="full-message">{selected.text}</p>

            <h3>Your Reply:</h3>
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Write your response..."
            />
            <button
              onClick={generateAIReply}
              style={{ background: "#28a745", marginRight: "10px" }}
            >
              Generate AI Reply
            </button>
            <button onClick={sendReply}>Send Reply</button>
          </>
        ) : (
          <p>Select a message from the left.</p>
        )}
      </div>
    </div>
  );
}

export default App;

// cd admin
// npm start
