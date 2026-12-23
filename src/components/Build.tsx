"use client";
import { useEffect, useRef, useState } from "react";
import type { Copy } from "@/copy/es";
import { Slot } from "./Slot";

/** Six steps pinned to the scroll. The buttons only scroll: there is one source of truth. */
export function Build({ copy }: { copy: Copy["build"] }) {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const total = copy.steps.length;

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = section.current;
      if (!el) return;
      const run = Math.max(1, el.offsetHeight - innerHeight);
      const q = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / run)) * total;
      setActive(Math.min(total - 1, Math.floor(q * 0.999)));
    };
    const onScroll = () => (raf ||= requestAnimationFrame(read));
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, [total]);

  const go = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + ((el.offsetHeight - innerHeight) * (i + 0.8)) / total });
  };

  return (
    <section id="armado" className="sheet build" ref={section} data-dock="hide">
      <div className="pin">
        <h2>{copy.title}</h2>
        <Slot name="build" tail={false} />
        <ol className="steps">
          {copy.steps.map((s, i) => (
            <li key={s.name} data-active={i === active} data-past={i < active}>
              <h3>{s.name}</h3>
              <p>{s.text}</p>
              <p className="time">{s.time}</p>
            </li>
          ))}
        </ol>
        <div className="stepper" role="group" aria-label={copy.group}>
          <button type="button" className="round" onClick={() => go(active - 1)} disabled={active === 0} aria-label={copy.prev}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4L6.5 10l6 6" /></svg>
          </button>
          <div className="knots">
            {copy.steps.map((s, i) => (
              <button
                key={s.name}
                type="button"
                aria-label={`${copy.goto} ${i + 1}: ${s.name}`}
                aria-current={i === active ? "step" : undefined}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <button type="button" className="round" onClick={() => go(active + 1)} disabled={active === total - 1} aria-label={copy.next}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" /></svg>
          </button>
          <p className="count" aria-live="polite">{copy.count.replace("{n}", String(active + 1))}</p>
        </div>
      </div>
    </section>
  );
}
