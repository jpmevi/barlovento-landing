/**
 * One description of the kite, shared by the server-rendered SVG still and the
 * WebGL flight. Local units: spar tip = 1, x right, y down, z toward the viewer.
 */
import type { Pattern } from "@/lib/design";

export type P2 = readonly [number, number];
export type P3 = readonly [number, number, number];

/** A cut of paper inside one sector: s runs along the ribs, t from rib to rib. */
export interface Cut {
  readonly slot: 0 | 1 | 2 | 3;
  readonly st: readonly P2[];
}

export function tip(k: number, sides: number): P2 {
  const a = -Math.PI / 2 + (k * Math.PI * 2) / sides;
  return [Math.cos(a), Math.sin(a)];
}

export function sectorPoint(k: number, sides: number, s: number, t: number): P2 {
  const a = tip(k, sides);
  const b = tip(k + 1, sides);
  return [s * (a[0] * (1 - t) + b[0] * t), s * (a[1] * (1 - t) + b[1] * t)];
}

const ring = (slot: Cut["slot"], a: number, b: number): Cut => ({
  slot,
  st: a === 0 ? [[0, 0], [b, 0], [b, 1]] : [[a, 0], [b, 0], [b, 1], [a, 1]],
});
const cut = (slot: Cut["slot"], ...st: P2[]): Cut => ({ slot, st });

/** Paper teeth just inside the border string. */
function teeth(slot: Cut["slot"], from: number, to: number, count: number): Cut[] {
  return Array.from({ length: count }, (_, i) =>
    cut(slot, [to, i / count], [from, (i + 0.5) / count], [to, (i + 1) / count]),
  );
}

/** Cuts are glued in order, later ones on top. `k` lets neighbouring sectors differ. */
export function patternCuts(pattern: Pattern, k: number, sides: number): Cut[] {
  const odd = k % 2 === 1;
  const n = sides === 12 ? 3 : sides === 8 ? 4 : 5;
  switch (pattern) {
    case "rumbo":
      return [
        ring(2, 0, 1),
        cut(3, [0.9, 0.5], [0.5, 0.5], [0.72, 0.18], [0.9, 0.3]),
        cut(0, [0.9, 0.5], [0.5, 0.5], [0.72, 0.82], [0.9, 0.7]),
        cut(1, [0, 0], [0.9, 0], [0.34, 0.5]),
        cut(0, [0, 0], [0.9, 1], [0.34, 0.5]),
        cut(3, [0, 0], [0.24, 0], [0.13, 0.5], [0.24, 1]),
        ring(3, 0.9, 1),
        ...teeth(0, 0.9, 0.965, n),
      ];
    case "molinete":
      return [
        ring(2, 0, 1),
        cut(1, [0.12, 0], [0.88, 0], [0.88, 0.56]),
        cut(0, [0.5, 0.62], [0.88, 0.62], [0.88, 1], [0.66, 1]),
        cut(3, [0.3, 0.55], [0.46, 0.98], [0.3, 1], [0.12, 1]),
        ring(0, 0, 0.17),
        ring(3, 0.88, 1),
        ...teeth(2, 0.88, 0.95, n),
      ];
    case "lucero":
      return [
        ring(2, 0, 1),
        cut(1, [0.2, 0], [0.52, 0.42], [0.88, 0]),
        cut(1, [0.2, 1], [0.52, 0.58], [0.88, 1]),
        cut(3, [0.56, 0.5], [0.88, 0.24], [0.88, 0.76]),
        cut(0, [0.72, 0.5], [0.88, 0.37], [0.88, 0.63]),
        cut(0, [0, 0], [0.32, 0], [0.2, 0.5], [0.32, 1]),
        cut(3, [0, 0], [0.15, 0], [0.15, 1]),
        ring(3, 0.88, 1),
        ring(0, 0.925, 0.955),
      ];
    case "grada": {
      const order: Cut["slot"][] = odd ? [1, 2, 0, 1, 2] : [2, 1, 2, 0, 1];
      const at = [0.16, 0.34, 0.5, 0.66, 0.8, 0.92];
      return [
        ring(3, 0, 0.16),
        ...order.map((slot, i) => ring(slot, at[i] ?? 0, at[i + 1] ?? 1)),
        ring(3, 0.92, 1),
      ];
    }
    case "filo":
      return [
        ring(2, 0, 1),
        ...teeth(1, 0.12, 0.42, 1),
        ...teeth(3, 0.42, 0.66, 2),
        ...teeth(1, 0.66, 0.9, 3),
        ring(0, 0, 0.14),
        ring(0, 0.41, 0.44),
        ring(0, 0.655, 0.68),
        ring(3, 0.9, 1),
      ];
  }
}

/* ---- pose ---------------------------------------------------------------- */

export interface Pose {
  /** Lean back, turn, and roll, in radians. */
  readonly pitch: number;
  readonly yaw: number;
  readonly roll: number;
}

export const REST: Pose = { pitch: 0.34, yaw: -0.3, roll: 0.17 };
/** Upright screens tie the string on the other side, so the kite leans the other way. */
export const REST_NARROW: Pose = { pitch: 0.34, yaw: 0.24, roll: -0.46 };
export const NARROW = "(max-width: 760px), (max-aspect-ratio: 9/10)";
export const CAMERA = 5.2;

/** Row-major 3x3: Rx(pitch) · Ry(yaw) · Rz(roll). */
export function rotation({ pitch, yaw, roll }: Pose): number[] {
  const [cx, sx] = [Math.cos(pitch), Math.sin(pitch)];
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const [cz, sz] = [Math.cos(roll), Math.sin(roll)];
  return [
    cy * cz, -cy * sz, sy,
    sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy,
    -cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy,
  ];
}

export function project(m: readonly number[], x: number, y: number, z = 0): P2 {
  const X = (m[0] ?? 0) * x + (m[1] ?? 0) * y + (m[2] ?? 0) * z;
  const Y = (m[3] ?? 0) * x + (m[4] ?? 0) * y + (m[5] ?? 0) * z;
  const Z = (m[6] ?? 0) * x + (m[7] ?? 0) * y + (m[8] ?? 0) * z;
  const f = CAMERA / (CAMERA - Z);
  return [X * f, Y * f];
}

/* ---- tail ---------------------------------------------------------------- */

export const TAIL_NODES = 27;
export const TAIL_LENGTH = 2.5;
export const BOW_EVERY = 4;

/** Resting tail as offsets from the bottom tip. The simulation starts here. */
export function restTail(length = TAIL_LENGTH): P2[] {
  const seg = length / (TAIL_NODES - 1);
  const out: P2[] = [[0, 0]];
  let x = 0;
  let y = 0;
  for (let i = 1; i < TAIL_NODES; i++) {
    const u = i / (TAIL_NODES - 1);
    const a = 0.32 - 0.95 * Math.sin(u * 5.1 + 0.4) * (0.35 + 0.65 * u);
    x += Math.sin(a) * seg;
    y += Math.cos(a) * seg;
    out.push([x, y]);
  }
  return out;
}

export function fringeCount(sides: number): number {
  return sides === 12 ? 9 : sides === 8 ? 13 : 17;
}

/** Stable pseudo-random in 0..1 so server and browser cut the same fringe. */
export function hash(i: number): number {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
}
