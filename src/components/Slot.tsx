import type { StageName } from "@/kite/stages";
import type { Pose } from "@/kite/geometry";
import type { StillOptions } from "@/kite/still";
import { LiveStill } from "./LiveStill";

interface Props extends StillOptions {
  name: StageName;
  label?: string;
  line?: boolean;
  /** Pose for upright screens, when it differs. */
  narrow?: Pose;
}

/** A place reserved for the kite. The still inside gives way to the live one. */
export function Slot({ name, label, narrow, ...still }: Props) {
  return (
    <div className={`slot slot-${name}`} data-kite-slot={name} {...(label ? { role: "img", "aria-label": label } : {})}>
      <LiveStill className={narrow ? "still wide-only" : "still"} {...still} />
      {narrow && <LiveStill className="still narrow-only" {...still} pose={narrow} />}
    </div>
  );
}
