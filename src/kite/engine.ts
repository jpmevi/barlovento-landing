/**
 * The page side of the kite: reads the layout, listens to hands and scroll, and
 * tells the simulation where to fly. The simulation runs in a worker when the
 * browser can draw from one, so a busy page never stutters the flight.
 */
import type { Design } from "@/lib/design";
import { NARROW, REST_NARROW } from "./geometry";
import { run, type Command, type Notice } from "./messages";
import { Simulation, type Report, type Target } from "./simulation";
import { STAGES, assembled, blend, dwell, ease, type Stage, type StageName } from "./stages";

export interface EngineOptions {
  /** The canvas is created inside, because it can only be handed over once. */
  parent: HTMLElement;
  /** Invisible disc that follows the kite so it can be grabbed. */
  handle: HTMLElement;
  design: Design;
  still: boolean;
  onReady: () => void;
  onLost: () => void;
}

interface Slot {
  name: StageName;
  el: HTMLElement;
  section: HTMLElement;
}

export class Engine {
  private canvas = document.createElement("canvas");
  private send: (c: Command) => void = () => {};
  private stop: () => void = () => {};
  private slots: Slot[] = [];
  private pieces: HTMLElement[] = [];
  private raf = 0;
  private w = 1;
  private h = 1;
  private narrow = false;
  private still: boolean;
  private design: Design;
  private wind = 1;
  private held: number | null = null;
  private off = new AbortController();

  constructor(private o: EngineOptions) {
    this.still = o.still;
    this.design = o.design;
    o.parent.prepend(this.canvas);
    this.connect();

    const { signal } = this.off;
    for (const el of document.querySelectorAll<HTMLElement>("[data-kite-slot]")) {
      const name = el.dataset["kiteSlot"] as StageName;
      const section = el.closest<HTMLElement>("section");
      if (section && name in STAGES) this.slots.push({ name, el, section });
    }
    this.pieces = [...document.querySelectorAll<HTMLElement>("[data-kite-piece]")];

    this.resize();
    const look = () => this.look();
    addEventListener("resize", () => this.resize(), { signal });
    addEventListener("scroll", look, { signal, passive: true });
    document.addEventListener("visibilitychange", () => this.send({ do: "rest", hidden: document.hidden }), { signal });
    addEventListener("pointermove", (e) => this.send({ do: "breeze", x: e.clientX, y: e.clientY, now: e.timeStamp }), {
      signal,
      passive: true,
    });
    // Anything that reflows the page (tabs, errors, fonts, the confirmation) moves the slots.
    const watcher = new ResizeObserver(look);
    watcher.observe(document.body);
    this.slots.forEach((s) => watcher.observe(s.el));
    signal.addEventListener("abort", () => watcher.disconnect());

    const { handle } = o;
    handle.addEventListener("pointerdown", (e) => this.hold(e), { signal });
    handle.addEventListener("pointermove", (e) => this.haul(e), { signal });
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      handle.addEventListener(end, (e) => this.release(e), { signal });
  }

  private notice = (n: Notice) => {
    if (n.is === "ready") this.o.onReady();
    else if (n.is === "lost") this.o.onLost();
    else if (n.is === "unable") this.land();
    else this.follow(n.at);
  };

  private connect() {
    if (typeof Worker === "undefined" || !("transferControlToOffscreen" in this.canvas)) return this.land();
    if (typeof OffscreenCanvas === "undefined") return this.land();
    // Whether the worker can draw is found out there: asking here would wake the
    // graphics process on the main thread while the page is still loading.
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const canvas = this.canvas.transferControlToOffscreen();
    worker.onmessage = (e: MessageEvent<Notice>) => this.notice(e.data);
    worker.onerror = () => this.land();
    worker.postMessage({ do: "start", canvas, design: this.design, still: this.still } satisfies Command, [canvas]);
    this.send = (c) => worker.postMessage(c);
    this.stop = () => worker.terminate();
  }

  /** No drawing from workers here: fly on the page itself, or leave the still. */
  private land() {
    this.stop();
    const fresh = document.createElement("canvas");
    if (this.canvas.isConnected) this.canvas.replaceWith(fresh);
    else this.o.parent.prepend(fresh);
    this.canvas = fresh;
    this.send = () => {};
    this.stop = () => {};
    try {
      const sim = new Simulation({
        canvas: fresh,
        design: this.design,
        still: this.still,
        onReady: () => this.notice({ is: "ready" }),
        onLost: () => this.notice({ is: "lost" }),
        onMove: (at) => this.notice({ is: "at", at }),
      });
      this.send = (c) => run(sim, c);
      this.stop = () => sim.dispose();
      this.send({ do: "wind", level: this.wind });
      this.resize();
    } catch {
      this.o.onLost();
    }
  }

  setDesign(design: Design) {
    this.design = design;
    this.send({ do: "design", design });
  }

  setWind(level: number) {
    this.wind = level;
    this.send({ do: "wind", level });
  }

  setStill(still: boolean) {
    this.still = still;
    this.o.handle.hidden = still;
    this.look();
    this.send({ do: "still", still });
  }

  /** A sharp pull on the string. */
  tug() {
    this.send({ do: "tug" });
  }

  dispose() {
    this.off.abort();
    cancelAnimationFrame(this.raf);
    this.stop();
    this.canvas.remove();
  }

  /* ---- hands ---- */

