import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = { es: SITE, en: `${SITE}/en` };
  return [
    { url: SITE, alternates: { languages } },
    { url: `${SITE}/en`, alternates: { languages } },
  ];
}
