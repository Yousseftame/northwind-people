/// <reference types="vitest/config" />
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  // Same-origin in development: the browser calls localhost:5173/api/..., Vite forwards it to Express.
  // The session cookie therefore belongs to localhost:5173, exactly like production (D-23).
  server: { port: 5173, strictPort: true, proxy: { "/api": "http://127.0.0.1:4000" } },
  preview: { port: 4173, strictPort: true, proxy: { "/api": "http://127.0.0.1:4000" } },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
