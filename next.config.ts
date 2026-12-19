import path from "node:path";
import type { NextConfig } from "next";

/** This project directory, so a lockfile in a parent folder (e.g. the home directory) is never mistaken for the workspace root. */
const projectRoot = path.resolve(__dirname);

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: projectRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
