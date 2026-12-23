import type { ReactNode } from "react";
import "@/app/globals.css";
import { es } from "@/copy/es";
import { display, metadataFor, text } from "@/lib/site";

export { viewport } from "@/lib/site";
export const metadata = metadataFor(es);

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-GT" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
