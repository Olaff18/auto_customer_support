import React, { useCallback, useState } from "react";
import { ToastContext } from "../lib/toast-context";

let nextId = 1;

export default function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const notify = useCallback((text, kind = "success") => {
    const id = nextId++;
    setItems((list) => [...list, { id, text, kind }]);
    setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 4000);
  }, []);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={`toast ${i.kind}`}>
            {i.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
