/** Flat paths for the SVG still: same geometry and pose as the WebGL flight. */
import { FRAME, type Design } from "@/lib/design";
import {
  BOW_EVERY,
  REST,
  TAIL_NODES,
  fringeCount,
  hash,
  patternCuts,
  project,
  restTail,
  rotation,
  sectorPoint,
  tip,
  type P2,
  type Pose,
} from "./geometry";

export interface StillOptions {
  readonly pose?: Pose;
  /** 0 flat kite, 1 every layer lifted apart. */
  readonly explode?: number;
  readonly tail?: boolean;
  /** Paper, frame, outline, fringe: which layers exist yet. */
  readonly layers?: { paper?: boolean; spars?: boolean; outline?: boolean; fringe?: boolean };
}

export interface Still {
  /** One path per dyed paper, already merged by colour slot and glue order. */
  readonly paper: { slot: number; d: string }[];
  readonly seams: string;
  readonly ribs: string;
  readonly spars: string;
  readonly knots: string;
  readonly outline: string;
  readonly fringe: string;
  readonly tail: string;
  readonly bows: [string, string];
}

export const LIFT = { spars: -0.95, outline: -0.4, paper: 0.2, bridle: 0.55 } as const;

const f = (n: number) => String(Math.round(n * 1000) / 1000).replace(/^(-?)0\./, "$1.");
const poly = (pts: readonly P2[], close = true) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("") + (close ? "z" : "");

export function still(design: Design, options: StillOptions = {}): Still {
  const { pose = REST, explode = 0, tail = true, layers = {} } = options;
  const { paper = true, spars = true, outline = true, fringe = true } = layers;
  const { sides } = FRAME[design.size];
  const m = rotation(pose);
  const at = (p: P2, z = 0) => project(m, p[0], p[1], z * explode);

  const cuts: { slot: number; d: string }[] = [];
  let seams = "";
  if (paper) {
    const perSector = Array.from({ length: sides }, (_, k) => patternCuts(design.pattern, k, sides));
    const depth = Math.max(...perSector.map((c) => c.length));
    // Same glue order in every sector, so equal colours collapse into one path.
    for (let i = 0; i < depth; i++) {
      const bySlot = new Map<number, string>();
      perSector.forEach((list, k) => {
        const c = list[i];
        if (!c) return;
        const d = poly(c.st.map(([s, t]) => at(sectorPoint(k, sides, s, t), LIFT.paper)));
        bySlot.set(c.slot, (bySlot.get(c.slot) ?? "") + d);
      });
      for (const [slot, d] of bySlot) {
        const last = cuts.at(-1);
        if (last && last.slot === slot) last.d += d;
        else cuts.push({ slot, d });
      }
    }
    seams = cuts.map((c) => c.d).join("");
  }

  let ribs = "";
  let bars = "";
  let knots = "";
  for (let k = 0; k < sides / 2; k++) {
    const [x, y] = tip(k, sides);
    const line = (z: number, over: number) =>
      poly([at([x * over, y * over], z), at([-x * over, -y * over], z)], false);
    if (paper) ribs += line(LIFT.paper, 0.99);
    if (spars) bars += line(LIFT.spars, 1.03);
  }
  for (let k = 0; k < sides; k++) {
    const [x, y] = tip(k, sides);
    knots += poly([at([x * 0.985, y * 0.985], LIFT.spars), at([x * 1.02, y * 1.02], LIFT.spars)], false);
  }

  const edge = Array.from({ length: sides }, (_, k) => at(tip(k, sides), LIFT.outline));

  let strips = "";
  if (fringe && paper) {
    const n = fringeCount(sides);
    for (let k = 0; k < sides; k++) {
      const a = tip(k, sides);
      const b = tip(k + 1, sides);
      const nx = (a[0] + b[0]) / 2;
      const ny = (a[1] + b[1]) / 2;
      const l = Math.hypot(nx, ny);
      for (let i = 0; i < n; i++) {
        const t0 = i / n + 0.012;
        const t1 = (i + 1) / n - 0.012;
        const len = 0.105 + 0.04 * hash(k * 40 + i);
        const p = (t: number, o: number): P2 => [
          a[0] * (1 - t) + b[0] * t + (nx / l) * o,
          a[1] * (1 - t) + b[1] * t + (ny / l) * o + o * 0.18,
        ];
        strips += poly([p(t0, 0), p(t1, 0), p(t1, len), p(t0, len)].map((q) => at(q, LIFT.paper)));
      }
    }
  }

  let ribbon = "";
  const bows: [string, string] = ["", ""];
  if (tail) {
    const [ox, oy] = at([0, 1]);
    const nodes = restTail().map(([x, y]): P2 => [x + ox, y + oy]);
    ribbon = poly(nodes, false);
    for (let i = BOW_EVERY; i < TAIL_NODES; i += BOW_EVERY) {
      const [a, b] = [nodes[i - 1], nodes[i]];
      if (!a || !b) continue;
      const which = (i / BOW_EVERY) % 2 === 0 ? 0 : 1;
      bows[which] += poly(bow(b, Math.atan2(b[1] - a[1], b[0] - a[0])));
    }
  }

  return {
    paper: cuts,
    seams,
    ribs,
    spars: bars,
    knots,
    outline: outline ? poly(edge) : "",
    fringe: strips,
    tail: ribbon,
    bows,
  };
}

/** Bow tie tied across the tail: two paper triangles meeting at the knot. */
export function bow([x, y]: P2, angle: number, size = 0.13): P2[] {
  const p = (along: number, across: number): P2 => [
    x + Math.cos(angle) * along - Math.sin(angle) * across,
    y + Math.sin(angle) * along + Math.cos(angle) * across,
  ];
  const h = size * 0.42;
  return [p(-h, size), p(h, size), p(0, 0), p(h, -size), p(-h, -size), p(0, 0)];
}
