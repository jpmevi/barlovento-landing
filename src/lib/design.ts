/** The visitor's kite: everything that can be chosen, stored or shared. */

export const SIZES = ["s", "m", "l"] as const;
export type Size = (typeof SIZES)[number];

/** Each size is a different frame, not a scaled copy. */
export const FRAME: Record<Size, { sides: 6 | 8 | 12; spars: 3 | 4 | 6; cm: number; price: number }> = {
  s: { sides: 6, spars: 3, cm: 60, price: 145 },
  m: { sides: 8, spars: 4, cm: 90, price: 195 },
  l: { sides: 12, spars: 6, cm: 120, price: 260 },
};

export const PATTERNS = ["rumbo", "molinete", "lucero", "grada", "filo"] as const;
export type Pattern = (typeof PATTERNS)[number];

/** Dyed tissue papers. The order is part of the share link: append, never reorder. */
export const PAPERS = [
  { id: "bugambilia", hex: "#e0246f" },
  { id: "jocote", hex: "#f2481f" },
  { id: "nance", hex: "#ffc21a" },
  { id: "limon", hex: "#a5cf2b" },
  { id: "jade", hex: "#0c9f7f" },
  { id: "cielo", hex: "#38b2e0" },
  { id: "anil", hex: "#27399f" },
  { id: "jacaranda", hex: "#7a55c7" },
  { id: "coco", hex: "#fdfcf3" },
  { id: "rosa", hex: "#ff9fbd" },
] as const;
export type PaperId = (typeof PAPERS)[number]["id"];

/** 0 heart, 1 rays, 2 field, 3 border + fringe. */
export type Colors = readonly [number, number, number, number];

export interface Design {
  readonly size: Size;
  readonly pattern: Pattern;
  readonly colors: Colors;
}

export const DEFAULT_DESIGN: Design = { size: "m", pattern: "rumbo", colors: [8, 0, 6, 1] };

export const DESIGN_PARAM = "kit";

export function encodeDesign(d: Design): string {
  return `${d.size}-${d.pattern}-${d.colors.join("")}`;
}

export function decodeDesign(raw: string | null | undefined): Design | null {
  const m = /^([sml])-([a-z]{4,10})-(\d)(\d)(\d)(\d)$/.exec(raw ?? "");
  if (!m) return null;
  const pattern = PATTERNS.find((p) => p === m[2]);
  if (!pattern) return null;
  return {
    size: m[1] as Size,
    pattern,
    colors: [Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])],
  };
}

export function sameDesign(a: Design, b: Design): boolean {
  return encodeDesign(a) === encodeDesign(b);
}

export function paperHex(index: number): string {
  return (PAPERS[index] ?? PAPERS[0]).hex;
}

export function designHex(d: Design): [string, string, string, string] {
  return [paperHex(d.colors[0]), paperHex(d.colors[1]), paperHex(d.colors[2]), paperHex(d.colors[3])];
}

/** Four different papers, never two neighbours of the same darkness next to each other. */
export function shuffleColors(random: () => number = Math.random): Colors {
  const dark = [0, 4, 6, 7];
  const light = [2, 3, 5, 8, 9, 1];
  const pick = (from: number[]) => from.splice(Math.floor(random() * from.length), 1)[0] ?? 0;
  const heart = pick(light);
  const rays = pick(dark);
  const field = pick(light);
  const border = pick(dark);
  return [heart, rays, field, border];
}
