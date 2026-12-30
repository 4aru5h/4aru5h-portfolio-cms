/** Carapace: a shell across the shaft. Weak plates come off when they are hit, until they have been fixed; then nothing gets through. */
import { attribute, buffer, type GL, type Program } from './gl';
import { prism, shell as shape } from './plates';

export const HITS = 6;
export const WEAK = 15;
const TURN = /* glsl */ `
vec4 qmul(vec4 a, vec4 b){ return vec4(a.w*b.xyz + b.w*a.xyz + cross(a.xyz, b.xyz), a.w*b.w - dot(a.xyz, b.xyz)); }
vec3 qrot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 aa(vec3 axis, float a){ return vec4(normalize(axis) * sin(a * .5), cos(a * .5)); }`;

export const SHELL_VERT = /* glsl */ `${TURN}
layout(location=0) in vec3 p; layout(location=1) in vec4 ne;
layout(location=2) in vec4 aP; layout(location=3) in vec4 aQ; layout(location=4) in vec4 aX; layout(location=5) in vec4 S;
uniform vec4 uAt, uTurn;       // centre, radius | how it lies
uniform vec4 uDo;              // scan line, fixed, guard, open
uniform float uOff[${WEAK}];
uniform vec4 uHit[${HITS}];    // where on the shell, age, whether it bounced
uniform float uUnder;
out vec3 vN, vP; out float vE, vUp; flat out vec4 vI;
void main(){
  vec3 c = aP.xyz; vec4 q = aQ; float s = aP.w, th = aX.y;
  vec3 n = qrot(q, vec3(0., 0., 1.));
  float weak = step(.5, aX.x), off = 0., seen = step(uDo.x, c.y), mint = 0.;
  if (weak > .5) off = uOff[int(aX.w + .5)];
  // found: it stands proud and lights up. fixed: it is seated again
  float found = seen * weak * (1. - uDo.y);
  c += n * found * (.05 + .015 * sin(TIME * 3. + S.x * 9.)) * (1. - off);
  mint = found;
  float line = exp(-pow((c.y - uDo.x) * 9., 2.)) * step(-1.6, uDo.x) * step(uDo.x, 1.6);
  c += n * line * .07; mint = max(mint, line * .8);
  // a blow runs through the plates around it
  float wave = 0.;
  for (int i = 0; i < ${HITS}; i++) {
    vec4 h = uHit[i];
    if (h.z < 0. || h.z > 1.6) continue;
    float d = length(c.xy - h.xy), w = exp(-pow((d - h.z * 1.5) * 6., 2.)) * exp(-h.z * 2.6) + exp(-d * d * 26.) * exp(-h.z * 7.);
    c -= n * w * .13 * (h.w > .5 ? .7 : 1.); wave += w * (h.w > .5 ? 1. : .25);
    q = qmul(aa(cross(n, vec3(c.xy - h.xy, .01)) + 1e-4, w * .5), q);
  }
  mint = max(mint, min(1., wave * 1.2) * uDo.y);
  // it opens from the middle, for whoever is allowed in
  float rho = length(c.xy / vec2(1., 1.18)), b = .86;
  if (uDo.w > .001 && rho < b) {
    float a = uDo.w * .74, r1 = a + rho * (b - a) / b, f = 1. - rho / b;
    vec2 dir = rho > .001 ? c.xy / rho : vec2(1., 0.);
    c.xy = dir * r1; c.z += uDo.w * f * .22;
    q = qmul(aa(vec3(-dir.y, dir.x, 0.), f * uDo.w * 1.25), q);
  }
  if (off > 0.) {
    vec2 dir = normalize(c.xy + (S.xy - .5) * .5);
    c += n * sin(min(off * 2.4, 1.) * 1.57) * .34 + vec3(dir * off * 1.5, -6. * off * off * off);
    q = qmul(aa(S.xyz - .5, off * (6. + 7. * S.y)), q);
    s *= 1. - smoothstep(.8, 1., off);
  }
  if (uUnder > .5) { c = aP.xyz - n * (th + .16 * s); if (uDo.w > .001 && rho < b) s *= 1. - smoothstep(.0, .12, uDo.w); s = aP.w * 1.05 * (uDo.w > .001 && rho < b ? 1. - smoothstep(.0, .1, uDo.w) : 1.); th = .01; q = aQ; }
  float up = p.z > 0. ? th - (1. - p.z) * s * .42 : -th;
  vec3 at = c + qrot(q, vec3(p.xy * s, up));
  vP = uAt.xyz + qrot(uTurn, at) * uAt.w;
  vN = qrot(uTurn, qrot(q, normalize(ne.xyz)));
  vE = ne.w; vUp = clamp((up + th) / max(s * 1.1, .001), 0., 1.);
  vI = vec4(mint, off, S.w, weak * seen * (1. - uDo.y));
  gl_Position = project(vP);
  if (s < .004) gl_Position = vec4(2., 2., 2., 1.);
}`;

