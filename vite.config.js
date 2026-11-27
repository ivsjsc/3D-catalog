import { defineConfig } from "vite";

export default defineConfig({
  base: "/",
  publicDir: true,
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three"],
        },
      },
    },
  },
});
