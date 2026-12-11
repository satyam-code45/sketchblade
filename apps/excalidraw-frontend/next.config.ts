import type { NextConfig } from "next";
import path from "path";
import { configDotenv } from "dotenv";

// Load the root monorepo .env so API routes can access DATABASE_URL, JWT_SECRET, etc.
// In production (Vercel) these vars are set via the dashboard and override: false keeps them.
configDotenv({ path: path.resolve(process.cwd(), "../../.env"), override: false });

// HTTP backend is now built-in as Next.js API routes — clear the old external URL
// so config.ts defaults to "/api"
delete process.env.NEXT_PUBLIC_HTTP_BACKEND;

// Sent on every page: no other site may frame these pages (clickjacking), the
// browser must trust declared content types, and links to other sites carry
// only the origin.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
