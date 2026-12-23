/**
 * Flight. A point mass pulled by wind, weight and a string that only pulls;
 * a sprung attitude on top; and a rope of small masses for the tail.
 * Pixels and seconds throughout. Knows nothing about the page: it is told where
 * to fly, so it can run inside a worker and leave the main thread free.
 */
import { sameDesign, type Design } from "@/lib/design";
import { REST, TAIL_NODES, restTail, rotation, type P2 } from "./geometry";
import { Renderer, type Frame } from "./renderer";
import { STAGES, blend, ease, type Stage } from "./stages";

const STEP = 1 / 120;
const GRAVITY = 520;
const PULL = 700;

/** Where the kite belongs right now, in viewport pixels. */
export interface Target {
  stage: Stage;
  x: number;
  y: number;
  radius: number;
  /** The other end of the string. */
  ax: number;
  ay: number;
  opacity: number;
}

export interface Report {
  x: number;
  y: number;
  radius: number;
}

export interface SimOptions {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  design: Design;
  still: boolean;
  onReady: () => void;
  onLost: () => void;
  onMove: (at: Report) => void;
}

export class Simulation {
  private renderer: Renderer;
  private raf = 0;
  private last = 0;
  private time = 0;
  private spare = 0;
  private w = 1;
  private h = 1;
  private hidden = false;
  private beat = 0;
  private ratio = 1;
  private slow = 0;
  private design: Design;
  private still: boolean;
  private dirty = true;
  private started = false;
  private grow = 0;
  private wind = 1;
  private windNow = 1;

  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private pitch = REST.pitch;
  private yaw = REST.yaw;
  private roll = REST.roll;
  private wp = 0;
  private wy = 0;
  private wr = 0;
  private radius = 100;
  private scale = 1;
  private s: Stage = STAGES.hero;
  private target: Target | null = null;
  private tail: [number, number][] = [];
  private prev: [number, number][] = [];

  private grab: { dx: number; dy: number; x: number; y: number } | null = null;
  private puff = { x: 0, y: 0, vx: 0, vy: 0, t: 0 };

