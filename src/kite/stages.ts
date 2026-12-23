/**
 * The story in numbers. Each stage of the page is a place for the kite plus the
 * state it should be in there; scrolling blends one into the next.
 */
import { REST, type Pose } from "./geometry";

export type StageName = "hero" | "parts" | "build" | "design" | "wind" | "care" | "book";

export interface Stage {
  /** Kite radius as a fraction of the slot, and vertical nudge in radii. */
  fit: number;
  rise: number;
  pose: Pose;
  /** 1 flies on wind and string, 0 rests on the bench. */
  air: number;
  /** How firmly it is kept inside its slot while flying. */
  guide: number;
  explode: number;
  coil: number;
  spars: number;
  fan: number;
  outline: number;
  paper: number;
  fringe: number;
  bridle: number;
  tail: number;
  tailLength: number;
  line: number;
  /** 1 lets the string disappear into the distance instead of crossing the text. */
  fade: number;
  night: number;
  /** Share of the visitor's wind setting that applies here. */
  gale: number;
  focus: [number, number, number, number];
}

const FLYING: Stage = {
  fit: 0.4,
  rise: 0,
  pose: REST,
  air: 1,
  guide: 5,
  explode: 0,
  coil: 0,
  spars: 1,
  fan: 1,
  outline: 1,
  paper: 1,
  fringe: 1,
  bridle: 1,
  tail: 1,
  tailLength: 2.5,
  line: 1,
  fade: 0,
  night: 0,
  gale: 0,
  focus: [1, 1, 1, 1],
};

export const STAGES: Record<StageName, Stage> = {
  hero: FLYING,
  parts: {
    ...FLYING,
    fit: 0.45,
    rise: -0.16,
    pose: { pitch: 1.0, yaw: 0, roll: 0.42 },
    air: 0,
    explode: 1,
    coil: 1,
    line: 0,
    tailLength: 2.7,
  },
  build: {
    ...FLYING,
    fit: 0.45,
    pose: { pitch: 0.62, yaw: -0.12, roll: 0.2 },
    air: 0,
    line: 0,
    night: 1,
    tailLength: 1.7,
  },
  design: { ...FLYING, pose: { pitch: 0.12, yaw: -0.1, roll: 0.05 }, air: 0.45, guide: 12, tailLength: 1.5, fade: 1 },
  wind: { ...FLYING, guide: 1.6, gale: 1, tailLength: 2.7 },
  care: { ...FLYING, guide: 4, tailLength: 2.4, fade: 1 },
  book: { ...FLYING, pose: { pitch: 0.24, yaw: 0.22, roll: -0.12 }, guide: 14, tailLength: 1.7 },
};

const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export const BUILD_STEPS = 6;

/** Assembly state for a progress of 0..6: what exists after q steps. */
export function assembled(q: number): Partial<Stage> {
  const step = (n: number) => ease((q - n + 0.92) / 0.84);
  const fly = step(6);
  return {
    spars: ease(q / 0.25 + 0.75),
    fan: step(1),
    outline: step(2),
    paper: step(3),
    fringe: step(4),
    bridle: step(5),
    tail: fly,
    air: fly * 0.8,
    line: fly,
    pose: {
      pitch: 0.62 - 0.3 * fly,
      yaw: -0.12,
      roll: 0.2,
    },
  };
}

export function blend(a: Stage, b: Stage, t: number): Stage {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const m = (x: number, y: number) => x + (y - x) * t;
  return {
    fit: m(a.fit, b.fit),
    rise: m(a.rise, b.rise),
    pose: { pitch: m(a.pose.pitch, b.pose.pitch), yaw: m(a.pose.yaw, b.pose.yaw), roll: m(a.pose.roll, b.pose.roll) },
    air: m(a.air, b.air),
    guide: m(a.guide, b.guide),
    explode: m(a.explode, b.explode),
    coil: m(a.coil, b.coil),
    spars: m(a.spars, b.spars),
    fan: m(a.fan, b.fan),
    outline: m(a.outline, b.outline),
    paper: m(a.paper, b.paper),
    fringe: m(a.fringe, b.fringe),
    bridle: m(a.bridle, b.bridle),
    tail: m(a.tail, b.tail),
    tailLength: m(a.tailLength, b.tailLength),
    line: m(a.line, b.line),
    fade: m(a.fade, b.fade),
    night: m(a.night, b.night),
    gale: m(a.gale, b.gale),
    focus: [
      m(a.focus[0], b.focus[0]),
      m(a.focus[1], b.focus[1]),
      m(a.focus[2], b.focus[2]),
      m(a.focus[3], b.focus[3]),
    ],
  };
}

/** Lets each step finish and rest before the next one starts. */
export function dwell(q: number): number {
  const n = Math.floor(q);
  const t = q - n;
  return Math.min(6, n + Math.min(1, t / 0.6));
}

export { ease };
