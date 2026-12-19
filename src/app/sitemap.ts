import type { MetadataRoute } from "next";
import { ROUTES, SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [ROUTES.home, ROUTES.analyze].map((path) => ({
    url: `${SITE.url}${path}`,
  }));
}