  constructor(private o: SimOptions) {
    this.renderer = new Renderer(o.canvas);
    this.design = o.design;
    this.still = o.still;
    this.renderer.setDesign(o.design, true);
    this.scale = sizeScale(o.design);
    o.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.stop();
      o.onLost();
    });
  }

  aim(target: Target) {
    this.target = target;
    this.wake();
  }

  resize(w: number, h: number, ratio: number) {
    this.w = w;
    this.h = h;
    this.ratio = this.started ? Math.min(this.ratio, ratio) : ratio;
    this.renderer.resize(w, h, this.ratio);
    this.wake();
  }

  /** The page is hidden or back. */
  rest(hidden: boolean) {
    this.hidden = hidden;
    if (hidden) this.stop();
    else this.wake();
  }

  private stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /* ---- public ---- */

  setDesign(d: Design) {
    if (sameDesign(d, this.design)) return;
    this.design = d;
    this.renderer.setDesign(d, this.still);
    this.scale = this.still ? sizeScale(d) : this.scale;
    this.wake();
  }

  setWind(level: number) {
    this.wind = level;
    this.wake();
  }

  setStill(still: boolean) {
    this.still = still;
    if (!still) this.settle();
    this.wake();
  }

  /** A sharp pull on the string. */
  tug(strength = 1) {
    if (this.still || !this.target) return;
    const dx = this.target.ax - this.x;
    const dy = this.target.ay - this.y;
    const l = Math.hypot(dx, dy) || 1;
    this.vx += (dx / l) * 420 * strength;
    this.vy += (dy / l) * 420 * strength;
    this.wp += 5 * strength;
    this.wr += (Math.random() - 0.5) * 6 * strength;
    this.wake();
  }

  dispose() {
    this.stop();
    this.renderer.dispose();
  }

  /** `null` lets go. */
  hold(at: { x: number; y: number } | null) {
    if (!at || this.still) this.grab = null;
    else if (this.grab) this.grab = { ...this.grab, ...at };
    else this.grab = { dx: this.x - at.x, dy: this.y - at.y, ...at };
    this.wake();
  }

  /** The cursor moves air. Fast passes near the kite push it. */
  breeze(x: number, y: number, now: number) {
    const p = this.puff;
    const dt = Math.max(8, now - p.t) / 1000;
    if (now - p.t < 120) {
      p.vx += ((x - p.x) / dt - p.vx) * 0.4;
      p.vy += ((y - p.y) / dt - p.vy) * 0.4;
    }
    p.x = x;
    p.y = y;
    p.t = now;
  }

  /* ---- simulation ---- */

  private settle() {
    const t = this.target;
    if (!t) return;
    this.s = t.stage;
    this.x = t.x;
    this.y = t.y;
    this.vx = this.vy = this.wp = this.wy = this.wr = 0;
    this.radius = t.radius * this.scale;
    ({ pitch: this.pitch, yaw: this.yaw, roll: this.roll } = t.stage.pose);
    this.layTail();
  }

  private layTail() {
    const f = this.frame();
    const [ox, oy] = this.renderer.at(f, 0, 1);
    const coil = this.s.coil > 0.5;
    this.tail = restTail(this.s.tailLength).map((p, i) => {
      if (coil) return [...this.coilPoint(i)];
      return [ox + p[0] * this.radius, oy + p[1] * this.radius];
    });
    this.prev = this.tail.map((p) => [p[0], p[1]]);
  }

  private shift(dx: number, dy: number) {
    this.x += dx;
    this.y += dy;
    for (const chain of [this.tail, this.prev])
      for (const p of chain) {
        p[0] += dx;
        p[1] += dy;
      }
  }

  private coilPoint(i: number): [number, number] {
    const u = i / (TAIL_NODES - 1);
    const a = u * 11 + 0.6;
    const r = this.radius * (0.2 + 0.52 * u);
    return [this.x + Math.cos(a) * r, this.y + this.radius * 1.42 + Math.sin(a) * r * 0.42];
  }

  private step(t: Target) {
    const dt = STEP;
    const { s } = this;
    this.time += dt;
    const T = this.time;
    this.windNow += (1 + (this.wind - 1) * s.gale - this.windNow) * dt * 2.2;
    const base = this.windNow;
    const gust =
      (0.13 * Math.sin(T * 0.71) + 0.09 * Math.sin(T * 1.87 + 1) + 0.06 * Math.sin(T * 4.3 + 2)) * (0.45 + base * 0.75);
    const wind = Math.max(0.1, base * (1 + gust));
    const w2 = wind * wind;
    const R = this.radius;
    const air = s.air;

    const p = this.puff;
    const near = Math.exp(-((p.x - this.x) ** 2 + (p.y - this.y) ** 2) / (R * R * 1.4));
    const decay = Math.exp(-dt * 7);
    p.vx *= decay;
    p.vy *= decay;
    const px = clamp(p.vx, 2200) * near * air;
    const py = clamp(p.vy, 2200) * near * air;

    if (this.grab) {
      // 1:1 with the hand; the string stretches a little past its length.
      const gx = this.grab.x + this.grab.dx;
      const gy = this.grab.y + this.grab.dy;
      const nx = this.x + (gx - this.x) * 0.4;
      const ny = this.y + (gy - this.y) * 0.4;
      this.vx += ((nx - this.x) / dt - this.vx) * 0.08;
      this.vy += ((ny - this.y) / dt - this.vy) * 0.08;
      this.x = nx;
      this.y = ny;
    } else {
      const lx = t.x - t.ax;
      const ly = t.y - t.ay;
      const L = Math.hypot(lx, ly) || 1;
      const dx = lx / L;
      const dy = ly / L;
      // Wind force that, at a steady wind of 1, holds the kite exactly on its spot.
      let fx = w2 * PULL * dx;
      let fy = w2 * (PULL * dy - GRAVITY) + GRAVITY;
      fx += Math.sin(T * 0.93) * 90 * wind + Math.sin(T * 2.3 + 1.3) * 46 * w2;
      fy += Math.sin(T * 1.31 + 0.7) * 48 * wind;
      const over = Math.hypot(this.x - t.ax, this.y - t.ay);
      if (over > L) {
        const ux = (this.x - t.ax) / over;
        const uy = (this.y - t.ay) / over;
        const rate = this.vx * ux + this.vy * uy;
        const pull = (over - L) * 95 + Math.max(0, rate) * 9;
        fx -= ux * pull;
        fy -= uy * pull;
      }
      const drag = 1.1 + wind * 0.7 + s.guide * 0.2;
      fx += (t.x - this.x) * s.guide - this.vx * drag + px * 1.7;
      fy += (t.y - this.y) * s.guide - this.vy * drag + py * 1.7;
      // On the bench there is no wind, only a hand setting it down.
      const bx = (t.x - this.x) * 90 - this.vx * 18;
      const by = (t.y - this.y) * 90 - this.vy * 18;
      this.vx += (bx + (fx - bx) * air) * dt;
      this.vy += (by + (fy - by) * air) * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }

    const kick = clamp(this.vx / R, 3);
    const lean = Math.atan2(this.x - t.ax, t.ay - this.y) - Math.atan2(t.x - t.ax, t.ay - t.y);
    const tr = s.pose.roll + air * (clamp(lean, 1.2) * 0.75 + kick * 0.11 + gust * 0.35 + Math.sin(T * 1.1) * 0.035);
    const ty = s.pose.yaw + air * (kick * -0.16 + Math.sin(T * 0.83 + 1) * 0.09 + clamp(px / 1400, 0.5));
    const tp = s.pose.pitch + air * (clamp(this.vy / R, 3) * 0.09 - gust * 0.5 + clamp(-py / 1400, 0.4));
    const loose = 30 + 14 * wind * air;
    const damp = 11 - 6.2 * air;
    this.wr += ((tr - this.roll) * loose - this.wr * damp) * dt;
    this.wy += ((ty - this.yaw) * loose - this.wy * damp) * dt;
    this.wp += ((tp - this.pitch) * loose - this.wp * damp) * dt;
    this.roll += this.wr * dt;
    this.yaw += this.wy * dt;
    this.pitch += this.wp * dt;

    this.stepTail(wind, px, py);
  }

  private stepTail(wind: number, px: number, py: number) {
    const { s, tail, prev, radius: R } = this;
    const T = this.time;
    const dt2 = STEP * STEP;
    const seg = (s.tailLength * R) / (TAIL_NODES - 1);
    const coil = ease(s.coil * 1.4 - 0.2);
    const tie = this.renderer.at(this.frame(), 0, 1);
    const drag = 0.988;
    const size = Math.min(1.3, R / 250);
    const flap = 260 * size * wind * wind * (0.25 + 0.75 * s.air);
    for (let i = 0; i < tail.length; i++) {
      const n = tail[i];
      const q = prev[i];
      if (!n || !q) continue;
      const u = i / tail.length;
      let ax = Math.sin(T * 2.6 - i * 0.42) * flap * (0.35 + u) + Math.sin(T * 5.3 - i * 0.9 + 2) * flap * 0.4 * u;
      let ay = (900 - Math.min(760, 240 * wind * wind) * s.air) * size + Math.cos(T * 2.1 - i * 0.5) * flap * 0.3;
      ax += px * 0.9 * u + 130 * size * (wind - 0.4) * s.air;
      ay += py * 0.9 * u;
      let vx = (n[0] - q[0]) * drag;
      let vy = (n[1] - q[1]) * drag;
      if (coil > 0) {
        const c = this.coilPoint(i);
        ax = ax * (1 - coil) + (c[0] - n[0]) * 130 * coil;
        ay = ay * (1 - coil) + (c[1] - n[1]) * 130 * coil;
        vx *= 1 - 0.1 * coil;
        vy *= 1 - 0.1 * coil;
      }
      q[0] = n[0];
      q[1] = n[1];
      n[0] += vx + ax * dt2;
      n[1] += vy + ay * dt2;
    }
    const c0 = this.coilPoint(0);
    for (let pass = 0; pass < 5; pass++) {
      const head = tail[0];
      if (head) {
        head[0] = tie[0] + (c0[0] - tie[0]) * coil;
        head[1] = tie[1] + (c0[1] - tie[1]) * coil;
      }
      for (let i = 1; i < tail.length; i++) {
        const a = tail[i - 1];
        const b = tail[i];
        if (!a || !b) continue;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const d = Math.hypot(dx, dy) || 1;
        const e = ((d - seg) / d) * (1 - coil * 0.6);
        const wa = i === 1 ? 0 : 0.5;
        const wb = i === 1 ? 1 : 0.5;
        a[0] += dx * e * wa;
        a[1] += dy * e * wa;
        b[0] -= dx * e * wb;
        b[1] -= dy * e * wb;
      }
    }
  }

  /* ---- drawing ---- */

  private frame(): Frame {
    const { s, target: t } = this;
    const w = this.windNow;
    const air = s.air;
    const ripple = this.still ? 0.004 : (0.007 + 0.026 * Math.max(0, w - 0.35) * w) * air + 0.0015;
    const f: Frame = {
      x: this.x,
      y: this.y,
      radius: this.radius,
      rot: rotation({ pitch: this.pitch, yaw: this.yaw, roll: this.roll }),
      time: this.still ? 1.4 : this.time,
      billow: (0.075 + 0.05 * Math.min(2.2, w)) * (0.25 + 0.75 * air),
      ripple,
      flow: [clamp(-this.vx / this.radius, 3) * 0.022, 0.03 + clamp(-this.vy / this.radius, 3) * 0.02],
      explode: s.explode,
      spars: s.spars,
      fan: s.fan,
      outline: s.outline,
      paper: s.paper,
      fringe: s.fringe,
      bridle: s.bridle,
      tailShow: s.tail,
      focus: s.focus,
      tail: this.tail,
      line: [],
      lineShow: s.line * (this.still ? 1 : ease(this.grow)),
      lineFade: s.fade,
      night: s.night,
    };
    if (t && f.lineShow > 0) f.line = this.string(f, t);
    return f;
  }

  /** From the hand (or the button) up to the bridle, sagging when it goes slack. */
  private string(f: Frame, t: Target): P2[] {
    const [kx, ky] = this.renderer.knot(f);
    const L = Math.hypot(t.x - t.ax, t.y - t.ay);
    const d = Math.hypot(kx - t.ax, ky - t.ay);
    const slack = Math.sqrt(Math.max(0, L * L - d * d)) * 0.32;
    const sag = Math.min(L * 0.3, slack + L * 0.035 / Math.max(0.5, this.windNow));
    const hum = this.still ? 0 : Math.max(0, this.windNow - 1.2) * 2.4;
    const out: P2[] = [];
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const belly = 4 * u * (1 - u);
      out.push([
        t.ax + (kx - t.ax) * u + Math.sin(this.time * 60 + u * 9) * hum * belly,
        t.ay + (ky - t.ay) * u + sag * belly,
      ]);
    }
    return out;
  }

  private wake() {
    this.dirty = true;
    if (this.raf || this.hidden || !this.target) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    const { target } = this;
    if (!target) return;

    if (this.still) {
      this.scale = sizeScale(this.design);
      this.settle();
      this.windNow = 1;
      const more = this.renderer.draw(this.frame());
      this.ready();
      if (more) this.raf = requestAnimationFrame(this.tick);
      return;
    }

    const elapsed = this.last ? Math.min(0.05, (now - this.last) / 1000) : STEP;
    if (this.last) this.adapt(now - this.last);
    this.last = now;

    if (!this.started) this.settle();

    // Layout and assembly follow the scroll closely; attitude is left to the physics.
    const chase = 1 - Math.exp(-elapsed * 11);
    this.s = blend(this.s, target.stage, chase);
    if (this.s.explode < 0.002) this.s = { ...this.s, explode: 0 };
    this.scale += (sizeScale(this.design) - this.scale) * (1 - Math.exp(-elapsed * 9));
    this.radius += (target.radius * this.scale - this.radius) * (1 - Math.exp(-elapsed * 14));
    this.grow = Math.min(1, this.grow + elapsed * 1.3);

    // A long jump down the page should not leave the kite crossing it for seconds.
    const reach = this.h * 0.7;
    const jump = Math.hypot(target.x - this.x, target.y - this.y) / reach;
    if (jump > 1 && !this.grab) this.shift((target.x - this.x) * (1 - 1 / jump), (target.y - this.y) * (1 - 1 / jump));

    const f0 = this.radius * 3.4;
    const visible = this.y - f0 < this.h && this.y + f0 > 0;
    this.spare += elapsed;
    let guard = 0;
    while (this.spare >= STEP && guard++ < 6) {
      this.step(target);
      this.spare -= STEP;
    }
    if (guard >= 6) this.spare = 0;
    if (!Number.isFinite(this.x + this.y + this.roll)) this.settle();

    if (visible) this.renderer.draw(this.frame());
    else if (this.dirty) this.renderer.clear();
    this.dirty = false;

    // The page only needs to know roughly where the kite is, to let it be grabbed.
    if (this.beat++ % 6 === 0) this.o.onMove({ x: this.x, y: this.y, radius: this.radius });
    this.ready();
    if (!this.hidden) this.raf = requestAnimationFrame(this.tick);
  };

  private ready() {
    if (this.started) return;
    this.started = true;
    this.o.onReady();
  }

  /** Slow machine: give up resolution before giving up smoothness. */
  private adapt(ms: number) {
    if (ms > 100) return;
    this.slow = this.slow * 0.95 + (ms > 22 ? 1 : 0) * 0.05;
    if (this.slow > 0.6 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.25);
      this.slow = 0;
      this.renderer.resize(this.w, this.h, this.ratio);
    }
  }
}

const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
const sizeScale = (d: Design) => ({ s: 0.8, m: 0.91, l: 1 })[d.size];
