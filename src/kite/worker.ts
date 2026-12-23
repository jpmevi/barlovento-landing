import { run, type Command, type Notice } from "./messages";
import { Simulation } from "./simulation";

/** The worker's global scope, without pulling its types over the page's. */
const page = self as unknown as {
  postMessage(n: Notice): void;
  onmessage: ((e: MessageEvent<Command>) => void) | null;
};
const tell = (n: Notice) => page.postMessage(n);
let sim: Simulation | null = null;

page.onmessage = ({ data }: MessageEvent<Command>) => {
  if (data.do !== "start") {
    if (sim) run(sim, data);
    return;
  }
  try {
    sim = new Simulation({
      canvas: data.canvas,
      design: data.design,
      still: data.still,
      onReady: () => tell({ is: "ready" }),
      onLost: () => tell({ is: "lost" }),
      onMove: (at) => tell({ is: "at", at }),
    });
  } catch {
    tell({ is: "unable" });
  }
};
