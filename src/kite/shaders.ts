const VIEW = `#version 300 es
precision highp float;
uniform vec2 uView, uCenter;
uniform float uRadius;
uniform mat3 uRot;
vec4 place(vec3 p) {
  vec3 q = uRot * p;
  vec2 s = uCenter + q.xy * (5.2 / (5.2 - q.z)) * uRadius;
  return vec4(s.x / uView.x * 2. - 1., 1. - s.y / uView.y * 2., 0., 1.);
}
`;
const FRAG = `#version 300 es
precision highp float;
out vec4 color;
`;

/**
 * Paper. Billow and ripple happen in the vertex shader; the slope they create
 * decides how much sunlight comes through each point of the sheet.
 */
export const PAPER_VERT = `${VIEW}
in vec2 aA; in vec2 aB; in vec3 aSTK;
uniform float uTime, uBillow, uRipple, uLift, uPaper, uSides;
out vec2 vLocal; out vec2 vSlope; out float vAlpha;
float sag(float s, float t) {
  float across = 4. * t * (1. - t);
  float b = -uBillow * across * s * (1.08 - s) * 2.1;
  float r = sin(s * 8. - uTime * 5.2 + aSTK.z * 2.1) * .5 + sin(s * 15. + t * 5. - uTime * 8.7 + aSTK.z) * .25;
  return b + r * uRipple * across * s;
}
void main() {
  float s = aSTK.x, t = aSTK.y;
  vec2 rib = mix(aA, aB, t);
  vec2 p = rib * s;
  float z = sag(s, t);
  float e = .02;
  float ds = (sag(s + e, t) - sag(s - e, t)) / (2. * e);
  float dt = (sag(s, t + e) - sag(s, t - e)) / (2. * e);
  vec2 along = normalize(rib), side = normalize(aB - aA);
  vSlope = along * ds + side * dt * 1.2;
  float laid = clamp((uPaper * (uSides + 2.) - aSTK.z) / 3., 0., 1.);
  laid = laid * laid * (3. - 2. * laid);
  vAlpha = smoothstep(0., .45, laid);
  vLocal = p;
  gl_Position = place(vec3(p, z + uLift + (1. - laid) * .8));
}`;

export const PAPER_FRAG = `${FRAG}
in vec2 vLocal; in vec2 vSlope; in float vAlpha;
uniform sampler2D uTex, uPrev;
uniform float uMix, uOpacity, uSides, uApart, uSpars;
void main() {
  vec2 uv = vLocal / 2.04 + .5;
  vec3 paper = mix(texture(uPrev, uv).rgb, texture(uTex, uv).rgb, uMix);
  float r = length(vLocal);
  float light = 1.0 + dot(vSlope, vec2(-.42, -.62)) * .62;
  light += .13 * smoothstep(1., 0., length(vLocal - vec2(-.24, -.38)));
  vec3 c = paper * min(light, 1.14);
  c = mix(c, vec3(1., .985, .93), clamp(light - 1., 0., .5) * .55);
  float step_ = 6.2831853 / uSides;
  float a = mod(atan(vLocal.x, -vLocal.y) + step_ * .5, step_) - step_ * .5;
  float rib = abs(sin(a)) * r;
  float blur = .014 + uApart * .07;
  float shade = (1. - smoothstep(.007, .012 + blur, rib)) * .36 * (1. - uApart * .75) * uSpars;
  float bridge = smoothstep(.07, .0, r) * .25 * uSpars;
  c *= 1. - max(shade, bridge) * vec3(.82, .92, 1.);
  float alpha = vAlpha * uOpacity * .91;
  color = vec4(c * alpha, alpha);
}`;

export const SPAR_VERT = `${VIEW}
in vec3 aXSK;
uniform float uFan, uLift, uSides, uShow;
out vec2 vP; out float vA;
void main() {
  float k = aXSK.z, n = uSides * .5;
  float open = k * 3.14159265 / n - 1.57079633;
  float shut = -1.57079633 + (k - (n - 1.) * .5) * .012;
  float a = mix(shut, open, uFan);
  vec2 d = vec2(cos(a), sin(a)), side = vec2(-d.y, d.x);
  float off = (k - (n - 1.) * .5) * .062 * (1. - uFan);
  float w = .0155 * (1. - .22 * abs(aXSK.x)) * (1. + .7 * smoothstep(0., .5, abs(uLift)));
  vP = vec2(aXSK.x, aXSK.y);
  float drop = 1. - clamp(uShow * n - k * .6, 0., 1.);
  vA = 1. - drop;
  gl_Position = place(vec3(d * aXSK.x * 1.03 + side * (off + aXSK.y * w), uLift + k * .012 + drop * .6));
}`;

export const SPAR_FRAG = `${FRAG}
in vec2 vP; in float vA;
uniform float uOpacity;
void main() {
  float round_ = sqrt(max(0., 1. - vP.y * vP.y));
  vec3 c = mix(vec3(.48, .31, .10), vec3(.93, .76, .42), round_ * (.72 + .28 * vP.y * -1.));
  float n = abs(fract(vP.x * 2.6 + .37) - .5);
  c *= 1. - .42 * smoothstep(.030, .012, n);
  c += .16 * smoothstep(.022, .0, abs(n - .045)) * round_;
  float wrap = step(.965, abs(vP.x)) * step(abs(vP.x), .992);
  c = mix(c, vec3(.96, .95, .9) * (.7 + .3 * round_) * (.8 + .2 * step(.5, fract(abs(vP.x) * 260.))), wrap);
  float a = vA * uOpacity;
  color = vec4(c * a, a);
}`;

export const FRINGE_VERT = `${VIEW}
in vec2 aP; in vec2 aOut; in vec3 aQIK;
uniform float uTime, uLift, uFringe, uRipple, uSides, uPaper;
uniform vec2 uFlow;
out float vShade; out float vA;
void main() {
  float q = aQIK.x, id = aQIK.y;
  float h = fract(sin(id * 127.1 + 11.7) * 43758.5453);
  float len = (.105 + .04 * h) * uFringe;
  float bend = q * q;
  vec2 sway = vec2(sin(uTime * (5. + h * 3.) + id * 1.7), cos(uTime * 4.3 + id * 2.1)) * (.012 + uRipple * .5);
  vec2 p = aP + aOut * len * q + (uFlow + sway) * bend * uFringe;
  float curl = sin(uTime * 6. + id * .9 + q * 2.) * uRipple * .8;
  vShade = .90 + .12 * h - bend * .10 + curl * .6 * q;
  vA = step(.02, uFringe) * smoothstep(0., .3, uFringe);
  gl_Position = place(vec3(p, uLift - .01 + curl * q));
}`;

export const FRINGE_FRAG = `${FRAG}
in float vShade; in float vA;
uniform vec3 uInk; uniform float uOpacity;
void main() {
  float a = vA * uOpacity * .93;
  color = vec4(uInk * vShade * a, a);
}`;

/** String, bridle, outline and tail arrive already projected to pixels. */
export const LINE_VERT = `#version 300 es
precision highp float;
in vec2 aP; in vec4 aC;
uniform vec2 uView;
out vec4 vC;
void main() {
  vC = aC;
  gl_Position = vec4(aP.x / uView.x * 2. - 1., 1. - aP.y / uView.y * 2., 0., 1.);
}`;
export const LINE_FRAG = `${FRAG}
in vec4 vC;
void main() { color = vec4(vC.rgb * vC.a, vC.a); }`;
