import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { Copy } from "@/copy/es";

export const SITE = "https://barlovento-landing.vercel.app";

export const display = localFont({
  src: "../fonts/protest-strike.woff2",
  weight: "400",
  variable: "--display",
  display: "swap",
  adjustFontFallback: "Arial",
});
export const text = localFont({
  src: [
    { path: "../fonts/familjen-400.woff2", weight: "400" },
    { path: "../fonts/familjen-600.woff2", weight: "600" },
  ],
  variable: "--text",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffc72c",
  colorScheme: "light",
};

export function metadataFor(copy: Copy): Metadata {
  const path = copy.lang === "es" ? "/" : "/en";
  const image = { url: `/og-${copy.lang}.png`, width: 1200, height: 630, alt: copy.meta.ogAlt };
  return {
    metadataBase: new URL(SITE),
    title: copy.meta.title,
    description: copy.meta.description,
    authors: [{ name: "Juan Pablo Meza" }],
    alternates: { canonical: path, languages: { es: "/", en: "/en", "x-default": "/" } },
    openGraph: {
      type: "website",
      siteName: "Barlovento",
      title: copy.meta.title,
      description: copy.meta.description,
      url: path,
      locale: copy.locale,
      images: [image],
    },
    twitter: { card: "summary_large_image", images: [image] },
    formatDetection: { telephone: false },
  };
}
