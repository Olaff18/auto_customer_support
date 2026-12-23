import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Port 3000 must match ADMIN_ORIGIN in server/.env.
export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true },
});
