import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray package-lock.json one folder up made Next guess the wrong root;
  // pin the root to this folder.
  outputFileTracingRoot: import.meta.dirname,
  cacheComponents: true,
  partialPrefetching: true,
  // Offline-first app: a failed navigation/RSC fetch waits for the network
  // instead of erroring (and, as seen in e2e, bouncing the user to Home).
  experimental: { useOffline: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