export const SHELL_FRAG = /* glsl */ `
in vec3 vN, vP; in float vE, vUp; flat in vec4 vI;
uniform float uUnder;
out vec4 o;
void main(){
  int k = zone(vP.z);
  if (uUnder > .5) { o = show(fog(MINT * (.62 + .3 * sin(TIME * 1.3 + vP.y * 2.) * .3) * mix(1.15, 1., vE), vP.z)); return; }
  vec3 N = normalize(vN), V = normalize(CAM - vP), R = reflect(-V, N);
  vec3 L = normalize(vec3(-.45, .62, .8));
  float d = max(dot(N, L), 0.), s = dot(R, L), window = smoothstep(.945, .975, s) + pow(max(s, 0.), 22.) * .20, strip = smoothstep(.09, .05, abs(R.x - .34 + R.y * .12)) * smoothstep(-.5, .5, R.y);
  float rim = pow(1. - max(dot(N, V), 0.), 2.4);
  float edge = smoothstep(.8, .9, vE) * smoothstep(1.01, .93, vE);
  vec3 sky = F[k + 2].rgb;
  vec3 c = sky * (.018 + .05 * d + window * 1.5 + strip * .34 + edge * .055 + rim * .05);
  c += F[k + 3].rgb * (rim * .16 + max(-N.z, 0.) * .7);
  // mint light climbs out of the seams
  c += MINT * pow(1. - vUp, 2.4) * smoothstep(.93, 1., vE) * .8;
  c = mix(c, MINT * (.62 + .5 * d) + BONE * window * .3, smoothstep(0., .7, vI.x));
  vec3 t = TORCH.xyz - vP; float q = length(t);
  c += BONE * TORCH.w * (pow(max(dot(R, t / q), 0.), 24.) * .8 + max(dot(N, t / q), 0.) * .05) / (1. + q * q * .5);
  c += FLASH * MINT * .1;
  o = show(fog(c, vP.z));
}`;

/** Bots: streaks that dive at the shell. Whatever lands on a sound plate is thrown off. */
export const BOTS = 260;
export const BOT_VERT = /* glsl */ `
uniform vec4 uAt; uniform float uMany, uShut, uKeep;
out float vA, vX;
vec3 path(float id, vec3 goal, float t){
  float a = hash(id) * 6.28318, r = 1.5 + 1.2 * hash(id + 31.);
  vec3 from = vec3(cos(a) * r, sin(a) * r * 1.5, 1.6 + 2. * hash(id + 57.)), dir = normalize(goal - from), side = normalize(cross(dir, vec3(0., 0., 1.)));
  float u = min(t / .74, 1.), v = max(t - .74, 0.) / .26;
  vec3 p = mix(from, goal, u * u * (1.5 - .5 * u)) + side * sin(u * 3.14159) * (hash(id + 83.) - .5) * .9;
  vec3 n = normalize(goal * vec3(1., 1., 2.));
  return uAt.xyz + (v > 0. ? mix(goal * (1. - v * .5), goal + reflect(dir, n) * v * 1.4, step(hash(id + 3.), uShut)) : p) * uAt.w;
}
void main(){
  float id = float(gl_VertexID / 6); int k = gl_VertexID % 6;
  float end = (k == 1 || k == 2 || k == 4) ? 1. : 0., side = (k == 2 || k == 4 || k == 5) ? 1. : -1.;
  float a = hash(id + 5.) * 6.28318, rr = sqrt(hash(id + 7.)) * .9;
  vec3 goal = vec3(cos(a) * rr, sin(a) * rr * 1.18,   .56 * sqrt(max(0., 1. - rr * rr))) * (1. + uKeep * .42);
  float t = fract(TIME * (.13 + .13 * hash(id + 3.)) + hash(id + 19.));
  vec4 s1 = project(path(id, goal, t)), s0 = project(path(id, goal, max(0., t - .03 - .03 * hash(id + 23.)))), s = mix(s0, s1, end);
  vec2 d = (s1.xy / s1.w - s0.xy / s0.w) * VIEW; d = length(d) > 1e-4 ? normalize(d) : vec2(1., 0.);
  s.xy += vec2(-d.y, d.x) * side * (.007 + .012 * hash(id + 41.)) * mix(.3, 1., end) / (VIEW * .5) * min(s.w, 1.2);
  gl_Position = id < uMany * ${BOTS}. && s0.w > .05 && s1.w > .05 ? s : vec4(2., 2., 2., 1.);
  vX = end; vA = smoothstep(0., .12, t) * (1. - smoothstep(.82, 1., t));
}`;
export const BOT_FRAG = /* glsl */ `
in float vA, vX; out vec4 o;
void main(){ o = vec4(mix(MINT, BONE, .55) * vA * vX * vX * .8, 0.); }`;

