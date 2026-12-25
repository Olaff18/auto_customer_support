import React, { useEffect, useState } from "react";
import App from "./App.jsx";
import ChatPage from "./components/ChatPage.jsx";
import { setToken } from "./api/client";
import { isDemoHash } from "./demo/demo";

// Entry points in one bundle: #/chat is the public customer chat, #/demo a sandboxed admin with
// fake data, everything else the real admin.
export default function Root() {
  const [hash, setHash] = useState(window.location.hash);
  const [startedInDemo] = useState(() => isDemoHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      const now = window.location.hash;
      // Entering or leaving the demo swaps the HTTP layer, which is simplest to do with a reload.
      if (isDemoHash(now) !== startedInDemo) {
        if (startedInDemo) setToken(null);
        window.location.reload();
        return;
      }
      setHash(now);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, [startedInDemo]);

  if (hash === "#/chat") return <ChatPage />;
  if (startedInDemo) {
    return (
      <div className="demo-wrap">
        <div className="demo-banner" role="status">
          Demo mode: sample data, nothing is saved. <a href="#/">Exit demo</a>
        </div>
        <App />
      </div>
    );
  }
  return <App />;
}
