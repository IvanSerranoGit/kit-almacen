import type { NextConfig } from "next";

// Exportación estática para Vercel. Cache Components y Partial Prefetching
// todavía no son compatibles con `output: 'export'`, por eso no se activan.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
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
