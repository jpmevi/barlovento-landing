import { tip } from "@/kite/geometry";

const f = (n: number) => Math.round(n * 100) / 100;

/** The mark: an octagon with every other wedge cut out. */
export function Mark() {
  let d = "";
  for (let k = 0; k < 8; k += 2) {
    const a = tip(k, 8);
    const b = tip(k + 1, 8);
    d += `M12 12L${f(12 + a[0] * 11)} ${f(12 + a[1] * 11)} ${f(12 + b[0] * 11)} ${f(12 + b[1] * 11)}z`;
  }
  return (
    <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
