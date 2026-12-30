import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  // ─── Core ───────────────────────────────────────────────────────────────
  reactStrictMode: true,
  cacheComponents: true,
  partialPrefetching: true,

  // ─── Turbopack (Next.js 16 default) ────────────────────────────────────
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // ─── Images ─────────────────────────────────────────────────────────────
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },

  // ─── Server Actions ─────────────────────────────────────────────────────
  serverExternalPackages: ["bcryptjs"],

  // ─── Experimental ───────────────────────────────────────────────────────
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
};

// In production, disable source maps to avoid leaking code
if (!isDev) {
  nextConfig.output = "standalone";
}

export default nextConfig;
