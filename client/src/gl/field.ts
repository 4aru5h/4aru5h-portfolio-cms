/**
 * One field of dots for the whole page.
 *
 * A single fixed canvas lies between the sections' backgrounds and their text. Each
 * [data-scene] element is an empty stage; the dots stand in it as that scene's shape and scroll
 * with the page. As the next stage comes up the screen, the same dots leave the old shape and
 * build the new one. Every [data-ground] section sets the ink the dots print in, so they change
 * colour exactly on the seam between two sections.
 *
 * Breaking: a tap sends a `field:break` event with a point. Dots near it are thrown outwards and
 * come back. A moving finger or cursor parts the dots under it.
 *
 * Positions are pure functions of attributes and uniforms: no simulation, nothing to read back.
 */
import { BREAK, SNAP } from '../lib';
import { compile } from './core';
import { TREE } from './nodes';
import { FLOATS, WORD_FONT, dust, word, type Shape } from './shapes';
import type { Order } from './shapes.worker';

export type SceneId = 'word' | 'network' | 'shell' | 'traffic' | 'tree' | 'pitch' | 'word-end';

export interface BreakDetail {
  /** Viewport px. */
  x: number;
  y: number;
  /** Reach in px. */
  reach?: number;
}

type RGB = [number, number, number];
const INKS: Record<string, { ink: RGB; accent: RGB }> = {
  carbon: { ink: [0.957, 0.957, 0.941], accent: [0.498, 0.957, 0.69] },
  alarm: { ink: [0.957, 0.957, 0.941], accent: [1, 0.36, 0.29] },
  bone: { ink: [0.04, 0.04, 0.04], accent: [0.02, 0.5, 0.29] },
  mint: { ink: [0.015, 0.08, 0.043], accent: [0.97, 0.965, 0.94] },
  blue: { ink: [0.957, 0.957, 0.941], accent: [0.498, 0.957, 0.69] },
};
const MAX_BANDS = 14;
const PULSES = 5;

const VERT = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec4 aP;
layout(location=1) in vec4 aN;
layout(location=2) in vec4 bP;
layout(location=3) in vec4 bN;
layout(location=4) in vec4 aSeed;
uniform vec2 uView;
uniform float uDpr, uTime, uMix, uForm, uSnap, uGain, uCalm, uBase;
uniform vec4 uA, uB;       // centre x, centre y, scale (px), mode
uniform vec2 uRotA, uRotB; // yaw, pitch
uniform vec4 uPulse[${PULSES}]; // x, y, age, reach
uniform vec4 uPtr;         // x, y, strength, reach
uniform float uDust;
out float vTint;
out float vAlpha;

const vec3 LIGHT = normalize(vec3(-0.45, 0.62, 0.72));

mat3 turn(vec2 r) {
  float cy = cos(r.x), sy = sin(r.x), cx = cos(r.y), sx = sin(r.y);
  return mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx) * mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);
}

