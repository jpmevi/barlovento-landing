import { FRAME, designHex, type Design } from "@/lib/design";
import { LIFT, bow } from "./still";
import {
  BOW_EVERY,
  fringeCount,
  hash,
  patternCuts,
  project,
  sectorPoint,
  tip,
  type P2,
} from "./geometry";
import {
  FRINGE_FRAG,
  FRINGE_VERT,
  LINE_FRAG,
  LINE_VERT,
  PAPER_FRAG,
  PAPER_VERT,
  SPAR_FRAG,
  SPAR_VERT,
} from "./shaders";

type RGB = readonly [number, number, number];
export const rgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

export interface Frame {
  x: number;
  y: number;
  radius: number;
  rot: number[];
  time: number;
  billow: number;
  ripple: number;
  flow: P2;
  explode: number;
  spars: number;
  fan: number;
  outline: number;
  paper: number;
  fringe: number;
  bridle: number;
  tailShow: number;
  /** Opacity of paper, spars, string, tail. */
  focus: readonly [number, number, number, number];
  tail: readonly P2[];
  line: readonly P2[];
  lineShow: number;
  lineFade: number;
  /** 0 dark string on light paper, 1 light string on dark. */
  night: number;
}

interface Program {
  gl: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}
interface Mesh {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  count: number;
}

type Sheet = HTMLCanvasElement | OffscreenCanvas;

/** A square canvas, on the page or inside a worker. */
function blank(size: number): Sheet {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(size, size);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}
const context2d = (c: Sheet) => c.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;

const TEX = 1024;
const INK: RGB = [0.09, 0.125, 0.29];
const COTTON: RGB = [0.98, 0.97, 0.92];

export class Renderer {
  private gl: WebGL2RenderingContext;
  private programs: Record<"paper" | "spar" | "fringe" | "line", Program>;
  private paper!: Mesh;
  private spar!: Mesh;
  private fringe!: Mesh;
  private lineMesh: Mesh;
  private lineData = new Float32Array(6 * 6000);
  private lineCount = 0;
  private textures: [WebGLTexture, WebGLTexture];
  private fibres: Sheet | null = null;
  private sheet: Sheet;
  private sides = 0;
  private colors: [RGB, RGB, RGB, RGB] = [INK, INK, INK, INK];
  private mix = 1;
  private viewW = 1;
  private viewH = 1;

