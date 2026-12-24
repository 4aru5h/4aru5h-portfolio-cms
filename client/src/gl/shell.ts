/*
  The shell: Carapace's mark, built as an object.

  The mark is seven rounded bars. Here each bar is a ring of armour plates, so the object seen straight on, with no
  perspective, is exactly the flat mark in the HTML underneath. It opens on that view and then turns.

  Raw WebGL2, no library. One plate mesh, about 130 instances, one draw call. The vertex shader moves the plates, so a
  frame costs a few uniforms. Canopy's dome and probes are a second draw call, made only while they are showing.

  Units: 1 is half the side of the "well", the square the SVG mark sits in (24 of the mark's 48 units).
*/

export type ShellMode = 'idle' | 'caliper' | 'crucible' | 'canopy';

export interface ShellHandle {
  setMode(mode: ShellMode): void;
  setOpen(open: boolean): void;
  destroy(): void;
}

interface Options {
  mode: ShellMode;
  /** Called with true once the first frame is on screen, and false if the context goes away. */
  onLive(live: boolean): void;
  /** A tap on the shell that wasn't a drag. */
  onTap?(): void;
}

/* The mark's own geometry: half the width of each bar, half its height, and the pitch between bars. */
const BARS = [9.3, 15.53, 17.905, 18.5, 17.905, 15.53, 9.3].map((v) => v / 24);
const HALF = 2.3 / 24;
const PITCH = 6.4 / 24;
const layerY = (i: number) => (3 - i) * PITCH;

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 p;   // along the arc -1..1, inset from the rim, height, how much of the plate's depth
layout(location=1) in vec4 n;   // normal: out, up, along; and nearness to an edge
layout(location=2) in vec4 a;   // angle, half angle, radius, depth
layout(location=3) in vec4 b;   // layer height, order of repair, seed, 1 if it is a finding
uniform vec2 uRes; uniform vec3 uPose; uniform mat3 uRot; uniform vec3 uPtr;
uniform float uTime, uPersp, uFlat, uSpread, uOpen, uFind, uSeal, uScan;
out vec3 vN; out vec4 vE; out float vY; out float vUp; out float vZ; out float vG;
flat out vec3 vI;
vec3 project(vec3 v){ v = uRot * v; float w = 1. - v.z * uPersp; return vec3(uPose.x + v.x * uPose.z / w, uPose.y - v.y * uPose.z / w, w); }
void main(){
  float live = 1. - uFlat, seed = b.z, found = b.w;
  float k = smoothstep(b.y * .82, b.y * .82 + .18, uSeal);
  float y0 = b.x * (1. + uSpread);
  vec3 dir = vec3(sin(a.x), 0., cos(a.x));
  vec3 c = project(dir * a.z + vec3(0., y0, 0.));
  float front = smoothstep(-.1, .3, (uRot * dir).z);
  float g = exp(-dot(c.xy - uPtr.xy, c.xy - uPtr.xy) / (uPose.z * uPose.z * .075)) * uPtr.z * front;
  float pop = uFind * found * (1. - k);
  float lift = live * (g * .17 + pop * (.24 + .22 * seed) + uOpen * (.12 + .4 * seed)
    + sin(uTime * .8 + seed * 40.) * .004 + (seed - .5) * .022
    + exp(-pow((y0 - uScan) / .13, 2.)) * .028);
  float tilt = live * ((seed - .5) * (uOpen * .8 + pop * 1.1) + g * (b.x * .5));
  float ha = a.y - .0075 * live / a.z;
  float ang = a.x + p.x * ha;
  float ct = cos(tilt), st = sin(tilt);
  vec2 q = vec2(-p.y - p.w * a.w, p.z);
  q = vec2(ct * q.x - st * q.y, st * q.x + ct * q.y);
  vec3 out_ = vec3(sin(ang), 0., cos(ang)), along = vec3(cos(ang), 0., -sin(ang));
  vec3 v = out_ * (a.z + q.x) + vec3(0., y0 + q.y, 0.) + dir * lift;
  vec3 m = out_ * (ct * n.x - st * n.y) + vec3(0., st * n.x + ct * n.y, 0.) + along * n.z;
  vec3 s = project(v);
  gl_Position = vec4((s.xy / uRes * 2. - 1.) * vec2(1., -1.) * s.z, -(uRot * v).z * .16 * s.z, s.z);
  vN = uRot * m; vUp = m.y; vY = v.y; vZ = (uRot * v).z; vG = g;
  vE = vec4(abs(p.x) * (1. - abs(n.z)), n.w, p.w, abs(n.z));
  vI = vec3(y0, found, k);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vN; in vec4 vE; in float vY; in float vUp; in float vZ; in float vG;
flat in vec3 vI;
uniform float uFlat, uScan, uXray, uFind, uOpen, uGuard, uDpr, uSpread;
uniform vec2 uLight;
out vec4 o;
const vec3 BONE = vec3(.953, .953, .945), BLUE = vec3(.1216, .2314, 1.), LIT = vec3(.4392, .5137, 1.), LEAF = vec3(.122, .604, .29), NIGHT = vec3(.0392);
float edge(float e){ float w = fwidth(e) * 1.15; return smoothstep(1. - w * 1.5, 1. - w * .5, e); }
void main(){
  vec3 N = normalize(vN);
  vec3 L = normalize(vec3(-.52 + uLight.x, .74 + uLight.y, .5));
  float d = max(dot(N, L), 0.), wrap = dot(N, L) * .5 + .5;
  float s = dot(vec3(2. * N.z * N.x, 2. * N.z * N.y, 2. * N.z * N.z - 1.), L);
  float ao = mix(1., .05, smoothstep(0., .5, vE.z)) * mix(1., .5, vE.w);
  float window = smoothstep(.925, .955, s) * .3 + pow(max(s, 0.), 10.) * .12;
  float rim = pow(1. - max(N.z, 0.), 3.) * max(dot(N, vec3(.86, -.1, -.3)), 0.);
  vec3 accent = mix(BLUE, LEAF, uGuard);

  // plaster under one hard light
  vec3 plain = BONE * (d * .98 + wrap * wrap * .1 + .012) * ao + (window + rim * .55) * ao;
  // the lit plate gives its colour to its neighbours
  float dy = uScan - vY;
  plain += accent * exp(-dy * dy * 26.) * max(vUp * sign(dy), 0.) * .95 * (1. - uXray * .6);
  // inside is lit by the core, seen when the plates lift
  plain += accent * vE.z * (.1 + uOpen * 1.1 + vG * .9);
  vec3 lit = accent * (.42 + .8 * d + .16 * wrap) * mix(1., .55, vE.z) + (window * .9 + rim * .3) * (1. - vE.z);

  float scanning = smoothstep(PITCH_ * .62, PITCH_ * .3, abs(vI.x - uScan)) * (1. - uXray);
  float weak = vI.y * uFind * (1. - vI.z);
  float heat = vI.y * uFind * vI.z * (1. - vI.z) * 4.;
  vec3 col = mix(plain, lit, max(scanning, weak));
  col += LIT * heat * .7;

  // what the scan has passed, it sees through
  float past = uXray * step(uScan, vY);
  float line = max(edge(vE.x), edge(vE.y));
  if (past > .5) {
    if (vI.y > .5) col = lit + LIT * line * .35;
    else {
      float depth = smoothstep(-.9, .8, vZ);
      float a = line * mix(.16, .85, depth);
      if (a < .04) discard;
      col = mix(NIGHT, BONE, a);
    }
  }
  col += LIT * uXray * smoothstep(.02, .0, abs(vY - uScan)) * (.9 + .5 * smoothstep(-.4, .7, vZ));

  vec3 mark = mix(BONE, LIT, smoothstep(PITCH_ * .62, PITCH_ * .3, abs(vI.x - uScan)));
  col = mix(col, mark, uFlat);
  // the far side falls into the dark, and a little noise keeps the falloff from banding
  col *= mix(1., mix(.42, 1., smoothstep(-.9, .25, vZ)), 1. - uFlat);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160.;
  o = vec4(max(col, NIGHT), 1.);
}`.replace(/PITCH_/g, PITCH.toFixed(5));

/* Canopy: a dome of thin lines, and probes that slow as they reach it and turn away. No buffers: the vertex number and
   the time give every position. */
const RIBS = 16;
const RIB_STEPS = 12;
const HOOPS = 3;
const HOOP_STEPS = 48;
const DOME_LINES = RIBS * RIB_STEPS + HOOPS * HOOP_STEPS;
const GUARD_VERT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec3 uPose; uniform mat3 uRot;
uniform float uTime, uPersp, uGuard, uDpr;
out vec4 vC;
const float R = 1.24;
float h(float n){ return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
vec3 project(vec3 v){ v = uRot * v; float w = max(1. - v.z * uPersp, .2); return vec3(uPose.x + v.x * uPose.z / w, uPose.y - v.y * uPose.z / w, w); }
vec3 dome(float az, float el){ return vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el)) * R; }
vec3 probe(float id, float t){
  vec3 hit = dome(h(id) * 6.28318, .02 + 1.1 * h(id + 7.));
  vec3 from = hit * (2.1 + h(id + 13.)) + vec3(h(id + 17.) - .5, h(id + 23.) - .2, h(id + 29.) - .5) * 1.8;
  vec3 dir = normalize(hit - from), away = reflect(dir, hit / R);
  float u = min(t / .55, 1.), v = max(t - .55, 0.) / .45;
  return mix(from, hit, 1. - pow(1. - u, 2.4)) + away * v * v * 1.5;
}
void main(){
  int q = gl_VertexID / 6, c = gl_VertexID % 6;
  float end = (c == 1 || c == 2 || c == 4) ? 1. : 0., side = (c == 2 || c == 4 || c == 5) ? 1. : -1.;
  vec3 p0, p1; float w, fade;
  if (q < ${DOME_LINES}) {
    float grow = uGuard;
    if (q < ${RIBS * RIB_STEPS}) {
      float az = float(q / ${RIB_STEPS}) * 6.28318 / ${RIBS}., i = float(q % ${RIB_STEPS});
      float lo = 1.5708 - i / ${RIB_STEPS}. * 1.65 * grow, hi = 1.5708 - (i + 1.) / ${RIB_STEPS}. * 1.65 * grow;
      p0 = dome(az, lo); p1 = dome(az, hi);
    } else {
      int j = q - ${RIBS * RIB_STEPS}; float el = -.08 + float(j / ${HOOP_STEPS}) * .52, i = float(j % ${HOOP_STEPS});
      p0 = dome(i / ${HOOP_STEPS}. * 6.28318, el); p1 = dome((i + 1.) / ${HOOP_STEPS}. * 6.28318, el);
    }
    w = .55; fade = uGuard;
    vC = vec4(.25, .75, .42, 1.) * mix(.16, .6, smoothstep(-1., 1., (uRot * p0).z)) * fade;
  } else {
    float id = float(q - ${DOME_LINES});
    float t = fract(uTime * (.1 + .08 * h(id + 3.)) + h(id + 19.));
    p1 = probe(id, t); p0 = probe(id, max(0., t - .035));
    w = .5 + .7 * h(id + 41.);
    fade = smoothstep(0., .1, t) * (1. - smoothstep(.78, 1., t)) * uGuard * mix(.1, 1., end);
    vC = mix(vec4(.95, .95, .94, 1.), vec4(.33, .86, .5, 1.), smoothstep(.5, .6, t)) * fade;
  }
  vec3 s0 = project(p0), s1 = project(p1), s = mix(s0, s1, end);
  vec2 d = s1.xy - s0.xy; d = length(d) > .001 ? normalize(d) : vec2(1., 0.);
  s.xy += vec2(-d.y, d.x) * side * max(w, .5 / uDpr) / s.z;
  gl_Position = vec4((s.xy / uRes * 2. - 1.) * vec2(1., -1.) * s.z, -(uRot * mix(p0, p1, end)).z * .16 * s.z, s.z);
}`;
const GUARD_FRAG = `#version 300 es
precision highp float;
in vec4 vC; out vec4 o;
void main(){ o = vC; }`;

/** One plate: a rounded outer rim, flat top and bottom, an inner face and two ends. */
function plateMesh(curve: number, sweep: number): Float32Array {
  const out: number[] = [];
  type P = { inset: number; y: number; deep: number; nr: number; ny: number; e: number };
  const strips: [P, P][] = [];
  for (let i = 0; i < curve; i += 1) {
    const at = (j: number): P => {
      const f = -1 + (2 * j) / curve;
      const t = (f * Math.PI) / 2;
      return { inset: HALF - HALF * Math.cos(t), y: HALF * Math.sin(t), deep: 0, nr: Math.cos(t), ny: Math.sin(t), e: Math.abs(f) };
    };
    strips.push([at(i), at(i + 1)]);
  }
  const flat = (y: number, d0: number, d1: number, e0: number, e1: number): [P, P] => [
    { inset: d0 ? 0 : HALF, y, deep: d0, nr: 0, ny: Math.sign(y), e: e0 },
    { inset: 0, y, deep: d1, nr: 0, ny: Math.sign(y), e: e1 },
  ];
  strips.push(flat(HALF, 0, 0.6, 1, 0), flat(HALF, 0.6, 1, 0, 1), flat(-HALF, 0, 0.6, 1, 0), flat(-HALF, 0.6, 1, 0, 1));
  const inner = (y: number, e: number): P => ({ inset: 0, y, deep: 1, nr: -1, ny: 0, e });
  strips.push([inner(HALF, 1), inner(0, 0)], [inner(0, 0), inner(-HALF, 1)]);

  const push = (u: number, p: P, nu = 0) => out.push(u, p.inset, p.y, p.deep, nu ? 0 : p.nr, nu ? 0 : p.ny, nu, p.e);
  for (const [a, b] of strips) {
    for (let i = 0; i < sweep; i += 1) {
      const u0 = -1 + (2 * i) / sweep;
      const u1 = -1 + (2 * (i + 1)) / sweep;
      push(u0, a); push(u1, a); push(u1, b); push(u0, a); push(u1, b); push(u0, b);
    }
  }
  // the ends, as a fan from the middle of the section
  const mid: P = { inset: HALF, y: 0, deep: 0.5, nr: 0, ny: 0, e: 0 };
  for (const u of [-1, 1]) for (const [a, b] of strips) {
    push(u, mid, u); push(u, { ...a, e: 1 }, u); push(u, { ...b, e: 1 }, u);
  }
  return new Float32Array(out);
}

function plates(): { data: Float32Array; count: number } {
  let seed = 7;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rows: number[][] = [];
  BARS.forEach((r, layer) => {
    const n = Math.round((2 * Math.PI * r) / 0.2);
    const turn = rand() * 6;
    for (let i = 0; i < n; i += 1) {
      rows.push([turn + ((i + 0.5) / n) * Math.PI * 2, Math.PI / n, r, Math.min(0.3, r * 0.5), layerY(layer), 0, rand(), 0]);
    }
  });
  // sixteen weak plates, spread around the shell so some always face the viewer
  const weak = [...rows].sort((a, b) => a[6] - b[6]).filter((_, i) => i % 8 === 3).slice(0, 16);
  weak.forEach((row, i) => { row[7] = 1; row[5] = i / 15; });
  return { data: new Float32Array(rows.flat()), count: rows.length };
}

const UNIFORMS = ['uRes', 'uPose', 'uRot', 'uPtr', 'uTime', 'uPersp', 'uFlat', 'uSpread', 'uOpen', 'uFind', 'uSeal', 'uScan', 'uXray', 'uGuard', 'uDpr', 'uLight'] as const;
type Uniforms = Partial<Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>>;
interface Program { prog: WebGLProgram; u: Uniforms }

/** Starts a compile without waiting for it; `finish` checks the result once the driver is done. */
function start(gl: WebGL2RenderingContext, vert: string, frag: string): WebGLProgram {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const sh = gl.createShader(type);
    if (!sh) throw new Error('No shader');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(prog);
  return prog;
}
function finish(gl: WebGL2RenderingContext, prog: WebGLProgram): Program {
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const logs = (gl.getAttachedShaders(prog) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n');
    throw new Error(`Shell shaders: ${gl.getProgramInfoLog(prog)} ${logs}`);
  }
  const u: Uniforms = {};
  for (const name of UNIFORMS) u[name] = gl.getUniformLocation(prog, name);
  return { prog, u };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => t * t * (3 - 2 * t);
/** The scanner's stops, bar by bar, starting from the one that is blue in the mark. */
const STOPS = [2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0, 1];
const DWELL = 1.5;
const STEP = 0.55;

export function mountShell(canvas: HTMLCanvasElement, host: HTMLElement, well: HTMLElement, opts: Options): ShellHandle | null {
  const coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  const small = coarse || (navigator.hardwareConcurrency || 4) <= 4;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'low-power' });
  if (!context) return null;
  const gl = context;

  let main: Program | null = null;
  let guard: Program | null = null;
  let pending: [WebGLProgram, WebGLProgram] | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let bare: WebGLVertexArrayObject | null = null;
  let verts = 0;
  let count = 0;
  let parallel: { COMPLETION_STATUS_KHR: number } | null = null;

  const probes = small ? 44 : 110;
  const maxDpr = coarse ? 1.5 : 2;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  let w = 0;
  let h = 0;
  let cx = 0;
  let cy = 0;
  let unit = 1;

  let mode = opts.mode;
  let modeAt = 0; // seconds since the mode was chosen
  let time = 0;
  let born = -1; // when the first frame was drawn
  let last = 0;
  let raf = 0;
  let seen = false;
  let dead = false;
  let live = false;
  let slow = 0;
  let frames = 0;

  // eased towards their targets every frame
  const s = { flat: 1, rx: 0, rz: 0, persp: 0, spread: 0, open: 0, find: 0, xray: 0, guard: 0, ptr: 0, lx: 0, ly: 0, scan: layerY(2), seal: 1 };
  let ry = 0;
  let spin = 0;
  let nudge = 0; // tilt added by a mouse drag
  let open = 0;
  let px = -9999;
  let py = -9999;
  let over = false;

  function setup() {
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    pending = [start(gl, VERT, FRAG), start(gl, GUARD_VERT, GUARD_FRAG)];
    const mesh = small ? plateMesh(6, 2) : plateMesh(10, 4);
    const inst = plates();
    verts = mesh.length / 8;
    count = inst.count;
    vao = gl.createVertexArray();
    bare = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const load = (data: Float32Array, first: number, divisor: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (let i = 0; i < 2; i += 1) {
        gl.enableVertexAttribArray(first + i);
        gl.vertexAttribPointer(first + i, 4, gl.FLOAT, false, 32, i * 16);
        gl.vertexAttribDivisor(first + i, divisor);
      }
    };
    load(mesh, 0, 0);
    load(inst.data, 2, 1);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(10 / 255, 10 / 255, 10 / 255, 1);
    main = guard = null;
  }

  function ready(): boolean {
    if (main) return true;
    if (!pending || gl.isContextLost()) return false;
    const ext = parallel;
    if (ext && pending.some((p) => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) return false;
    const [a, b] = pending;
    pending = null;
    main = finish(gl, a);
    guard = finish(gl, b);
    return true;
  }

  function layout() {
    const box = host.getBoundingClientRect();
    const at = well.getBoundingClientRect();
    if (!box.width || !box.height) return;
    w = box.width;
    h = box.height;
    unit = at.width / 2;
    cx = at.left - box.left + unit;
    cy = at.top - box.top + at.height / 2;
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.viewport(0, 0, W, H);
  }

  const rot = new Float32Array(9);
  function turn(rx: number, y: number, rz: number) {
    const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(y), Math.sin(y), Math.cos(rz), Math.sin(rz)];
    // Rz * Rx * Ry, column major: the object spins about its own axis, then leans
    rot.set([
      e * c - f * b * d, f * c + e * b * d, -a * d,
      -f * a, e * a, b,
      e * d + f * b * c, f * d - e * b * c, a * c,
    ]);
  }

  /** Where each mode wants the shell. `still` picks the one frame that says it without moving. */
  function aim(still: boolean) {
    const t = still ? 99 : modeAt;
    const goal = { rx: 0.42, rz: -0.2, spread: 0, open, find: 0, xray: 0, guard: 0, seal: 1, scan: s.scan };
    if (mode === 'idle') {
      const beat = still ? 0 : Math.max(0, time - 2) / (DWELL + STEP);
      const i = Math.floor(beat);
      const f = ease(clamp(((beat - i) * (DWELL + STEP) - DWELL) / STEP, 0, 1));
      const from = layerY(STOPS[i % STOPS.length]);
      goal.scan = from + (layerY(STOPS[(i + 1) % STOPS.length]) - from) * f;
    } else if (mode === 'caliper') {
      goal.rx = 0.3;
      goal.rz = -0.12;
      goal.spread = 0.14;
      goal.xray = 1;
      goal.find = 0.4;
      goal.seal = 0;
      goal.scan = still ? -0.05 : Math.cos((t - 0.2) * 0.8) * 1.14;
    } else if (mode === 'crucible') {
      goal.rx = 0.36;
      goal.find = 1;
      goal.seal = still ? 0.45 : clamp((t - 0.9) / 5, 0, 1);
      goal.scan = 3; // the scanner is away; only the weak plates are lit
    } else {
      goal.rx = 0.5;
      goal.rz = -0.08;
      goal.guard = 1;
      goal.scan = layerY(2);
    }
    return goal;
  }

  function step(dt: number, still: boolean) {
    const goal = aim(still);
    const to = (from: number, target: number, rate: number) => (still ? target : from + (target - from) * (1 - Math.exp(-dt * rate)));
    const age = still ? 99 : time - born;
    s.flat = still ? 0 : 1 - ease(clamp((age - 0.3) / 0.8, 0, 1));
    const wake = still ? 1 : ease(clamp((age - 0.25) / 1.5, 0, 1));
    s.rx = to(s.rx, (goal.rx + nudge) * wake, 5);
    s.rz = to(s.rz, goal.rz * wake, 5);
    s.persp = 0.22 * wake;
    s.spread = to(s.spread, goal.spread, 4);
    s.open = to(s.open, goal.open, 5);
    s.find = to(s.find, goal.find, 5);
    s.xray = to(s.xray, goal.xray, 9);
    s.guard = to(s.guard, goal.guard, 3);
    s.ptr = to(s.ptr, over ? 1 : 0, 7);
    s.lx = to(s.lx, over ? clamp((px - cx) / w, -0.5, 0.5) * 0.7 : 0, 4);
    s.ly = to(s.ly, over ? clamp((cy - py) / h, -0.5, 0.5) * 0.5 : 0, 4);
    s.scan = mode === 'idle' && s.xray < 0.02 ? goal.scan : to(s.scan, goal.scan, 7);
    s.seal = goal.seal < s.seal ? to(s.seal, goal.seal, 9) : goal.seal;
    if (!still) {
      spin *= Math.exp(-dt * 2.2);
      ry += (spin + (dragging ? 0 : 0.2 * wake)) * dt;
      nudge *= dragging ? 1 : Math.exp(-dt * 1.4);
    } else if (!dragging && !turned) ry = 0.35;
  }

  function send(p: Program) {
    const { u } = p;
    gl.useProgram(p.prog);
    gl.uniform2f(u.uRes!, w, h);
    gl.uniform3f(u.uPose!, cx, cy, unit);
    gl.uniformMatrix3fv(u.uRot!, false, rot);
    gl.uniform1f(u.uTime!, time);
    gl.uniform1f(u.uPersp!, s.persp);
    gl.uniform1f(u.uGuard!, s.guard);
    gl.uniform1f(u.uDpr!, dpr);
  }

  function draw() {
    if (!main || !guard || !w) return;
    turn(s.rx, ry, s.rz);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    send(main);
    const { u } = main;
    gl.uniform3f(u.uPtr!, px, py, s.ptr);
    gl.uniform2f(u.uLight!, s.lx, s.ly);
    for (const [name, v] of [['uFlat', s.flat], ['uSpread', s.spread], ['uOpen', s.open], ['uFind', s.find], ['uSeal', s.seal], ['uScan', s.scan], ['uXray', s.xray]] as const) gl.uniform1f(u[name]!, v);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, verts, count);
    if (s.guard > 0.01) {
      send(guard);
      gl.bindVertexArray(bare);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES, 0, (DOME_LINES + probes) * 6);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    if (!live) {
      live = true;
      opts.onLive(true);
    }
  }

  function fail(error: unknown) {
    console.warn(error);
    destroy();
    opts.onLive(false);
  }

  function frame(now: number) {
    raf = 0;
    if (dead) return;
    try {
      if (!ready()) {
        wakeUp();
        return;
      }
    } catch (error) {
      fail(error);
      return;
    }
    const still = calm.matches;
    const gap = last ? (now - last) / 1000 : 0.016;
    const dt = Math.min(gap, 0.05);
    last = now;
    time += dt;
    modeAt += dt;
    if (born < 0) {
      born = time;
      layout();
    }
    // a phone that can't keep up gets fewer pixels, not fewer frames
    if (!still && gap < 0.2) {
      slow += gap;
      frames += 1;
      if (frames === 45) {
        if (slow / frames > 0.0235 && dpr > 1) {
          dpr = Math.max(1, dpr * 0.8);
          layout();
        }
        slow = frames = 0;
      }
    }
    step(dt, still);
    draw();
    if (!still) wakeUp();
  }

  function wakeUp() {
    if (!raf && !dead && seen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function rest() {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  /* ---- input: sideways drags turn it; vertical ones stay the page's own scroll ---- */
  let dragging = false;
  let turned = false;
  let moved = 0;
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;
  const place = (e: PointerEvent) => {
    const box = host.getBoundingClientRect();
    px = e.clientX - box.left;
    py = e.clientY - box.top;
  };
  const onDown = (e: PointerEvent) => {
    if (e.button || (e.target as Element).closest('a, button, p, h1')) return;
    dragging = true;
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = e.timeStamp;
    place(e);
    over = true;
    if (e.pointerType === 'mouse') host.setPointerCapture(e.pointerId);
    wakeUp();
  };
  const onMove = (e: PointerEvent) => {
    place(e);
    over = true;
    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      ry += dx / unit;
      if (e.pointerType === 'mouse') nudge = clamp(nudge + (dy / unit) * 0.7, -0.7, 0.8);
      spin = clamp(dx / unit / Math.max(0.008, (e.timeStamp - lastT) / 1000), -7, 7) * 0.6;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = e.timeStamp;
      turned = true;
    }
    wakeUp();
  };
  const onUp = (e: PointerEvent) => {
    if (dragging && e.type === 'pointerup') {
      const near = Math.hypot(px - cx, py - cy) < unit * 1.1;
      if (moved < 8 && near) opts.onTap?.();
      if (e.timeStamp - lastT > 80) spin = 0;
    }
    dragging = false;
    if (e.pointerType !== 'mouse' || e.type !== 'pointerup') over = false;
    wakeUp();
  };
  const listeners: [EventTarget, string, (e: never) => void][] = [
    [host, 'pointerdown', onDown], [host, 'pointermove', onMove], [host, 'pointerup', onUp],
    [host, 'pointercancel', onUp], [host, 'pointerleave', onUp],
    [document, 'visibilitychange', () => (document.hidden ? rest() : wakeUp())],
    [calm, 'change', () => { last = 0; wakeUp(); }],
    [canvas, 'webglcontextlost', (e: Event) => {
      e.preventDefault();
      rest();
      live = false;
      main = guard = null;
      pending = null;
      opts.onLive(false);
    }],
    [canvas, 'webglcontextrestored', () => { setup(); born = -1; wakeUp(); }],
  ];
  for (const [target, type, fn] of listeners) target.addEventListener(type, fn as EventListener, { passive: type !== 'webglcontextlost' });

  const sized = new ResizeObserver(() => {
    if (dead) return;
    layout();
    // setting the size clears the canvas, so draw at once rather than flash black
    if (live) draw();
    wakeUp();
  });
  sized.observe(host);
  sized.observe(well);
  const viewed = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) wakeUp();
    else rest();
  });
  viewed.observe(host);

  function destroy() {
    if (dead) return;
    dead = true;
    rest();
    sized.disconnect();
    viewed.disconnect();
    for (const [target, type, fn] of listeners) target.removeEventListener(type, fn as EventListener);
  }

  try {
    setup();
  } catch (error) {
    fail(error);
    return null;
  }

  return {
    setMode(next) {
      if (next === mode && next !== 'crucible') return;
      mode = next;
      modeAt = 0;
      if (next === 'crucible') s.seal = 0;
      wakeUp();
    },
    setOpen(next) {
      open = next ? 1 : 0;
      wakeUp();
    },
    destroy,
  };
}
