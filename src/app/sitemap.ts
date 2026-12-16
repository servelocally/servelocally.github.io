import fs from "node:fs";
import path from "node:path";
import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const EXCLUDED_SEGMENTS = new Set([
  "api",
  "admin",
  "dashboard",
  "login",
  "signin",
  "signup",
  "auth",
  "private",
  "account",
  "settings",
]);

const PAGE_FILE_REGEX = /^page\.(tsx|ts|jsx|js|mdx)$/;

function discoverPublicRoutes(appDir: string, currentSegments: string[] = []): { route: string; lastModified: Date }[] {
  const entries = fs.readdirSync(appDir, { withFileTypes: true });
  const results: { route: string; lastModified: Date }[] = [];

  for (const entry of entries) {
    if (entry.isFile() && PAGE_FILE_REGEX.test(entry.name)) {
      const stats = fs.statSync(path.join(appDir, entry.name));
      const cleanSegments = currentSegments.filter((seg) => !(seg.startsWith("(") && seg.endsWith(")")));
      const routePath = cleanSegments.length === 0 ? "" : `/${cleanSegments.join("/")}`;
      results.push({
        route: routePath,
        lastModified: stats.mtime,
      });
      continue;
    }

    if (!entry.isDirectory()) continue;

    const name = entry.name;
    // Skip Next.js private folders (_...), parallel routes (@...), intercepting routes, dynamic segments [...], and private/auth/admin/api routes
    if (
      name.startsWith("_") ||
      name.startsWith("@") ||
      name.startsWith("(.") ||
      name.startsWith("[") ||
      EXCLUDED_SEGMENTS.has(name.toLowerCase())
    ) {
      continue;
    }

    results.push(...discoverPublicRoutes(path.join(appDir, name), [...currentSegments, name]));
  }

  return results;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://servelocally.github.io").replace(/\/+$/, "");
  const appDir = path.join(process.cwd(), "src", "app");
  const discovered = discoverPublicRoutes(appDir);

  if (discovered.length === 0) {
    return [
      {
        url: baseUrl,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 1.0,
      },
    ];
  }

  return discovered.map(({ route, lastModified }) => ({
    url: `${baseUrl}${route}`,
    lastModified,
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : 0.8,
  }));
}
