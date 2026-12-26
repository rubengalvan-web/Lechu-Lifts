import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Served from https://<username>.github.io/Lechu-Lifts/ via GitHub Pages,
// so all asset/manifest paths need to be scoped under this base path.
// NOTE: this must match your GitHub repo name exactly. The repo is still
// named "Lechu-Lifts" — if you rename the GitHub repo to "Maceta" (or
// anything else), update this to match, e.g. "/Maceta/".
const BASE = "/Lechu-Lifts/";

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Maceta",
        short_name: "Maceta",
        description: "Strength program tracker. Log a set in one tap.",
        theme_color: "#F7F4EC",
        background_color: "#F7F4EC",
        display: "standalone",
        orientation: "portrait",
        start_url: BASE,
        scope: BASE,
        icons: [
          {
            src: "icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "icons/icon-512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,woff2}"],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