// px position (z towards the viewer), radius in px, tint
void pose(vec4 P, vec4 N, vec4 place, vec2 rot, out vec3 q, out float size, out float tint) {
  vec3 p = P.xyz, n = N.xyz;
  tint = N.w;
  size = P.w;
  int mode = int(place.w + .5);
  float t = uTime;
  bool lit = true;
  if (mode == 1) {
    float ring = floor((p.y + 1.05) / .3);
    float a = t * (.1 + .045 * ring) * (mod(ring, 2.) * 2. - 1.);
    float c = cos(a), s = sin(a);
    p.xz = mat2(c, s, -s, c) * p.xz;
    n.xz = mat2(c, s, -s, c) * n.xz;
  } else if (mode == 2) {
        float breathe = tint > .5 ? 1. + .05 * sin(t * 5.) : 1. + .07 * sin(t * 1.3 + p.x * 7. + p.z * 5.);
    p.y = uBase + (p.y - uBase) * breathe;
  } else if (mode == 3) {
    if (tint > 1.5) {
      p = mix(p, n, fract(t * (.08 + .07 * aSeed.y) + aSeed.x));
      n = vec3(0.);
      tint = 1.;
    }
  } else if (mode == 4) {
    float go = clamp(uSnap * 1.6 - (p.x * .5 + .5) * .6, 0., 1.);
    p.y = mix(p.y, n.y, go * go * (3. - 2. * go));
    n = vec3(0.);
  }
  mat3 m = turn(rot);
  p = m * p;
  if (dot(n, n) > .01) {
    n = m * n;
    float l = max(dot(n, LIGHT), 0.);
    float face = smoothstep(-.08, .22, n.z);
    size *= face * (.42 + .72 * l);
    if (mode == 1) size *= mix(.42, 1.04, smoothstep(-.55, .35, p.z)); // the far side of the shell recedes
  }
  if (mode == 5) {
    float band = sin(p.x * 2.4 - p.y * 1.1 - t * .9);
    size *= .8 + .3 * smoothstep(.1, 1., band);
  }
  float far = 5.2;
  float k = far / (far - p.z);
  q = vec3(place.xy + vec2(p.x, -p.y) * place.z * k, p.z * place.z);
  size *= place.z * k;
}

