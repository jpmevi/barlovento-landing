"use client";
import { useEffect, useState } from "react";
import type { Copy } from "@/copy/es";
import { FRAME } from "@/lib/design";
import { useStore } from "@/lib/store";
import { KiteStill } from "./KiteStill";

const FLAT = { pitch: 0, yaw: 0, roll: 0 };

/** Keeps the reservation within thumb's reach between the hero and the form. */
export function Dock({ copy, sizes }: { copy: Copy["dock"]; sizes: Copy["design"]["sizes"] }) {
  const design = useStore((s) => s.design);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const busy = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) busy.add(e.target);
          else busy.delete(e.target);
        }
        setShow(busy.size === 0);
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    document.querySelectorAll('[data-dock="hide"]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <aside className="dock" data-show={show} inert={!show} aria-label={copy.label}>
      <KiteStill design={design} pose={FLAT} tail={false} layers={{ fringe: false, spars: false }} />
      <p>
        {sizes[design.size].name}
        <b>Q{FRAME[design.size].price}</b>
      </p>
      <a className="button" href="#reserva">{copy.cta}</a>
    </aside>
  );
}
