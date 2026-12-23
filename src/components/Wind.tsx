"use client";
import { useState } from "react";
import type { Copy } from "@/copy/es";
import { setWind, tug } from "@/lib/store";
import { Slot } from "./Slot";

const MIN = 4;
const MAX = 60;
/** km/h to the simulation's scale, where 1 is a steady kite day. */
const CURVE = [[4, 0.62], [18, 1], [35, 1.55], [60, 2.3]] as const;

function force(kmh: number): number {
  for (let i = 1; i < CURVE.length; i++) {
    const [x0, y0] = CURVE[i - 1] ?? [0, 0];
    const [x1, y1] = CURVE[i] ?? [1, 1];
    if (kmh <= x1) return y0 + ((y1 - y0) * (kmh - x0)) / (x1 - x0);
  }
  return 2.3;
}
const levelOf = (kmh: number) => (kmh < 12 ? 0 : kmh < 28 ? 1 : kmh < 43 ? 2 : 3);

export function Wind({ copy }: { copy: Copy["wind"] }) {
  const [kmh, setKmh] = useState(18);
  const level = levelOf(kmh);
  const now = copy.levels[level];
  return (
    <section id="viento" className="sheet wind" data-dock="hide">
      <div className="wrap wind-grid">
        <h2>{copy.title}</h2>
        <Slot name="wind" />
        <div className="gauge">
          <p className="level" data-level={level} aria-hidden="true">
            {copy.levels.map((l, i) => (
              <span key={l.name} data-on={i === level}>{l.name}</span>
            ))}
          </p>
          <p className="level-text">{now?.text}</p>
          <div className="needs-js">
            <div className="range">
              <div className="range-head">
                <label htmlFor="wind">{copy.label}</label>
                <output htmlFor="wind">
                  {kmh} {copy.unit}
                </output>
              </div>
              <input
                id="wind"
                type="range"
                min={MIN}
                max={MAX}
                step={1}
                value={kmh}
                aria-valuetext={`${kmh} ${copy.unit}, ${now?.name ?? ""}`}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setKmh(v);
                  setWind(force(v));
                }}
              />
            </div>
            <div className="wind-tools">
              <button type="button" className="button ghost" onClick={tug}>{copy.tug}</button>
              <p>{copy.drag}</p>
            </div>
          </div>
        </div>
        <noscript>
          <dl className="noscript">
            {copy.levels.map((l) => (
              <div key={l.name}><dt>{l.name}</dt><dd>{l.text}</dd></div>
            ))}
          </dl>
        </noscript>
      </div>
    </section>
  );
}
