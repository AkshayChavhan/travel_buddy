import type { MetadataRoute } from "next";

// Served at /manifest.webmanifest and linked automatically by Next.js.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Travel Buddy",
    short_name: "Travel Buddy",
    description: "Offline-first travel companion that tells you what is famous nearby while you drive or walk.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0f766e",
    theme_color: "#0f766e",
    lang: "en",
    categories: ["travel", "navigation", "education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Start guide", url: "/guide", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Nearby", url: "/nearby", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Map", url: "/map", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
