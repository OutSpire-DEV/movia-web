import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { moviaPwa } from "./scripts/pwa-plugin";

const port = Number.parseInt(process.env.PORT || "5173", 10);

export default defineConfig({
  base: "/",
  plugins: [react(), tailwindcss(), moviaPwa()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: true,
    open: true,
    port,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port,
  },
});
