import { createContext, useContext } from "react";

// Default is a no-op so components work (and are testable) without a provider.
export const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);
