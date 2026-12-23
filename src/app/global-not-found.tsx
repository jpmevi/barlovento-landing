import type { Metadata } from "next";
import "./globals.css";
import { KiteStill } from "@/components/KiteStill";
import { DEFAULT_DESIGN } from "@/lib/design";
import { display, text } from "@/lib/site";

export { viewport } from "@/lib/site";
export const metadata: Metadata = {
  title: "Se fue con el viento | Barlovento",
  description: "Esta página no existe.",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <html lang="es-GT" className={`${display.variable} ${text.variable}`}>
      <body className="lost">
        <main>
          <KiteStill design={DEFAULT_DESIGN} pose={{ pitch: 0.5, yaw: 0.5, roll: 2.4 }} tail={false} />
          <h1>Se reventó el hilo</h1>
          <p>Esta página se fue con el viento. No existe o cambió de dirección.</p>
          <p lang="en">The string snapped. This page is gone or has moved.</p>
          <p className="lost-links">
            {/* Plain link: this document lives outside the app router tree. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="button" href="/">Volver al inicio</a>
            <a href="/en" lang="en">Go to the home page</a>
          </p>
        </main>
      </body>
    </html>
  );
}
