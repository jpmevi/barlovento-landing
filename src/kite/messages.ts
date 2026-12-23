import type { Design } from "@/lib/design";
import type { Report, Simulation, Target } from "./simulation";

/** Page to simulation. */
export type Command =
  | { do: "start"; canvas: OffscreenCanvas; design: Design; still: boolean }
  | { do: "aim"; target: Target }
  | { do: "resize"; w: number; h: number; ratio: number }
  | { do: "design"; design: Design }
  | { do: "wind"; level: number }
  | { do: "still"; still: boolean }
  | { do: "rest"; hidden: boolean }
  | { do: "breeze"; x: number; y: number; now: number }
  | { do: "hold"; at: { x: number; y: number } | null }
  | { do: "tug" };

/** Simulation to page. */
export type Notice = { is: "ready" } | { is: "lost" } | { is: "unable" } | { is: "at"; at: Report };

/** Same commands, with or without a worker in between. */
export function run(sim: Simulation, c: Command) {
  switch (c.do) {
    case "aim": return sim.aim(c.target);
    case "resize": return sim.resize(c.w, c.h, c.ratio);
    case "design": return sim.setDesign(c.design);
    case "wind": return sim.setWind(c.level);
    case "still": return sim.setStill(c.still);
    case "rest": return sim.rest(c.hidden);
    case "breeze": return sim.breeze(c.x, c.y, c.now);
    case "hold": return sim.hold(c.at);
    case "tug": return sim.tug();
    case "start": return;
  }
}