/** What you throw at it. */
export const SHOTS = 6;
export const SHOT_VERT = /* glsl */ `
uniform vec4 uFrom[${SHOTS}], uTo[${SHOTS}]; // place, progress | place, bounce
out float vX, vS;
vec3 at(int i, float t){
  vec3 a = uFrom[i].xyz, b = uTo[i].xyz;
  if (t <= 1.) return mix(a, b, t * t);
  float v = t - 1.; return uTo[i].w > .5 ? b + vec3((b.xy - vec2(0., .1)) * 1.6 + vec2(.2, .3), 2.6) * v : b - vec3(0., 0., 5.) * v;
}
void main(){
  int i = gl_VertexID / 6, k = gl_VertexID % 6; float t = uFrom[i].w;
  float end = (k == 1 || k == 2 || k == 4) ? 1. : 0., side = (k == 2 || k == 4 || k == 5) ? 1. : -1.;
  vec4 s1 = project(at(i, t)), s0 = project(at(i, max(0., t - .28))), s = mix(s0, s1, end);
  vec2 d = (s1.xy / s1.w - s0.xy / s0.w) * VIEW; d = length(d) > 1e-4 ? normalize(d) : vec2(0., 1.);
  s.xy += vec2(-d.y, d.x) * side * .034 * mix(.15, 1., end) / (VIEW * .5) * min(s.w, 1.);
  gl_Position = t < 0. || t > 1.9 || s0.w < .03 || s1.w < .03 ? vec4(2., 2., 2., 1.) : s;
  vX = end * (1. - smoothstep(1.3, 1.9, t)); vS = side;
}`;
export const SHOT_FRAG = /* glsl */ `
in float vX, vS; out vec4 o; void main(){ float a = vX * vX * (1. - vS * vS * .7); o = vec4(mix(MINT, vec3(1.), .5) * a * 1.4, 0.); }`;

export class Shell {
  readonly n: number;
  private vao: WebGLVertexArrayObject;
  private verts: number;
  /** Weak plates: where they sit on the shell. */
  readonly weak: { x: number; y: number; z: number; off: number; to: number }[] = [];
  readonly hits = new Float32Array(HITS * 4).fill(-1);
  private bare: WebGLVertexArrayObject;
  private off = new Float32Array(WEAK);

  constructor(private gl: GL, private body: Program, private bots: Program, private shots: Program, small: boolean) {
    this.n = small ? 372 : 654;
    const s = shape(this.n, WEAK);
    const mesh = prism();
    this.verts = mesh.length / 7;
    this.vao = gl.createVertexArray()!;
    this.bare = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    buffer(gl, mesh);
    attribute(gl, 0, 3, gl.FLOAT, 28, 0);
    attribute(gl, 1, 4, gl.FLOAT, 28, 12);
    buffer(gl, s.data);
    for (let i = 0; i < 3; i += 1) attribute(gl, 2 + i, 4, gl.FLOAT, 48, i * 16, 1);
    let seed = 9;
    buffer(gl, Float32Array.from({ length: this.n * 4 }, () => (seed = (seed * 48271) % 2147483647) / 2147483647));
    attribute(gl, 5, 4, gl.FLOAT, 16, 0, 1);
    gl.bindVertexArray(null);
    for (let i = 0; i < this.n; i += 1) if (s.data[i * 12 + 8] > 0.5) this.weak[s.data[i * 12 + 11]] = { x: s.data[i * 12], y: s.data[i * 12 + 1], z: s.data[i * 12 + 2], off: 0, to: 0 };
  }

  draw(at: [number, number, number, number], turn: number[], does: [number, number, number, number]) {
    const { gl, body: { p, u } } = this;
    this.weak.forEach((w, i) => (this.off[i] = w.off));
    gl.useProgram(p);
    gl.uniform4fv(u.uAt, at);
    gl.uniform4fv(u.uTurn, turn);
    gl.uniform4fv(u.uDo, does);
    gl.uniform1fv(u.uOff, this.off);
    gl.uniform4fv(u.uHit, this.hits);
    gl.bindVertexArray(this.vao);
    // the plates first: what glows beneath them is mostly hidden, and then costs nothing
    for (const under of [0, 1]) {
      gl.uniform1f(u.uUnder, under);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this.verts, this.n);
    }
  }
  /** Drawn with the other lights. */
  drawBots(at: [number, number, number, number], many: number, shut: number, keep: number) {
    const { gl, bots } = this;
    gl.useProgram(bots.p);
    gl.uniform4fv(bots.u.uAt, at);
    gl.uniform1f(bots.u.uMany, many);
    gl.uniform1f(bots.u.uShut, Math.max(shut, keep));
    gl.uniform1f(bots.u.uKeep, keep);
    gl.bindVertexArray(this.bare);
    gl.drawArrays(gl.TRIANGLES, 0, BOTS * 6);
  }
  drawShots(from: Float32Array, to: Float32Array) {
    const { gl, shots } = this;
    gl.useProgram(shots.p);
    gl.uniform4fv(shots.u.uFrom, from);
    gl.uniform4fv(shots.u.uTo, to);
    gl.bindVertexArray(this.bare);
    gl.drawArrays(gl.TRIANGLES, 0, SHOTS * 6);
  }
}
