import React from "react";
import ReactDOM from "react-dom/client";
import "./App.css";
import Root from "./Root.jsx";
import { enableDemo, isDemoHash } from "./demo/demo";
import ToastProvider from "./components/Toasts.jsx";

// The demo sandbox must be wired before the app mounts so its first request is already faked.
if (isDemoHash(window.location.hash)) enableDemo();

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <ToastProvider>
      <Root />
    </ToastProvider>
  </React.StrictMode>,
);
