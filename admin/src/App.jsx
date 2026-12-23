import React, { useCallback, useEffect, useState } from "react";
import "./App.css";
import client, { setToken } from "./api/client";
import Login from "./components/Login";
import MessageList from "./components/MessageList";
import ReplyPanel from "./components/ReplyPanel";
import KbPanel from "./components/KbPanel";

const LIMIT = 25;

function App() {
  const [authed, setAuthed] = useState(!!sessionStorage.getItem("token"));
  const [messages, setMessages] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [filters, setFilters] = useState({ q: "", category: "", priority: "" });
  const [view, setView] = useState("inbox");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const logout = useCallback(() => {
    setToken(null);
    setAuthed(false);
    setMessages([]);
    setSelected(null);
  }, []);

  // Explicit sign-out also revokes the token on the server; failures must not block signing out.
  const signOut = useCallback(async () => {
    try {
      await client.post("/auth/logout");
    } catch {
      /* token expires on its own */
    }
    logout();
  }, [logout]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await client.get("/messages", {
        params: {
          page,
          limit: LIMIT,
          ...(status && { status }),
          ...(filters.q && { q: filters.q }),
          ...(filters.category && { category: filters.category }),
          ...(filters.priority && { priority: filters.priority }),
        },
      });
      setMessages(res.data.data);
      setTotal(res.data.total);
    } catch (err) {
      if (err.response?.status === 401) logout();
      else setError("Failed to load messages.");
    } finally {
      setLoading(false);
    }
  }, [page, status, filters, logout]);

  // Fetch-on-change: load() sets its loading flag first by design (no data library in this app).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (authed) load();
  }, [authed, load]);

  const changeStatus = (s) => {
    setStatus(s);
    setPage(1);
    setSelected(null);
  };

  const changeFilters = (next) => {
    setFilters(next);
    setPage(1);
    setSelected(null);
  };

  // A reply changes one message; update it in place and keep it selected.
  const onUpdated = (updated) => {
    setSelected(updated);
    setMessages((list) => list.map((m) => (m.id === updated.id ? updated : m)));
    load();
  };

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  if (view === "kb") {
    return <KbPanel onBack={() => setView("inbox")} onUnauthorized={logout} />;
  }

  return (
    <div className="app-container">
      <MessageList
        messages={messages}
        selectedId={selected?.id}
        onSelect={setSelected}
        status={status}
        onStatus={changeStatus}
        page={page}
        limit={LIMIT}
        total={total}
        onPage={setPage}
        loading={loading}
        error={error}
        onRetry={load}
        onLogout={signOut}
        filters={filters}
        onFilters={changeFilters}
        onOpenKb={() => setView("kb")}
      />
      <ReplyPanel
        key={selected?.id}
        message={selected}
        onUpdated={onUpdated}
        onUnauthorized={logout}
      />
    </div>
  );
}

export default App;
