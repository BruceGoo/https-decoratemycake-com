import type { MetadataRoute } from "next";
import { siteOrigin } from "../lib/site-config";

export const dynamic = "force-static";

// /api/ is the Worker's routes, never a page: Googlebot requested the sign-in
// route /api/auth/google/start and Search Console reported that address as
// "Server error (5xx)" (crawled 2026-12-13).
export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${origin}/sitemap.xml`, host: origin };
}
