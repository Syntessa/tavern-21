import react from "@vitejs/plugin-react";
import { type Plugin, loadEnv } from "vite";
import { defineConfig } from "vitest/config";

/** Writes robots.txt and sitemap.xml with the public site URL (VITE_SITE_URL). */
function seoFiles(siteUrl: string): Plugin {
  return {
    name: "tavern21-seo-files",
    apply: "build",
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
      });
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source:
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          `  <url><loc>${siteUrl}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>\n` +
          `</urlset>\n`,
      });
    },
  };
}

// Static build: deploy dist/ to any static host.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const siteUrl = (env.VITE_SITE_URL ?? "").replace(/\/$/, "");
  if (mode === "production" && !/^https:\/\//.test(siteUrl)) {
    throw new Error("Set VITE_SITE_URL (https://…) in .env.production: it is used for SEO and share images");
  }
  return {
    plugins: [react(), seoFiles(siteUrl)],
    base: "/",
    server: { port: 5174, host: "127.0.0.1" },
    test: { environment: "node" },
  };
});
