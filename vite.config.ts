import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const backendTarget = process.env.VITE_API_PROXY_TARGET ?? "http://127.0.0.1:8009";

// TEMPORARY: exercise candidate build failure without changing the live frontend.
if (process.argv.includes("build")) {
  throw new Error("ESS_AT_FRONTEND_ROLLBACK_TEST: intentional build failure");
}

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },

  server: {
    proxy: {
      "/uploads": {
        target: backendTarget,
        changeOrigin: true,
      },
      "/api": {
        target: backendTarget,
        changeOrigin: true,
      },
    },
  },
});
