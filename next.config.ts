import type { NextConfig } from "next";

const api = process.env.NEXT_PUBLIC_API_URL;

const nextConfig: NextConfig = {
  // Without these, pages opened by IP load in dev but their buttons do nothing.
  allowedDevOrigins: ["127.0.0.1", "192.168.1.5"],
  // Local dev only: /api goes straight to the backend. The Cloudflare build uses app/api/[...path]/route.ts instead.
  async rewrites() {
    return process.env.NODE_ENV === "development" && api
      ? { beforeFiles: [{ source: "/api/:path*", destination: `${api}/api/:path*` }], afterFiles: [], fallback: [] }
      : { beforeFiles: [], afterFiles: [], fallback: [] };
  },
  experimental: {
    agentFeedback: true,
  },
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
