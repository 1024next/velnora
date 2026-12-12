import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const apiTarget = process.env.VITE_API_TARGET || "http://127.0.0.1:18080";

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 17374,
    strictPort: true,
    proxy: {
      "/api": { target: apiTarget, changeOrigin: true },
      "/uploads": { target: apiTarget, changeOrigin: true },
    },
    fs: {
      allow: [".."],
    },
  },
});
