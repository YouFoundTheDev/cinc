import type { NextConfig } from "next";

// Aplicație live (SSE, date mutabile în timp real): nu folosim Cache Components.
const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["better-sqlite3"],
  // Pe Vercel: baza pre-populată la build trebuie inclusă în funcții (vezi scripts/vercel-seed.ts)
  outputFileTracingIncludes: { "/**/*": ["./data/seed.db"] },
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
