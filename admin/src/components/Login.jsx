import React, { useState } from "react";
import client, { setToken } from "../api/client";
import { useSlow } from "../lib/useSlow";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const slow = useSlow(busy);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await client.post("/auth/login", { username, password });
      setToken(res.data.token);
      onLogin();
    } catch (err) {
      const s = err.response?.status;
      setError(
        s === 401
          ? "Invalid credentials"
          : s === 429
            ? "Too many attempts, try again later"
            : "Cannot reach the server",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          Support desk
        </div>
        <h2>Admin login</h2>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username"
        />
        <input
          type={show ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
        />
        <label className="check">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show password
        </label>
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
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Logging in..." : "Log in"}
        </button>
        <p className="preview center">
          No account? <a href="#/demo">Try the demo</a> with sample data, or{" "}
          <a href="#/chat">open the customer chat</a>.
        </p>
      </form>
    </div>
  );
}
