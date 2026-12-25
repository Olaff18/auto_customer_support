import React, { useEffect, useState } from "react";
import App from "./App.jsx";
import ChatPage from "./components/ChatPage.jsx";

// Two entry points in one bundle: #/chat is the public customer chat, everything else the admin.
export default function Root() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return hash === "#/chat" ? <ChatPage /> : <App />;
}
