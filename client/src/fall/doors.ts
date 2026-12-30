/** 65,535 doors, one for every port, laid out the way a sunflower packs its seeds: port 1 in the middle, 65535 at the rim. */
import type { GL, Program } from './gl';

export const PORTS = 65535;
/** From the lab audit's Nessus report. */
export const OPEN = [21, 23, 53, 443, 3632];
const GOLD = 0.3819660112501051;
export const doorAt = (port: number, c: number): [number, number] => {
  const a = ((port * GOLD) % 1) * Math.PI * 2;
  const r = c * Math.sqrt(port);
  return [Math.cos(a) * r, Math.sin(a) * r];
};
/** The door nearest a point: only a few rings of ports can be that far out. */
export function doorNear(x: number, y: number, c: number): number {
  const m = (x * x + y * y) / (c * c);
  const spread = Math.max(40, Math.sqrt(m) * 5);
  let [best, d] = [0, Infinity];
  for (let i = Math.max(1, Math.floor(m - spread)); i <= Math.min(PORTS, m + spread); i += 1) {
    const [a, b] = doorAt(i, c);
    const e = (a - x) ** 2 + (b - y) ** 2;
    if (e < d) [best, d] = [i, e];
  }
  return d < (c * 1.8) ** 2 ? best : 0;
}

const PLACE = /* glsl */ `
uniform vec4 uAt; // middle, depth, spacing
vec2 seed(int i){
  // the angle is worked out in two parts, or the far doors would drift
  float hi = float(i >> 8), lo = float(i & 255), t = fract(hi * .7832988800268) + fract(lo * .3819660112501);
  float a = fract(t) * 6.28318530718; return vec2(cos(a), sin(a));
}`;
export const DOOR_VERT = /* glsl */ `${PLACE}
uniform vec4 uTouch; // finger on the plane, reach, on
uniform vec2 uWave; // how far out the scan is, how wide
uniform float uDot; // px across while they are too small to need corners, else 0
out vec2 vQ; out vec3 vP; flat out vec4 vI; flat out int vPort;
void main(){
  int port = (uDot > 0. ? gl_VertexID : gl_InstanceID) + 1; vec2 d = seed(port); float c = uAt.w, r = c * sqrt(float(port));
  vec2 k = uDot > 0. ? vec2(0.) : vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., home = d * r;
  bool open = port == 21 || port == 23 || port == 53 || port == 443 || port == 3632;
  float near = uTouch.w * (1. - smoothstep(0., uTouch.z, length(home - uTouch.xy)));
  float wave = exp(-pow((r - uWave.x) / uWave.y, 2.));
  vP = vec3(uAt.xy + home + k * vec2(.66, .84) * c * (1. + near * .12), uAt.z + near * c * 2.);
  vQ = k; vI = vec4(near, wave, hash(float(port) + .5), open ? 1. : 0.); vPort = port;
  gl_Position = project(vP); gl_PointSize = uDot * (1. + near * .12);
  if (port == 21) gl_Position = vec4(2., 2., 2., 1.);
}`;
export const DOOR_FRAG = /* glsl */ `
in vec2 vQ; in vec3 vP; flat in vec4 vI; flat in int vPort;
uniform sampler2D uDigits; uniform vec4 uAt; uniform float uDot;
out vec4 o;
void main(){
  vec2 q = vQ; float px = fwidth(vQ.y);
  if (uDot > 0.) { q = (gl_PointCoord * 2. - 1.) * vec2(1.2727, -1.); px = 2. / uDot; if (abs(q.x) > 1.) discard; }
  float near = smoothstep(.55, .1, px);
  float e = min(1. - abs(q.x), 1. - abs(q.y));
  float h = vI.z, r = length(vP.xy - uAt.xy);
  vec3 sky = F[7].rgb;
  // sheen runs over the spiral as you move
  vec2 dir = normalize(vP.xy - uAt.xy + 1e-4);
  float sheen = pow(.5 + .5 * sin(dot(dir, vec2(.7, .7)) * 3.1 + r * 1.7 - TIME * .35 + h * .9), 5.);
  vec3 c = vec3(.026 + .034 * h) * (1. + sheen * 3.2) + sky * .012;
  // a leaf set in a frame: lit from above, dark along the bottom, with a panel pressed into it
  float up = smoothstep(.0, .10 + px, 1. - q.y), low = smoothstep(.0, .12 + px, 1. + q.y);
  float inner = smoothstep(.17, .17 + .05 + px, e);
  vec3 leaf = c * (1.25 - .5 * (q.y * -.5 + .5)) * mix(.62, 1., low) + sky * .07 * (1. - up);
  leaf = mix(leaf * 1.35, leaf * mix(.72, 1., smoothstep(1., -.6, q.y)), inner);
  c = mix(c, leaf, near);
  float lit = max(vI.w, vI.x * .85);
  c = mix(c, vI.w > .5 ? MINT * 1.05 : BONE * .62, lit * mix(1., smoothstep(0., .1 + px, e), near));
  // every door has its number on it
  if (px < .2) {
    int n = vPort, len = n > 9999 ? 5 : n > 999 ? 4 : n > 99 ? 3 : n > 9 ? 2 : 1;
    float high = min(1.02 / (float(len) * .667), .82);
    vec2 g = vec2(q.x * .66 / (.667 * high) + float(len) * .5, .5 - q.y * .84 / high);
    if (g.x > 0. && g.x < float(len) && g.y > 0. && g.y < 1.) {
      int at = int(g.x), div = 1;
      for (int i = 0; i < len - 1 - at; i++) div *= 10;
      float a = textureGrad(uDigits, vec2((float((n / div) % 10) + clamp(fract(g.x), .02, .98)) / 10., g.y), dFdx(g) * vec2(.1, 1.), dFdy(g) * vec2(.1, 1.)).r;
      c = mix(c, mix(BONE * .34, INK, step(.4, lit)), a * smoothstep(.2, .09, px));
    }
  }
  c += MINT * vI.y * (.05 + .30 * (1. - near)) * (1. - lit);
  vec3 t = TORCH.xyz - vP; float d = length(t); c += BONE * TORCH.w * .05 / (1. + d * d * 2.);
  o = show(fog(c, vP.z));
}`;
/** What the doors are set in, with a hole where the way in is. */
export const BASE_VERT = /* glsl */ `
uniform vec4 uAt; uniform vec2 uHalf; out vec3 vP;
void main(){ vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vP = vec3(k * uHalf, uAt.z - uAt.w * .6); gl_Position = project(vP); }`;
export const BASE_FRAG = /* glsl */ `${PLACE}
in vec3 vP; out vec4 o;
void main(){
  vec2 q = (vP.xy - uAt.xy - seed(21) * uAt.w * sqrt(21.)) / uAt.w / vec2(.66, .84);
  float e = max(abs(q.x), abs(q.y));
  if (e < 1.) discard;
  float r = length(vP.xy - uAt.xy);
  vec3 c = vec3(.003) + MINT * (.018 * exp(-r * r * .4) + .008);
  c += MINT * 1.4 * exp(-(e - 1.) * 2.2);
  o = show(fog(c, vP.z));
}`;
/** Light standing in the open doors. */
export const BEAM_VERT = /* glsl */ `${PLACE}
uniform float uBeam; out vec2 vQ; flat out float vK;
const int P[5] = int[5](21, 23, 53, 443, 3632);
void main(){
  int i = gl_InstanceID; vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec3 p = vec3(uAt.xy + seed(P[i]) * uAt.w * sqrt(float(P[i])), uAt.z + uAt.w);
  vec4 a = project(p); float s = max(uAt.w * 7. / max(a.w, .02), .085) * uBeam;
  a.xy += k * min(s, .8) / (VIEW * .5) * a.w; vQ = k; vK = i == 0 ? 1. : .8; gl_Position = a;
}`;
export const BEAM_FRAG = /* glsl */ `
in vec2 vQ; flat in float vK; out vec4 o;
void main(){ float d = dot(vQ, vQ); if (d > 1.) discard; float a = pow(1. - d, 3.); o = vec4(MINT * a * .5 * vK + vec3(.5) * pow(a, 6.) * vK, 0.); }`;

