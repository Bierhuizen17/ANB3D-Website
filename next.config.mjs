// Statische export: de map "out" kan op GitHub Pages, Netlify, Vercel of eigen hosting.
// Alleen bij een project-URL (https://gebruiker.github.io/repo) heb je een basePath nodig:
//   NEXT_PUBLIC_BASE_PATH=/repo npm run build
// Bij een eigen domein (of gebruiker.github.io) laat je dit leeg.
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** @type {import("next").NextConfig} */
const nextConfig = {
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: base || undefined,
  assetPrefix: base || undefined,
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
