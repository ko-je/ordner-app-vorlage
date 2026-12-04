import { resolve } from "node:path";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";

const alias = { "@core": resolve(__dirname, "src/core") };

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
  },
  renderer: {
    root: "src/renderer",
    plugins: [react()],
    resolve: {
      alias: { ...alias, "@plugins": resolve(__dirname, "src/plugins"), "@renderer": resolve(__dirname, "src/renderer") },
    },
    build: { rollupOptions: { input: resolve(__dirname, "src/renderer/index.html") } },
  },
});