  constructor(private canvas: Sheet) {
    const gl = (canvas as HTMLCanvasElement).getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.programs = {
      paper: this.program(PAPER_VERT, PAPER_FRAG),
      spar: this.program(SPAR_VERT, SPAR_FRAG),
      fringe: this.program(FRINGE_VERT, FRINGE_FRAG),
      line: this.program(LINE_VERT, LINE_FRAG),
    };
    this.lineMesh = this.mesh(this.programs.line, this.lineData, [["aP", 2], ["aC", 4]], gl.DYNAMIC_DRAW);
    this.textures = [gl.createTexture(), gl.createTexture()];
    this.sheet = blank(TEX);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  private program(vs: string, fs: string): Program {
    const { gl } = this;
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type);
      if (!s) throw new Error("shader");
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    const u: Program["u"] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)?.name;
      if (name) u[name] = gl.getUniformLocation(p, name);
    }
    return { gl: p, u };
  }

  private mesh(p: Program, data: Float32Array, attrs: [string, number][], usage: number): Mesh {
    const { gl } = this;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const stride = attrs.reduce((n, [, size]) => n + size, 0);
    let offset = 0;
    for (const [name, size] of attrs) {
      const at = gl.getAttribLocation(p.gl, name);
      if (at >= 0) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
      }
      offset += size;
    }
    gl.bindVertexArray(null);
    return { vao, buffer, count: data.length / stride };
  }

  private free(m: Mesh | undefined) {
    if (!m) return;
    this.gl.deleteVertexArray(m.vao);
    this.gl.deleteBuffer(m.buffer);
  }

  private build(sides: number) {
    this.sides = sides;
    this.free(this.paper);
    this.free(this.spar);
    this.free(this.fringe);
    const { gl, programs } = this;

    const paper: number[] = [];
    const rows = 9;
    const cols = 6;
    for (let k = 0; k < sides; k++) {
      const a = tip(k, sides);
      const b = tip(k + 1, sides);
      const v = (i: number, j: number) => paper.push(...a, ...b, i / rows, j / cols, k);
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < cols; j++) {
          v(i, j); v(i + 1, j); v(i + 1, j + 1);
          v(i, j); v(i + 1, j + 1); v(i, j + 1);
        }
    }
    this.paper = this.mesh(programs.paper, new Float32Array(paper), [["aA", 2], ["aB", 2], ["aSTK", 3]], gl.STATIC_DRAW);

    const spar: number[] = [];
    for (let k = 0; k < sides / 2; k++) spar.push(-1, -1, k, 1, -1, k, 1, 1, k, -1, -1, k, 1, 1, k, -1, 1, k);
    this.spar = this.mesh(programs.spar, new Float32Array(spar), [["aXSK", 3]], gl.STATIC_DRAW);

    const fringe: number[] = [];
    const n = fringeCount(sides);
    for (let k = 0; k < sides; k++) {
      const [mx, my] = sectorPoint(k, sides, 1, 0.5);
      const l = Math.hypot(mx, my);
      const out: P2 = [mx / l, my / l + 0.18];
      for (let i = 0; i < n; i++) {
        const id = k * 40 + i;
        const p0 = sectorPoint(k, sides, 0.995, i / n + 0.012);
        const p1 = sectorPoint(k, sides, 0.995, (i + 1) / n - 0.012);
        const v = (p: P2, q: number) => fringe.push(...p, ...out, q, id, k);
        for (let j = 0; j < 3; j++) {
          const [q0, q1] = [j / 3, (j + 1) / 3];
          v(p0, q0); v(p1, q0); v(p1, q1);
          v(p0, q0); v(p1, q1); v(p0, q1);
        }
      }
    }
    this.fringe = this.mesh(programs.fringe, new Float32Array(fringe), [["aP", 2], ["aOut", 2], ["aQIK", 3]], gl.STATIC_DRAW);
  }

  /** Long random fibres, the thing that makes tissue paper look like tissue paper. */
  private grain(): Sheet {
    if (this.fibres) return this.fibres;
    const c = blank(TEX);
    const x = context2d(c);
    if (x) {
      x.fillStyle = "#808080";
      x.fillRect(0, 0, TEX, TEX);
      for (let i = 0; i < 1700; i++) {
        const px = hash(i) * TEX;
        const py = hash(i + 5000) * TEX;
        const a = hash(i + 9000) * Math.PI * 2;
        const len = 14 + hash(i + 700) * 52;
        x.strokeStyle = hash(i + 33) > 0.5 ? "rgba(255,255,255,.17)" : "rgba(0,0,0,.12)";
        x.lineWidth = 0.6 + hash(i + 77) * 1.1;
        x.beginPath();
        x.moveTo(px, py);
        x.quadraticCurveTo(
          px + Math.cos(a) * len * 0.5 + (hash(i + 1) - 0.5) * 22,
          py + Math.sin(a) * len * 0.5 + (hash(i + 2) - 0.5) * 22,
          px + Math.cos(a) * len,
          py + Math.sin(a) * len,
        );
        x.stroke();
      }
    }
    this.fibres = c;
    return c;
  }

  setDesign(design: Design, instant: boolean) {
    const { gl } = this;
    const { sides } = FRAME[design.size];
    const hex = designHex(design);
    const rebuilt = sides !== this.sides;
    if (rebuilt) this.build(sides);
    this.colors = [rgb(hex[0]), rgb(hex[1]), rgb(hex[2]), rgb(hex[3])];

    const x = context2d(this.sheet);
    if (!x) return;
    const h = TEX / 2;
    const scale = TEX / 2.04;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "source-over";
    x.fillStyle = hex[3];
    x.fillRect(0, 0, TEX, TEX);
    x.setTransform(scale, 0, 0, scale, h, h);
    x.lineJoin = "round";
    for (let k = 0; k < sides; k++) {
      for (const c of patternCuts(design.pattern, k, sides)) {
        x.beginPath();
        c.st.forEach(([s, t], i) => {
          const p = sectorPoint(k, sides, s, t);
          if (i) x.lineTo(p[0], p[1]);
          else x.moveTo(p[0], p[1]);
        });
        x.closePath();
        x.globalCompositeOperation = "source-over";
        x.fillStyle = hex[c.slot];
        x.fill();
        // The glued overlap: two sheets let less light through than one.
        x.globalCompositeOperation = "multiply";
        x.strokeStyle = "rgba(23,32,74,.17)";
        x.lineWidth = 0.017;
        x.stroke();
      }
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "overlay";
    x.drawImage(this.grain(), 0, 0);

    this.textures.reverse();
    gl.bindTexture(gl.TEXTURE_2D, this.textures[0]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.mix = instant || rebuilt ? 1 : 0;
  }

  resize(w: number, h: number, ratio: number) {
    this.viewW = w;
    this.viewH = h;
    const pw = Math.round(w * ratio);
    const ph = Math.round(h * ratio);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.gl.viewport(0, 0, pw, ph);
  }

  clear() {
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  /* ---- line batch ---- */

  private vertex(x: number, y: number, c: RGB, a: number) {
    const o = this.lineCount * 6;
    if (o + 6 > this.lineData.length) return;
    const d = this.lineData;
    d[o] = x; d[o + 1] = y; d[o + 2] = c[0]; d[o + 3] = c[1]; d[o + 4] = c[2]; d[o + 5] = a;
    this.lineCount++;
  }

  private segment(a: P2, b: P2, w0: number, w1: number, c: RGB, alpha: number) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l / 2;
    const ny = dx / l / 2;
    const p: [number, number][] = [
      [a[0] + nx * w0, a[1] + ny * w0],
      [b[0] + nx * w1, b[1] + ny * w1],
      [b[0] - nx * w1, b[1] - ny * w1],
      [a[0] - nx * w0, a[1] - ny * w0],
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const q = p[i];
      if (q) this.vertex(q[0], q[1], c, alpha);
    }
  }

  private thread(points: readonly P2[], width: number, c: RGB, alpha: number, upTo = 1, fade = 0, f?: Frame) {
    let left = 0;
    for (let i = 1; i < points.length; i++) left += dist(points[i - 1], points[i]);
    left *= upTo;
    for (let i = 1; i < points.length && left > 0; i++) {
      const a = points[i - 1];
      let b = points[i];
      if (!a || !b) continue;
      const l = dist(a, b);
      if (l > left) b = [a[0] + ((b[0] - a[0]) * left) / l, a[1] + ((b[1] - a[1]) * left) / l];
      const far = f && fade > 0 ? Math.max(0, 1 - Math.max(0, Math.hypot(b[0] - f.x, b[1] - f.y) / f.radius - 0.9) / 0.6) : 1;
      this.segment(a, b, width, width, c, alpha * (1 - fade + fade * far));
      left -= l;
    }
  }

  private flush() {
    if (!this.lineCount) return;
    const { gl } = this;
    const p = this.programs.line;
    gl.useProgram(p.gl);
    gl.uniform2f(p.u["uView"] ?? null, this.viewW, this.viewH);
    gl.bindVertexArray(this.lineMesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineMesh.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lineData.subarray(0, this.lineCount * 6));
    gl.drawArrays(gl.TRIANGLES, 0, this.lineCount);
    this.lineCount = 0;
  }

  /* ---- frame ---- */

  private use(p: Program, f: Frame) {
    const { gl } = this;
    gl.useProgram(p.gl);
    gl.uniform2f(p.u["uView"] ?? null, this.viewW, this.viewH);
    gl.uniform2f(p.u["uCenter"] ?? null, f.x, f.y);
    gl.uniform1f(p.u["uRadius"] ?? null, f.radius);
    gl.uniformMatrix3fv(p.u["uRot"] ?? null, true, f.rot);
    gl.uniform1f(p.u["uSides"] ?? null, this.sides);
    gl.uniform1f(p.u["uTime"] ?? null, f.time);
  }

  /** Point of the kite, in pixels. */
  at(f: Frame, x: number, y: number, z = 0): P2 {
    const p = project(f.rot, x, y, z);
    return [f.x + p[0] * f.radius, f.y + p[1] * f.radius];
  }

  private drawTail(f: Frame) {
    const { tail } = f;
    const last = Math.max(1, Math.round((tail.length - 1) * f.tailShow));
    const alpha = f.focus[3];
    if (f.tailShow <= 0.01 || alpha <= 0.01) return;
    const border = this.colors[3];
    const shade: RGB = [border[0] * 0.74, border[1] * 0.74, border[2] * 0.74];
    // The ribbon twists as it trails: width and side follow the turn.
    const width = (u: number) => {
      const turn = Math.cos(u * 16 - f.time * 2.1);
      return [f.radius * 0.055 * (1 - u * 0.4) * (0.3 + 0.7 * Math.abs(turn)), turn] as const;
    };
    const CUTS = 3;
    let from = tail[0];
    let [w0] = width(0);
    for (let i = 1; i <= last; i++) {
      for (let c = 1; c <= CUTS; c++) {
        const to = curve(tail[i - 2] ?? tail[i - 1], tail[i - 1], tail[i], tail[i + 1] ?? tail[i], c / CUTS);
        const [w1, turn] = width((i - 1 + c / CUTS) / tail.length);
        if (from) this.segment(from, to, w0, w1, turn > 0 ? border : shade, alpha);
        from = to;
        w0 = w1;
      }
    }
    // A short tail carries fewer bows, not a crowd of them.
    const length = (dist(tail[0], tail[1]) * tail.length) / f.radius;
    const every = length < 1.3 ? BOW_EVERY * 2 : BOW_EVERY;
    for (let i = every; i <= last; i += every) {
      const a = tail[i - 1];
      const b = tail[i];
      if (!a || !b) continue;
      const wobble = Math.sin(f.time * 4 + i) * 0.18;
      const pts = bow(b, Math.atan2(b[1] - a[1], b[0] - a[0]) + wobble, f.radius * (0.14 - i * 0.0018));
      const c = this.colors[(i / every) % 2 === 0 ? 1 : 0];
      const dim: RGB = [c[0] * 0.86, c[1] * 0.86, c[2] * 0.86];
      pts.forEach((p, j) => this.vertex(p[0], p[1], j < 3 ? c : dim, alpha));
    }
  }

  draw(f: Frame) {
    const { gl, programs } = this;
    this.mix = Math.min(1, this.mix + 0.09);
    this.clear();
    const lift = f.explode;
    const unit = Math.max(1, f.radius / 300);

    this.drawTail(f);
    this.flush();

    if (f.spars > 0.01) {
      const p = programs.spar;
      this.use(p, f);
      gl.uniform1f(p.u["uFan"] ?? null, f.fan);
      gl.uniform1f(p.u["uLift"] ?? null, LIFT.spars * lift - 0.012);
      gl.uniform1f(p.u["uShow"] ?? null, f.spars);
      gl.uniform1f(p.u["uOpacity"] ?? null, f.focus[1]);
      gl.bindVertexArray(this.spar.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.spar.count);
    }

    if (f.outline > 0.01 && f.focus[2] > 0.01) {
      const z = LIFT.outline * lift;
      const edge = Array.from({ length: this.sides + 1 }, (_, k): P2 => {
        const [x, y] = tip(k, this.sides);
        return this.at(f, x, y, z);
      });
      const c = mixRgb(INK, COTTON, f.night);
      this.thread(edge, 1.7 * unit * (1 + lift * 0.5), c, f.focus[2], f.outline);
      this.flush();
    }

    if (f.fringe > 0.01) {
      const p = programs.fringe;
      this.use(p, f);
      gl.uniform1f(p.u["uLift"] ?? null, LIFT.paper * lift);
      gl.uniform1f(p.u["uFringe"] ?? null, f.fringe);
      gl.uniform1f(p.u["uRipple"] ?? null, f.ripple);
      gl.uniform2f(p.u["uFlow"] ?? null, f.flow[0], f.flow[1]);
      gl.uniform3f(p.u["uInk"] ?? null, ...this.colors[3]);
      gl.uniform1f(p.u["uOpacity"] ?? null, f.focus[0]);
      gl.bindVertexArray(this.fringe.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.fringe.count);
    }

    if (f.paper > 0.01) {
      const p = programs.paper;
      this.use(p, f);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[0]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.mix < 1 ? this.textures[1] : this.textures[0]);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(p.u["uTex"] ?? null, 0);
      gl.uniform1i(p.u["uPrev"] ?? null, 1);
      gl.uniform1f(p.u["uMix"] ?? null, this.mix);
      gl.uniform1f(p.u["uBillow"] ?? null, f.billow);
      gl.uniform1f(p.u["uRipple"] ?? null, f.ripple);
      gl.uniform1f(p.u["uLift"] ?? null, LIFT.paper * lift);
      gl.uniform1f(p.u["uPaper"] ?? null, f.paper);
      gl.uniform1f(p.u["uApart"] ?? null, lift);
      gl.uniform1f(p.u["uSpars"] ?? null, f.focus[1] * f.spars);
      gl.uniform1f(p.u["uOpacity"] ?? null, f.focus[0]);
      gl.bindVertexArray(this.paper.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.paper.count);
    }

    const c = mixRgb(INK, COTTON, f.night);
    if (f.bridle > 0.01 && f.focus[2] > 0.01) {
      const knot = this.at(f, 0, 0.02, 0.42 + lift * 0.55);
      const half = this.sides / 2;
      for (const k of [0, Math.round(this.sides / 3), Math.round((this.sides * 2) / 3), half]) {
        const [x, y] = tip(k, this.sides);
        const from = this.at(f, x * 0.52, y * 0.52, LIFT.paper * lift + 0.01);
        this.thread([from, knot], 1.3 * unit, c, f.focus[2] * 0.85, f.bridle);
      }
      const dot = 3 * unit * f.bridle;
      this.segment([knot[0] - dot, knot[1]], [knot[0] + dot, knot[1]], dot * 2, dot * 2, c, f.focus[2]);
    }
    if (f.lineShow > 0.01) this.thread(f.line, 1.5 * Math.min(unit, 1.4), c, f.focus[2] * 0.92, f.lineShow, f.lineFade, f);
    this.flush();
    return this.mix < 1;
  }

  /** Where the flying line ties on. */
  knot(f: Frame): P2 {
    return this.at(f, 0, 0.02, 0.42);
  }

  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

/** Catmull-Rom through the tail's masses. */
function curve(a: P2 | undefined, b: P2 | undefined, c: P2 | undefined, d: P2 | undefined, t: number): P2 {
  if (!a || !b || !c || !d) return c ?? b ?? [0, 0];
  const f = (i: 0 | 1) =>
    0.5 *
    (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t);
  return [f(0), f(1)];
}

const mixRgb = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const dist = (a: P2 | undefined, b: P2 | undefined) => (a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0);