void main() {
  vec3 q; float size; float tint;
  float alpha = 1.;
  if (uDust > .5) {
    float depth = .35 + .65 * aSeed.x;
    vec2 p = aP.xy * .5 + .5;
    p.y = fract(p.y - uA.y * depth * .5 + uTime * .004 * depth);
    p.x += sin(uTime * .1 + aSeed.y * 6.28) * .012;
    q = vec3(p * uView, 0.);
    size = aP.w * depth;
    tint = aN.w;
    alpha = .5 * uForm;
  } else {
    pose(aP, aN, uA, uRotA, q, size, tint);
    if (uMix > .001) {
      vec3 q2; float s2; float t2;
      pose(bP, bN, uB, uRotB, q2, s2, t2);
      float e = clamp(uMix * 1.55 - aSeed.x * .55, 0., 1.);
      e = e < .5 ? 4. * e * e * e : 1. - pow(-2. * e + 2., 3.) * .5;
      float air = sin(3.14159 * e);
      float reach = min(uView.x, 700.);
      vec2 drift = vec2(sin(aSeed.y * 6.28 + q.y * .006), cos(aSeed.z * 6.28 + q.x * .006)) * reach * .2;
      q = mix(q, q2, e) + vec3(drift * air, air * 90. * aSeed.w);
      size = mix(size, s2, e);
      size = mix(size, 1.1 + aSeed.w * .9, air * .75);
      tint = e < .5 ? tint : t2;
    }
    if (uForm < .999) {
      // built from nothing: dots fall in from beyond the edges, bottom row first
      float order = clamp(1. - q.y / uView.y, 0., 1.) * .45 + aSeed.x * .2;
      float e = clamp((uForm - order * .65) / .5, 0., 1.);
      e = 1. - pow(1. - e, 4.);
      vec2 from = (vec2(aSeed.y, aSeed.z) * 1.7 - .35) * uView;
      q.xy = mix(from, q.xy, e);
      size = mix(1.3 + aSeed.w, size, e * e);
      alpha *= smoothstep(0., .12, uForm);
    }
  }

  // breaking
  for (int i = 0; i < ${PULSES}; i++) {
    vec4 b = uPulse[i];
    if (b.z < 0. || b.z > 2.6) continue;
    vec2 d = q.xy - b.xy;
    float dist = length(d);
    float hit = 1. - smoothstep(b.w * .25, b.w, dist);
    if (hit <= 0.) continue;
    float age = b.z - dist / 2600.;
    if (age <= 0.) continue;
    float out1 = 1. - exp(-age * 11.);
    float back = clamp((age - .22 - aSeed.x * .3) / .95, 0., 1.);
    back = 1. - pow(1. - back, 3.);
    float env = out1 * (1. - back);
    vec2 dir = d / (dist + 1.) + (aSeed.yz * 2. - 1.) * .9;
    float force = b.w * (.35 + .85 * aSeed.w * aSeed.w) * hit * env * uCalm;
    q.xy += dir * force + vec2(0., 1.) * force * .25 * age;
    size *= 1. + env * aSeed.w * .5;
  }
  if (uPtr.z > .01) {
    vec2 d = q.xy - uPtr.xy;
    float dist = length(d);
    float w = 1. - smoothstep(0., uPtr.w, dist);
    q.xy += d / (dist + 1.) * w * w * uPtr.w * .62 * uPtr.z * (.6 + .7 * aSeed.w);
  }

  gl_Position = vec4(q.x / uView.x * 2. - 1., 1. - q.y / uView.y * 2., 0., 1.);
  float px = size * uGain * 2. * uDpr;
  vAlpha = alpha * min(1., px / 1.2);
  gl_PointSize = size < .02 ? 0. : clamp(px, 1.2, 60.) + 1.;
  if (size < .02) gl_Position = vec4(2., 2., 2., 1.);
  vTint = tint;
}`;

const FRAG = /* glsl */ `#version 300 es
precision highp float;
in float vTint;
in float vAlpha;
uniform int uBands;
uniform float uEdge[${MAX_BANDS}]; // top of each band, buffer px from the top
uniform vec3 uInk[${MAX_BANDS}];
uniform vec3 uAcc[${MAX_BANDS}];
uniform float uTall;
out vec4 color;
void main() {
  vec2 c = gl_PointCoord * 2. - 1.;
  float r = length(c);
  float w = fwidth(r) * 1.1;
  float a = (1. - smoothstep(1. - w, 1., r)) * vAlpha;
  if (a < .01) discard;
  float y = uTall - gl_FragCoord.y;
  int k = 0;
  for (int i = 1; i < uBands; i++) if (y >= uEdge[i]) k = i;
  color = vec4(mix(uInk[k], uAcc[k], clamp(vTint, 0., 1.)) * a, a);
}`;

interface Stage {
  id: SceneId;
  el: HTMLElement;
  shape: Shape;
  start: number;
  // page px
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Band {
  top: number;
  key: string;
}
interface Pulse {
  x: number;
  /** Page y, so a break scrolls with what it broke. */
  y: number;
  at: number;
  reach: number;
}

export interface FieldOptions {
  /** Play the opening: build the wordmark, break it, build it again. */
  intro: boolean;
  onBeat?: (beat: 'break' | 'done') => void;
}
export interface Field {
  skipIntro(): void;
  destroy(): void;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function mountField(canvas: HTMLCanvasElement, opts: FieldOptions): Field | null {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const root = document.documentElement;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const N = small ? 13000 : 30000;
  const DUST = small ? 110 : 260;

  let prog: WebGLProgram;
  let buf: WebGLBuffer;
  let dustBuf: WebGLBuffer;
  let seedBuf: WebGLBuffer;
  const U: Record<string, WebGLUniformLocation | null> = {};

  const portrait = () => window.innerWidth / window.innerHeight < 0.8;
  let wasPortrait = portrait();
  let stages: Stage[] = [];
  let bands: Band[] = [];
  const labels = Array.from(document.querySelectorAll<HTMLElement>('[data-node]'));

  let worker: Worker | null = null;
  let orders = 0;
  const isWord = (id: string) => id === 'word' || id === 'word-end';
  const letters = () => word(N, portrait() ? ['4a', 'ru', '5h'] : ['4aru5h']);
  const build = (id: SceneId, el: HTMLElement): Promise<Shape> => {
    const r = el.getBoundingClientRect();
    worker ??= new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module' });
    const w = worker;
    const order: Order = { key: (orders += 1), id, n: N, tall: clamp(r.height / Math.max(1, r.width), 0.35, 1.5) };
    return new Promise((done, fail) => {
      const got = (e: MessageEvent<{ key: number; shape: Shape }>) => {
        if (e.data.key !== order.key) return;
        w.removeEventListener('message', got);
        done(e.data.shape);
      };
      w.addEventListener('message', got);
      w.addEventListener('error', fail, { once: true });
      w.postMessage(order);
    });
  };

  const seeds = new Float32Array(N * 4);
  let sr = 9;
  for (let i = 0; i < seeds.length; i += 1) {
    sr = (sr * 16807) % 2147483647;
    seeds[i] = sr / 2147483647;
  }

  const upload = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, stages.length * N * FLOATS * 4, gl.STATIC_DRAW);
    stages.forEach((s, i) => {
      s.start = i * N * FLOATS * 4;
      gl.bufferSubData(gl.ARRAY_BUFFER, s.start, s.shape.data);
    });
  };
  const setup = async () => {
    prog = await compile(gl, VERT, FRAG);
    if (dead) return;
    for (const n of ['uView', 'uDpr', 'uTime', 'uMix', 'uForm', 'uSnap', 'uGain', 'uCalm', 'uBase', 'uA', 'uB', 'uRotA', 'uRotB', 'uPulse', 'uPtr', 'uDust', 'uBands', 'uEdge', 'uInk', 'uAcc', 'uTall']) {
      U[n] = gl.getUniformLocation(prog, n);
    }
    buf = gl.createBuffer()!;
    dustBuf = gl.createBuffer()!;
    seedBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf);
    gl.bufferData(gl.ARRAY_BUFFER, dust(DUST), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    for (let i = 0; i < 5; i += 1) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    upload();
  };

  // ---- layout, in page px. Read on resize only, never while scrolling.
  let W = 0;
  let H = 0;
  let dpr = 1;
  let dprCap = 2;
  let pageEnd = 0;
  const measure = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const bw = Math.round(W * dpr);
    const bh = Math.round(H * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const sy = window.scrollY;
    pageEnd = root.scrollHeight - window.innerHeight;
    for (const s of stages) {
      const r = s.el.getBoundingClientRect();
      s.x = r.left;
      s.y = r.top + sy;
      s.w = r.width;
      s.h = r.height;
    }
    bands = Array.from(document.querySelectorAll<HTMLElement>('[data-ground]'), (el) => ({
      top: el.getBoundingClientRect().top + sy,
      key: el.dataset.ink ?? el.dataset.ground ?? 'carbon',
    })).slice(0, MAX_BANDS);
    if (stages.length && portrait() !== wasPortrait) void turn();
    kick();
  };

  /** Turning a phone changes the letters' arrangement and the stages' proportions. */
  const turn = async () => {
    wasPortrait = portrait();
    const w = letters();
    const shapes = await Promise.all(stages.map((s) => (isWord(s.id) ? w : build(s.id, s.el))));
    if (dead) return;
    stages.forEach((s, i) => (s.shape = shapes[i]));
    upload();
    kick();
  };

  // ---- state
  const t0 = performance.now();
  const pulses: Pulse[] = [];
  const ptr = { x: 0, y: 0, want: 0, now: 0, tx: 0, ty: 0 };
  let tilt = { x: 0, y: 0 };
  let snap = 0;
  let snapWant = 0;
  let form = opts.intro && !still ? 0 : 1;
  let clock = -1;
  let beat = opts.intro && !still ? 0 : 3;
  let raf = 0;
  let dead = false;
  let ready = false;
  let draw = N;
  let gain = 1;
  let last = 0;
  let slow = 0;
  let judged = 0;
  let drawn = false;

  const hit = (x: number, y: number, reach: number) => {
    pulses.unshift({ x, y: y + window.scrollY, at: performance.now(), reach });
    pulses.length = Math.min(pulses.length, PULSES);
    kick();
  };

  /** Where a stage's top is when its shape is finished: near the middle, or as far up as the page's end lets it get. */
  const settled = (s: Stage) => Math.max(H * 0.6 - s.h / 2, H * 0.3, s.y - pageEnd + 24);

  const place = (s: Stage, sy: number): [number, number, number] => {
    const pad = 0.95;
    return [s.x + s.w / 2, s.y - sy + s.h / 2, Math.min(s.w / s.shape.w, s.h / s.shape.h) * pad];
  };

  const BUILD = 1250;
  const HOLD = 1500;
  const DONE = 2350;

  const frame = (now: number) => {
    raf = 0;
    if (dead || !ready || document.hidden) return;
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    const sy = window.scrollY;

    // ---- the opening
    if (beat < 3) {
      if (clock < 0) {
        clock = 0;
        beat = 1;
      } else clock += Math.min(dt, 34); // a stall delays the opening; it never skips part of it
      const t = clock;
      form = clamp(t / BUILD);
      if (beat === 1 && t > HOLD) {
        const s = stages[0];
        beat = 2;
        hit(s.x + s.w * 0.5, s.y - sy + s.h * 0.55, Math.max(s.w, s.h) * 0.95);
        opts.onBeat?.('break');
      }
      if (beat === 2 && t > DONE) {
        beat = 3;
        opts.onBeat?.('done');
      }
    }

    // ---- which two shapes, and how far between them
    let a = 0;
    let m = 0;
    for (let i = 1; i < stages.length; i += 1) {
      const top = stages[i].y - sy;
      const from = H * 1.02;
      const to = Math.min(from - 40, settled(stages[i]));
      const p = clamp((from - top) / (from - to));
      if (p >= 1) a = i;
      else if (p > 0) {
        a = i - 1;
        m = p;
        break;
      } else break;
    }
    if (still) {
      a = m > 0.35 ? a + 1 : a;
      m = 0;
    }
    const A = stages[a];
    const B = stages[Math.min(stages.length - 1, a + 1)];
    const pa = place(A, sy);
    const pb = place(B, sy);
    // Dots left far above the screen wait just over the top edge, so they rain in.
    if (m > 0) pa[1] = Math.max(pa[1], -H * 0.35);
    const seenA = A.y - sy < H && A.y + A.h - sy > 0;
    const onscreen = m > 0 || seenA;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // ---- smooth inputs
    const k = 1 - Math.exp(-dt / 90);
    ptr.now += (ptr.want - ptr.now) * k;
    ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt / 40));
    ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt / 40));
    tilt.x += ((ptr.tx / Math.max(1, W)) * 2 - 1 - tilt.x) * k * 0.5 * (ptr.want ? 1 : 0.3);
    tilt.y += ((ptr.ty / Math.max(1, H)) * 2 - 1 - tilt.y) * k * 0.5 * (ptr.want ? 1 : 0.3);
    if (!ptr.want) {
      tilt.x *= 1 - k * 0.3;
      tilt.y *= 1 - k * 0.3;
    }
    snap += (snapWant - snap) * (1 - Math.exp(-dt / 260));

    if (onscreen) {
      const time = still ? 3 : (now - t0) / 1000;
      const rot = (s: Stage): [number, number] => {
        if (still) return [s.shape.yaw, s.shape.pitch];
        const through = clamp((H / 2 - (s.y - sy + s.h / 2)) / H, -1, 1);
        const flat = s.shape.mode === 5;
        return [
          s.shape.yaw + Math.sin(time * 0.45) * (flat ? 0.13 : 0.2) + tilt.x * 0.3,
          s.shape.pitch + Math.sin(time * 0.37) * 0.05 + tilt.y * 0.16 + through * (flat ? -0.5 : 0.28),
        ];
      };
      gl.useProgram(prog);
      gl.uniform2f(U.uView, W, H);
      gl.uniform1f(U.uDpr, dpr);
      gl.uniform1f(U.uTime, time);
      gl.uniform1f(U.uMix, m);
      gl.uniform1f(U.uForm, form);
      gl.uniform1f(U.uSnap, clamp(snap));
      gl.uniform1f(U.uGain, gain);
      gl.uniform1f(U.uBase, A.shape.base ?? B.shape.base ?? 0);
      gl.uniform1f(U.uCalm, still ? 0 : 1);
      gl.uniform4f(U.uB, pb[0], pb[1], pb[2], B.shape.mode);
      const ra = rot(A);
      const rb = rot(B);
      gl.uniform2f(U.uRotA, ra[0], ra[1]);
      gl.uniform2f(U.uRotB, rb[0], rb[1]);
      const pu = new Float32Array(PULSES * 4).fill(-1);
      pulses.forEach((p, i) => pu.set([p.x, p.y - sy, (now - p.at) / 1000, p.reach], i * 4));
      gl.uniform4fv(U.uPulse, pu);
      gl.uniform4f(U.uPtr, ptr.x, ptr.y, still ? 0 : ptr.now, small ? 74 : 110);

      const live = bands.length ? bands : [{ top: 0, key: 'carbon' }];
      const edge = new Float32Array(MAX_BANDS);
      const ink = new Float32Array(MAX_BANDS * 3);
      const acc = new Float32Array(MAX_BANDS * 3);
      live.forEach((b, i) => {
        const c = INKS[b.key] ?? INKS.carbon;
        edge[i] = (b.top - sy) * dpr;
        ink.set(c.ink, i * 3);
        acc.set(c.accent, i * 3);
      });
      gl.uniform1i(U.uBands, live.length);
      gl.uniform1fv(U.uEdge, edge);
      gl.uniform3fv(U.uInk, ink);
      gl.uniform3fv(U.uAcc, acc);
      gl.uniform1f(U.uTall, canvas.height);

      const stride = FLOATS * 4;
      const bind = (b: WebGLBuffer, sa: number, sb: number) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride, sa);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, sa + 16);
        gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, sb);
        gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, sb + 16);
      };
      gl.uniform1f(U.uDust, 1);
      gl.uniform4f(U.uA, 0, sy / Math.max(1, H), 0, 0);
      bind(dustBuf, 0, 0);
      gl.drawArrays(gl.POINTS, 0, DUST);

      gl.uniform1f(U.uDust, 0);
      gl.uniform4f(U.uA, pa[0], pa[1], pa[2], A.shape.mode);
      bind(buf, A.start, B.start);
      gl.drawArrays(gl.POINTS, 0, draw);

      moveLabels(a, m, A, B, pa, pb, ra, rb);
    }
    if (!drawn) {
      drawn = true;
      root.classList.add('gl-on');
    }

    // ---- too slow for this device? fewer, larger dots, then fewer pixels
    if (onscreen && beat === 3 && judged < 4) {
      slow += dt;
      if (++frames === 50) {
        if (slow / frames > 21) {
          if (judged % 2 === 0) {
            draw = Math.floor(draw * 0.66);
            gain *= 1.2;
          } else {
            dprCap = Math.max(1, dprCap - 0.5);
            measure();
          }
          judged += 1;
        }
        frames = 0;
        slow = 0;
      }
    }

    const busy = beat < 3 || ptr.now > 0.01 || pulses.some((p) => now - p.at < 2700) || Math.abs(snap - snapWant) > 0.002;
    if (still ? busy : onscreen || busy) kick();
    else last = 0;
  };
  let frames = 0;

  /** The names on the syntax tree follow their nodes. Same maths as the shader. */
  function moveLabels(a: number, m: number, A: Stage, B: Stage, pa: number[], pb: number[], ra: number[], rb: number[]) {
    if (!labels.length) return;
    const on = A.id === 'tree' && m < 0.12 ? A : B.id === 'tree' && m > 0.9 && a < stages.length - 1 ? B : null;
    const p = on === A ? pa : pb;
    const [yaw, pit] = on === A ? ra : rb;
    for (const el of labels) {
      el.style.opacity = on ? '1' : '0';
      if (!on) continue;
      const n = TREE.find((t) => t.id === el.dataset.node)!;
      const x = n.x * Math.cos(yaw) + n.z * Math.sin(yaw);
      const z0 = -n.x * Math.sin(yaw) + n.z * Math.cos(yaw);
      const y = n.y * Math.cos(pit) - z0 * Math.sin(pit);
      const z = n.y * Math.sin(pit) + z0 * Math.cos(pit);
      const k = 5.2 / (5.2 - z);
      const sy = window.scrollY;
      el.style.transform = `translate(${(p[0] + x * p[2] * k - on.x).toFixed(1)}px, ${(p[1] - y * p[2] * k - (on.y - sy)).toFixed(1)}px) translate(-50%, -50%)`;
    }
  }

  function kick() {
    if (!raf && !dead) raf = requestAnimationFrame(frame);
  }

  // ---- input
  const point = (x: number, y: number) => {
    if (ptr.now < 0.05) {
      ptr.x = x;
      ptr.y = y;
    }
    ptr.tx = x;
    ptr.ty = y;
    ptr.want = 1;
    kick();
  };
  const onMouse = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') point(e.clientX, e.clientY);
  };
  // Touch events, not pointer events: the browser cancels those as soon as a drag becomes a scroll.
  const onTouch = (e: TouchEvent) => point(e.touches[0].clientX, e.touches[0].clientY);
  const letGo = () => {
    ptr.want = 0;
    kick();
  };
  const onOut = (e: MouseEvent) => {
    if (!e.relatedTarget) letGo();
  };
  const onBreak = (e: Event) => {
    const d = (e as CustomEvent<BreakDetail>).detail;
    hit(d.x, d.y, d.reach ?? Math.min(W, 620) * 0.62);
  };
  const onSnap = (e: Event) => {
    snapWant = (e as CustomEvent<number>).detail;
    kick();
  };
  const onVis = () => {
    last = 0;
    kick();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    ready = false;
    root.classList.remove('gl-on');
  };
  const onBack = async () => {
    await setup();
    ready = true;
    drawn = false;
    kick();
  };
  const on = { passive: true } as const;
  window.addEventListener('pointermove', onMouse, on);
  window.addEventListener('touchstart', onTouch, on);
  window.addEventListener('touchmove', onTouch, on);
  window.addEventListener('touchend', letGo, on);
  window.addEventListener('touchcancel', letGo, on);
  document.addEventListener('mouseout', onOut);
  window.addEventListener('scroll', kick, on);
  window.addEventListener(BREAK, onBreak);
  window.addEventListener(SNAP, onSnap);
  document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onBack);
  const ro = new ResizeObserver(() => {
    if (ready) measure();
  });

  // ---- start: the letters first, then the rest from the worker while the opening plays
  void (async () => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-scene]'));
    const stage = (el: HTMLElement, shape: Shape): Stage => ({ id: el.dataset.scene as SceneId, el, shape, start: 0, x: 0, y: 0, w: 0, h: 0 });
    try {
      const program = setup();
      const rest = Promise.all(els.slice(1).map((el) => (isWord(el.dataset.scene!) ? null : build(el.dataset.scene as SceneId, el))));
      await Promise.race([document.fonts.load(WORD_FONT, '4aru5h'), new Promise((r) => setTimeout(r, 1500))]);
      await program;
      if (dead) return;
      stages = [stage(els[0], letters())];
      upload();
      ready = true;
      ro.observe(document.body);
      ro.observe(canvas);
      measure();
      const shapes = await rest;
      if (dead) return;
      stages = [stages[0], ...els.slice(1).map((el, i) => stage(el, shapes[i] ?? stages[0].shape))];
      upload();
      measure();
    } catch (err) {
      console.warn('[field]', err);
      ready = false;
      root.classList.remove('gl-on');
      root.classList.add('no-gl');
      opts.onBeat?.('done');
    }
  })();

  return {
    skipIntro() {
      if (beat >= 3) return;
      beat = 3;
      form = 1;
      opts.onBeat?.('done');
      kick();
    },
    destroy() {
      dead = true;
      worker?.terminate();
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMouse);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchmove', onTouch);
      window.removeEventListener('touchend', letGo);
      window.removeEventListener('touchcancel', letGo);
      document.removeEventListener('mouseout', onOut);
      window.removeEventListener('scroll', kick);
      window.removeEventListener(BREAK, onBreak);
      window.removeEventListener(SNAP, onSnap);
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onBack);
      root.classList.remove('gl-on');
    },
  };
}
