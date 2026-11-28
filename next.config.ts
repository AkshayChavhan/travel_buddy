import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray package-lock.json one folder up made Next guess the wrong root;
  // pin the root to this folder.
  outputFileTracingRoot: import.meta.dirname,
  cacheComponents: true,
  partialPrefetching: true,
  // PGlite loads its WebAssembly and data files from disk with paths built
  // from import.meta.url; bundled into a page's server code those become
  // URL objects the fs API rejects. Loaded as a plain Node package it works
  // (API routes happened to be fine, the login page was not).
  serverExternalPackages: ["@electric-sql/pglite"],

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
