import React from "react";
import ReactDOM from "react-dom/client";
import "./App.css";
import Root from "./Root.jsx";
import ToastProvider from "./components/Toasts.jsx";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <ToastProvider>
      <Root />
    </ToastProvider>
  </React.StrictMode>,
);
