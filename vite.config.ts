import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/liang-politician-tracker/",
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "zod"],
          map: ["d3-selection", "d3-zoom"],
        },
      },
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
