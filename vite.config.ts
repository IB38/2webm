import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths, so the build works under any repository name on GitHub Pages
  base: "./",
  worker: { format: "es" },
  // Pre-bundling breaks the URL of the worker that this package starts
  optimizeDeps: { exclude: ["@ffmpeg/ffmpeg"] },
});
