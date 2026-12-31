import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Without these, pages opened by IP load in dev but their buttons do nothing.
  allowedDevOrigins: ["127.0.0.1", "192.168.1.5"],
  // The browser only ever calls this site. /api goes on to the backend, so session cookies stay same-origin.
  async rewrites() {
    const api = process.env.NEXT_PUBLIC_API_URL;
    return api ? [{ source: "/api/:path*", destination: `${api}/api/:path*` }] : [];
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