  private hold(e: PointerEvent) {
    if (this.held !== null || this.still || (e.pointerType === "mouse" && e.button !== 0)) return;
    this.held = e.pointerId;
    this.o.handle.setPointerCapture(e.pointerId);
    this.o.handle.dataset["held"] = "";
    this.send({ do: "hold", at: { x: e.clientX, y: e.clientY } });
  }

  private haul(e: PointerEvent) {
    if (this.held === e.pointerId) this.send({ do: "hold", at: { x: e.clientX, y: e.clientY } });
  }

  private release(e: PointerEvent) {
    if (this.held !== e.pointerId) return;
    this.held = null;
    delete this.o.handle.dataset["held"];
    this.send({ do: "hold", at: null });
  }

  private follow({ x, y, radius }: Report) {
    const size = radius * 1.5;
    this.o.handle.style.transform = `translate3d(${x - size / 2}px,${y - size / 2}px,0) scale(${size / 100})`;
  }

  /* ---- layout ---- */

  private resize() {
    this.w = document.documentElement.clientWidth;
    this.h = window.innerHeight;
    this.narrow = matchMedia(NARROW).matches;
    const ratio = Math.min(devicePixelRatio || 1, this.w < 700 ? 2 : 1.75);
    this.send({ do: "resize", w: this.w, h: this.h, ratio });
    this.look();
  }

  private look() {
    this.raf ||= requestAnimationFrame(() => {
      this.raf = 0;
      const target = this.aim();
      if (!target) return;
      this.canvas.style.opacity = String(target.opacity);
      this.send({ do: "aim", target });
    });
  }

  /** Reads the page and works out where the kite belongs. */
  private aim(): Target | null {
    const { h, w } = this;
    let out: Target | null = null;
    let bestSeen = -1;
    for (const slot of this.slots) {
      const sec = slot.section.getBoundingClientRect();
      if (!this.still && out && sec.top > h) continue;
      const box = slot.el.getBoundingClientRect();
      let stage = STAGES[slot.name];

      if (slot.name === "build") {
        const run = Math.max(1, sec.height - h);
        const q = Math.min(1, Math.max(0, -sec.top / run)) * 6;
        const at = this.still ? Math.min(6, Math.floor(q * 0.999) + 1) : dwell(q);
        stage = { ...stage, ...assembled(at), ...(this.narrow ? { tailLength: 0.7, fade: 1 } : {}) };
      }
      if (slot.name === "hero" && this.narrow) stage = { ...stage, pose: REST_NARROW };
      if (slot.name === "design" && this.narrow) stage = { ...stage, tailLength: 0.85 };
      if (slot.name === "wind" && this.narrow) stage = { ...stage, fade: 1, tailLength: 2 };
      if (slot.name === "parts") stage = { ...stage, focus: this.focus() };

      const radius = Math.min(box.width, box.height) * stage.fit;
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2 + radius * stage.rise;
      let ax = x - Math.max(w * 0.3, radius);
      let ay = Math.max(h + 160, y + radius * 2.4);
      // Looked up each time: the form and its confirmation both have one.
      const anchor = slot.section.querySelector("[data-kite-anchor]");
      if (anchor) {
        const a = anchor.getBoundingClientRect();
        ax = a.left + a.width * (slot.name === "book" ? 0.74 : 0.94);
        ay = a.top + 2;
      }
      const t: Target = { stage, x, y, radius, ax, ay, opacity: 1 };

      if (this.still) {
        // Nothing glides: the kite sits in whichever stage is most in view.
        const seen = Math.min(h, box.bottom) - Math.max(0, box.top);
        const share = seen / Math.min(h, box.height);
        if (share > bestSeen) {
          bestSeen = share;
          out = { ...t, opacity: ease((share - 0.25) / 0.3) };
        }
        continue;
      }
      if (!out) {
        out = t;
        continue;
      }
      const k = ease((h * 0.92 - sec.top) / (h * 0.8));
      if (k <= 0) continue;
      const m = (a: number, b: number) => a + (b - a) * k;
      out = {
        stage: blend(out.stage, t.stage, k),
        x: m(out.x, t.x),
        y: m(out.y, t.y),
        // Smaller while it travels: it flies away and comes back, and covers less text.
        radius: m(out.radius, t.radius) * (1 - (this.narrow ? 0.42 : 0.18) * 4 * k * (1 - k)),
        ax: m(out.ax, t.ax),
        ay: m(out.ay, t.ay),
        opacity: 1,
      };
    }
    return out;
  }

  /** Which of the four pieces is being read: paper, spars, string, tail. */
  private focus(): Stage["focus"] {
    const mid = this.h * (this.w < 900 ? 0.72 : 0.5);
    let best = -1;
    let near = this.h * (this.w < 900 ? 0.3 : 0.42);
    this.pieces.forEach((el, i) => {
      const b = el.getBoundingClientRect();
      const d = Math.abs((b.top + b.bottom) / 2 - mid);
      if (d < near) {
        near = d;
        best = i;
      }
    });
    this.pieces.forEach((el, i) => {
      const on = i === best ? "true" : "false";
      if (el.dataset["on"] !== on) el.dataset["on"] = on;
    });
    if (best < 0) return [1, 1, 1, 1];
    const v = (i: number) => (i === best ? 1 : 0.2);
    return [v(0), v(1), v(2), v(3)];
  }
}
