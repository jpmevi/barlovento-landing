"use client";
import { useEffect, useRef } from "react";
import type { Engine } from "@/kite/engine";
import { getState, loadFromUrl, onTug, setGrounded, subscribe } from "@/lib/store";

const calm = "(prefers-reduced-motion: reduce)";

/**
 * Loads the interactive kite after the page is readable and swaps it in for the
 * SVG still only once its first frame is on screen.
 */
export function Flight() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const query = matchMedia(calm);
    let engine: Engine | null = null;
    let gone = false;
    const drop: (() => void)[] = [];

    loadFromUrl();
    if (query.matches) setGrounded(true);

    const start = async () => {
      try {
        const { Engine } = await import("@/kite/engine");
        if (gone || !canvas.current || !handle.current) return;
        const e = new Engine({
          canvas: canvas.current,
          handle: handle.current,
          design: getState().design,
          still: getState().grounded,
          onReady: () => (root.dataset["kite"] = "live"),
          onLost: () => (root.dataset["kite"] = "still"),
        });
        engine = e;
        e.setWind(getState().wind);
        let was = getState();
        drop.push(
          subscribe(() => {
            const now = getState();
            if (now.design !== was.design) e.setDesign(now.design);
            if (now.wind !== was.wind) e.setWind(now.wind);
            if (now.grounded !== was.grounded) e.setStill(now.grounded);
            was = now;
          }),
          onTug(() => e.tug()),
        );
        const onCalm = () => setGrounded(query.matches);
        query.addEventListener("change", onCalm);
        drop.push(() => query.removeEventListener("change", onCalm));
      } catch {
        // No WebGL2: the SVG kite stays, and it still follows the designer.
        root.dataset["kite"] = "still";
      }
    };

    // Two frames: let the text and the still reach the screen first.
    const id = requestAnimationFrame(() => requestAnimationFrame(() => void start()));
    return () => {
      gone = true;
      cancelAnimationFrame(id);
      drop.forEach((d) => d());
      engine?.dispose();
      delete root.dataset["kite"];
    };
  }, []);

  return (
    <div className="flight" aria-hidden="true">
      <canvas ref={canvas} />
      <div ref={handle} className="grab" />
    </div>
  );
}
