"use client";
import { useState } from "react";
import type { Copy } from "@/copy/es";
import { FRAME, PAPERS, PATTERNS, SIZES, shuffleColors, type Colors } from "@/lib/design";
import { change, redo, undo, useStore } from "@/lib/store";
import { tip } from "@/kite/geometry";
import { KiteStill } from "./KiteStill";
import { ShareButton } from "./ShareButton";
import { Slot } from "./Slot";

const FLAT = { pitch: 0, yaw: 0, roll: 0 };
const PANELS = ["size", "pattern", "colors"] as const;
type Panel = (typeof PANELS)[number];

export function Designer({ copy }: { copy: Copy["design"] }) {
  const design = useStore((s) => s.design);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const received = useStore((s) => s.received);
  const [slot, setSlot] = useState(1);
  const [panel, setPanel] = useState<Panel>("colors");
  const [said, setSaid] = useState("");

  const paper = PAPERS[design.colors[slot] ?? 0] ?? PAPERS[0];
  const slotName = copy.slots[slot] ?? "";
  const describe = `${copy.kite}: ${copy.sizes[design.size].name}, ${copy.patterns[design.pattern]}, ${design.colors
    .map((c, i) => `${copy.slots[i]} ${copy.papers[(PAPERS[c] ?? PAPERS[0]).id]}`)
    .join(", ")}.`;

  const paint = (c: number) => {
    const colors = design.colors.map((v, i) => (i === slot ? c : v)) as unknown as Colors;
    change({ colors });
  };

  return (
    <section
      id="diseno"
      className="sheet design"
      data-dock="hide"
      onKeyDown={(e) => {
        if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
        e.preventDefault();
        if (e.shiftKey ? redo() : undo()) setSaid(e.shiftKey ? copy.redone : copy.undone);
      }}
    >
      <div className="wrap design-grid">
        <div className="design-head">
          <h2>{copy.title}</h2>
          <p>{received ? copy.loaded : copy.lead}</p>
        </div>
        <Slot name="design" label={describe} pose={{ pitch: 0.12, yaw: -0.1, roll: 0.05 }} tail={false} />

        <div className="controls needs-js">
          <div className="panel-tabs" role="group" aria-label={copy.title}>
            {PANELS.map((p) => (
              <button key={p} type="button" aria-pressed={panel === p} onClick={() => setPanel(p)}>
                {copy[p]}
              </button>
            ))}
          </div>

          <fieldset data-open={panel === "size"} className="sizes">
            <legend>{copy.size}</legend>
            {SIZES.map((s) => {
              const f = FRAME[s];
              return (
                <label key={s}>
                  <input type="radio" name="size" value={s} checked={design.size === s} onChange={() => change({ size: s })} />
                  <span className="size-card">
                    <Frame sides={f.sides} scale={f.cm / 120} />
                    <b>{copy.sizes[s].name}</b>
                    <span>
                      {f.cm} cm, Q{f.price}
                    </span>
                    <small>{copy.sizes[s].note}</small>
                  </span>
                </label>
              );
            })}
          </fieldset>

          <fieldset data-open={panel === "pattern"} className="patterns">
            <legend>{copy.pattern}</legend>
            {PATTERNS.map((p) => (
              <label key={p}>
                <input type="radio" name="pattern" value={p} checked={design.pattern === p} onChange={() => change({ pattern: p })} />
                <span className="pattern-card">
                  <KiteStill design={{ ...design, pattern: p }} pose={FLAT} tail={false} layers={{ fringe: false, spars: false }} />
                  <span>{copy.patterns[p]}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div data-open={panel === "colors"} className="colors">
            <fieldset className="parts-row">
              <legend>{copy.part}</legend>
              {copy.slots.map((name, i) => (
                <label key={name}>
                  <input type="radio" name="slot" checked={slot === i} onChange={() => setSlot(i)} />
                  <span>
                    <Swatch index={design.colors[i] ?? 0} />
                    {name}
                  </span>
                </label>
              ))}
            </fieldset>
            <fieldset className="papers">
              <legend>
                {copy.paperFor} {slotName.toLowerCase()}: <b>{copy.papers[paper.id]}</b>
              </legend>
              {PAPERS.map((p, i) => (
                <label key={p.id} title={copy.papers[p.id]}>
                  <input
                    type="radio"
                    name="paper"
                    checked={design.colors[slot] === i}
                    onChange={() => paint(i)}
                    aria-label={copy.papers[p.id]}
                  />
                  <Swatch index={i} />
                </label>
              ))}
            </fieldset>
          </div>

          <div className="design-tools">
            <button type="button" className="text-button" aria-disabled={!canUndo} onClick={() => undo() && setSaid(copy.undone)}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4L3 8l4 4M3.500 8H12a5 5 0 010 10H8" /></svg>
              {copy.undo}
            </button>
            <button type="button" className="text-button" aria-disabled={!canRedo} onClick={() => redo() && setSaid(copy.redone)}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 4l4 4-4 4M16.500 8H8a5 5 0 000 10h4" /></svg>
              {copy.redo}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                change({ colors: shuffleColors() });
                setSaid(copy.shuffled);
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h3l8 10h3M3 15h3l2.500-3M11.500 8L14 5h3M15 3l2 2-2 2M15 13l2 2-2 2" /></svg>
              {copy.shuffle}
            </button>
            <ShareButton label={copy.share} done={copy.shared} fail={copy.shareFail} />
          </div>
          <a className="button" href="#reserva">
            {copy.book}, Q{FRAME[design.size].price}
          </a>
          <span className="sr" role="status">{said}</span>
        </div>
        <noscript>
          <p className="noscript">{copy.noscript}</p>
        </noscript>
      </div>
    </section>
  );
}

function Swatch({ index }: { index: number }) {
  return <i className={`swatch paper-${index}`} aria-hidden="true" />;
}

function Frame({ sides, scale }: { sides: number; scale: number }) {
  const pts = Array.from({ length: sides }, (_, k) => tip(k, sides));
  const r = 27 * scale;
  const at = (p: readonly [number, number], m = 1) => `${(30 + p[0] * r * m).toFixed(1)} ${(30 + p[1] * r * m).toFixed(1)}`;
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <path d={`M${pts.map((p) => at(p)).join("L")}z`} />
      <path d={pts.slice(0, sides / 2).map((p) => `M${at(p, 1.06)}L${at(p, -1.06)}`).join("")} />
    </svg>
  );
}

