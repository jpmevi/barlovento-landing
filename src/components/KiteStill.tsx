import { designHex, type Design } from "@/lib/design";
import { still, type StillOptions } from "@/kite/still";

interface Props extends StillOptions {
  design: Design;
  label?: string;
  className?: string;
  /** Short piece of flying line, for when the live one is not there. */
  line?: boolean;
}

/** SVG kite. Lives in the HTML, so it is there before any script. */
export function KiteStill({ design, label, className, line = false, ...options }: Props) {
  const s = still(design, options);
  const hex = designHex(design);
  const a11y = label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);
  return (
    <svg viewBox="-1.25 -1.25 2.5 2.5" className={className} overflow="visible" {...a11y}>
      {s.tail && (
        <g>
          <path d={s.tail} fill="none" stroke={hex[3]} strokeWidth=".03" strokeLinejoin="round" />
          <path d={s.bows[0]} fill={hex[1]} />
          <path d={s.bows[1]} fill={hex[0]} />
        </g>
      )}
      <path d={s.spars} stroke="#b98a3e" strokeWidth=".026" strokeLinecap="round" fill="none" />
      <path d={s.fringe} fill={hex[3]} fillOpacity=".9" />
      <g>
        {s.paper.map((c, i) => (
          <path key={i} d={c.d} fill={hex[c.slot]} />
        ))}
      </g>
      <path d={s.seams} fill="none" stroke="#17204a" strokeOpacity=".13" strokeWidth=".014" />
      <path d={s.ribs} stroke="#17204a" strokeOpacity=".26" strokeWidth=".03" fill="none" />
      <path d={s.outline} stroke="#17204a" strokeOpacity=".7" strokeWidth=".008" fill="none" />
      {line && <path className="still-line" d="M0 0Q-.5 1.4-1.5 2.4" stroke="#17204a" strokeWidth=".008" fill="none" />}
    </svg>
  );
}
