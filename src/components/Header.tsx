"use client";
import type { Copy } from "@/copy/es";
import { DEFAULT_DESIGN, DESIGN_PARAM, encodeDesign, sameDesign } from "@/lib/design";
import { setGrounded, useStore } from "@/lib/store";
import { Mark } from "./Mark";

export function Header({ copy }: { copy: Pick<Copy, "nav" | "other" | "lang"> }) {
  const design = useStore((s) => s.design);
  const grounded = useStore((s) => s.grounded);
  const { nav, other } = copy;
  const query = sameDesign(design, DEFAULT_DESIGN) ? "" : `?${DESIGN_PARAM}=${encodeDesign(design)}`;
  return (
    <header className="header">
      <a className="brand" href="#inicio">
        <Mark />
        Barlovento
      </a>
      <nav aria-label={nav.label}>
        <ul>
          {nav.items.map(([href, label]) => (
            <li key={href}>
              <a href={href}>{label}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="header-tools">
        <button
          type="button"
          className="fly-toggle"
          onClick={() => setGrounded(!grounded)}
          title={grounded ? nav.playHint : nav.pauseHint}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d={grounded ? "M5 3l12 7-12 7z" : "M4 3h4v14H4zM12 3h4v14h-4z"} />
          </svg>
          <span>{grounded ? nav.play : nav.pause}</span>
        </button>
        {/* Full load on purpose: each language is its own document. */}
        <a href={`${other.href}${query}`} hrefLang={copy.lang === "es" ? "en" : "es"} lang={copy.lang === "es" ? "en" : "es"} aria-label={`${other.short}, ${other.label}`}>
          {other.short}
        </a>
      </div>
    </header>
  );
}