export class Doors {
  private bare: WebGLVertexArrayObject;
  private digits: WebGLTexture;
  constructor(private gl: GL, private door: Program, private base: Program, private beam: Program) {
    this.bare = gl.createVertexArray()!;
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 96;
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff';
    x.font = '700 92px "Host Grotesk Variable", Arial';
    x.textAlign = 'center';
    for (let i = 0; i < 10; i += 1) x.fillText(String(i), i * 64 + 32, 80, 60);
    this.digits = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.digits);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  }
  draw(at: [number, number, number, number], half: [number, number], reach: number, touch: [number, number, number, number], wave: [number, number], px: number) {
    const { gl, door, base } = this;
    gl.bindVertexArray(this.bare);
    gl.useProgram(base.p);
    gl.uniform4fv(base.u.uAt, at);
    gl.uniform2fv(base.u.uHalf, half);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (px < 0.8) return; // from this far up a door is smaller than a pixel
    gl.useProgram(door.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.digits);
    gl.uniform1i(door.u.uDigits, 0);
    gl.uniform4fv(door.u.uAt, at);
    gl.uniform4fv(door.u.uTouch, touch);
    gl.uniform2fv(door.u.uWave, wave);
    // close up, only the middle of the spiral is on screen
    const n = Math.min(PORTS, Math.ceil((reach / at[3]) ** 2) + 60);
    gl.uniform1f(door.u.uDot, px < 13 ? px : 0);
    if (px < 13) gl.drawArrays(gl.POINTS, 0, n);
    else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  drawBeams(at: [number, number, number, number], strength: number) {
    const { gl, beam } = this;
    gl.useProgram(beam.p);
    gl.uniform4fv(beam.u.uAt, at);
    gl.uniform1f(beam.u.uBeam, strength);
    gl.bindVertexArray(this.bare);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 5);
  }
}
