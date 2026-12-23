import type { ReactNode } from "react";
import "@/app/globals.css";
import { en } from "@/copy/en";
import { display, metadataFor, text } from "@/lib/site";

export { viewport } from "@/lib/site";
export const metadata = metadataFor(en);

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
