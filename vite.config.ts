import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [svelte()],
  // Relative paths, so the build works under any repository name on GitHub Pages
  base: "./",
  worker: { format: "es" },
  // Pre-bundling breaks the URL of the worker that this package starts
  optimizeDeps: { exclude: ["@ffmpeg/ffmpeg"] },
});
