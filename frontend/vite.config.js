import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const api = (env.VITE_API_URL || "").trim();
  const target = /^https?:\/\//i.test(api) ? new URL(api).origin : "http://localhost:3000";
  return {
    plugins: [react()],
    server: { proxy: { "/api": { target, changeOrigin: true } } },
  };
});
