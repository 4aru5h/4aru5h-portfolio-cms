/**
 * The page as a slab lying over the hole. It is cut into pieces around the point it is hit; every piece then has its own
 * place, turn and speed, worked out here and handed to the shader as a small texture.
 */
import { attribute, buffer, type GL, type Program } from './gl';

type P2 = [number, number];
export interface Piece {
  /** Home, in world units. */
  x: number;
  y: number;
  /** Its size, for how it tumbles and how it lies. */
  r: number;
  /** Still held by the frame of the screen. */
  rim: boolean;
  far: number;
  rnd: number[];
  pos: [number, number, number];
  q: [number, number, number, number];
  v: [number, number, number];
  axis: [number, number, number];
  spin: number;
  wait: number;
  loose: boolean;
  glow: number;
}

const seeded = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const mulq = (a: number[], b: number[]): [number, number, number, number] => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const turn = (axis: number[], angle: number): [number, number, number, number] => {
  const l = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const s = Math.sin(angle / 2) / l;
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};
const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

/**
 * Cells around `hit`, small near it and larger further out. Along the edge of the screen they come in pairs either side of
 * a line, so what stays hanging there is as deep as `hang` says: little beside the name, and nothing at all low down,
 * where there are words to read.
 */
function cells(W: number, H: number, hit: P2, seed: number, margin: number, even = false): { at: P2; poly: P2[]; rim: boolean }[] {
  const rnd = seeded(seed);
  const unit = Math.max(0.9, Math.min(1.7, Math.sqrt(W * H) / 620));
  const tall = W < H * 0.92;
  const sites: { p: P2; rim: boolean }[] = [{ p: [hit[0] + rnd() * 4, hit[1] + rnd() * 4], rim: false }];
  // where the name will stand: nothing that stays may reach in front of it
  const k = Math.max(W / (tall ? 3.9 : 14.4), H / (tall ? 8.44 : 9));
  const name = H / 2 - (tall ? 1.62 : 1.1) * k;
  const beside = (y: number) => Math.exp(-(((y - name) / ((tall ? 0.95 : 2.1) * k)) ** 2));
  const hang = (side: number, t: number) => (side < 2 ? Math.min((tall ? 30 : 34) + 26 * Math.abs(t * 2 - 1) ** 2, Math.max(4, name - (tall ? 0.48 : 1.62) * k - 26)) : (tall ? 40 : 58) * (1 - beside(t * H)) + (tall ? 5 : 30)) * (tall ? 1 : 1.25);
  const pairs: { p: P2; rim: boolean }[] = [];
  const step = 74 * unit;
  [[W, (t: number, o: number) => [t, o]], [W, (t: number, o: number) => [t, H - o]], [H, (t: number, o: number) => [o, t]], [H, (t: number, o: number) => [W - o, t]]].forEach(([len, at], side) => {
    const place = at as (t: number, o: number) => P2;
    const n = Math.round((len as number) / step);
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.2 + rnd() * 0.6) / n;
      const o = hang(side, t) * (0.7 + rnd() * 0.6);
      const d = (15 + rnd() * 8) * unit;
      const stays = side === 0 || (side > 1 && t < 0.56 && (!tall || beside(t * H) < 0.3));
      pairs.push({ p: place(t * (len as number), o - d), rim: stays }, { p: place(t * (len as number), o + d), rim: false });
    }
  });
  if (even) {
    // a page nobody has touched yet: the same size of piece everywhere, so it gives way wherever it is pressed
    const g = 74 * unit;
    for (let y = g * 0.4; y < H; y += g * 0.87) {
      for (let x = g * 0.4 + (Math.round(y / g) % 2) * g * 0.5; x < W; x += g) {
        const p: P2 = [x + (rnd() - 0.5) * g * 0.72, y + (rnd() - 0.5) * g * 0.72];
        if (Math.hypot(p[0] - hit[0], p[1] - hit[1]) > g * 0.9) sites.push({ p, rim: false });
      }
    }
    pairs.length = 0;
  }
  for (let r = 25 * unit, k = 0; r < (even ? 70 * unit : Math.hypot(W, H)); r *= 1.5, k += 1) {
    const n = Math.round(5 + k * 1.9);
    const off = rnd() * 7;
    for (let i = 0; i < n; i += 1) {
      const a = ((i + (rnd() - 0.5) * 0.7) / n) * Math.PI * 2 + off;
      const d = r * (0.84 + rnd() * 0.34);
      const p: P2 = [hit[0] + Math.cos(a) * d, hit[1] + Math.sin(a) * d];
      if (p[0] > 8 && p[0] < W - 8 && p[1] > 8 && p[1] < H - 8 && pairs.every((q) => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) > 34 * unit)) sites.push({ p, rim: false });
    }
  }
  sites.push(...pairs);
  // Each cell is the page, cut back by every neighbour that is near enough to matter. The close ones go first, so that by
  // the time the rest are looked at the cell is already small and nearly all of them can be passed over.
  const close = (150 * unit) ** 2;
  return sites.map(({ p, rim }, i) => {
    let poly: P2[] = [[-margin, -margin], [W + margin, -margin], [W + margin, H + margin], [-margin, H + margin]];
    let reach = Infinity;
    for (let pass = 0; pass < 2; pass += 1) {
      for (let j = 0; j < sites.length && poly.length; j += 1) {
        if (j === i) continue;
        const q = sites[j].p;
        const nx = q[0] - p[0];
        const ny = q[1] - p[1];
        const far = nx * nx + ny * ny;
        if (far < close !== (pass === 0) || far > reach) continue;
        const half = (far + 2 * (p[0] * nx + p[1] * ny)) / 2;
        const out: P2[] = [];
        let b = poly[poly.length - 1];
        let db = b[0] * nx + b[1] * ny - half;
        let cut = false;
        for (const a of poly) {
          const da = a[0] * nx + a[1] * ny - half;
          if (da < 0 !== db < 0 && da !== db) {
            const t = db / (db - da);
            out.push([b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t]);
            cut = true;
          }
          if (da <= 0) out.push(a);
          b = a;
          db = da;
        }
        if (!cut) continue;
        poly = out;
        reach = 0;
        for (const v of poly) reach = Math.max(reach, 4 * ((v[0] - p[0]) ** 2 + (v[1] - p[1]) ** 2));
      }
    }
    // both sides of a crack have to agree on its ends to the last bit
    const snap = poly.map(([x, y]) => [Math.round(x * 16) / 16, Math.round(y * 16) / 16] as P2);
    return { at: p, poly: snap.filter((v, n) => Math.hypot(v[0] - snap[(n + 1) % snap.length][0], v[1] - snap[(n + 1) % snap.length][1]) > 0.01), rim };
  }).filter((c) => c.poly.length > 2);
}

/** A broken edge. Both neighbours get the same one, because it is drawn from the smaller end and seeded by where it is. */
function broken(a: P2, b: P2): P2[] {
  const flip = a[0] > b[0] + 0.01 || (Math.abs(a[0] - b[0]) <= 0.01 && a[1] > b[1]);
  const [p, q] = flip ? [b, a] : [a, b];
  const rnd = seeded(Math.round(p[0] * 7.3 + p[1] * 131.7 + q[0] * 17.9 + q[1] * 53.1));
  let line: P2[] = [p, q];
  for (let amp = 0.085; amp > 0.02; amp *= 0.62) {
    const next: P2[] = [line[0]];
    for (let i = 1; i < line.length; i += 1) {
      const [s, e] = [line[i - 1], line[i]];
      const l = Math.hypot(e[0] - s[0], e[1] - s[1]);
      if (l > 13) {
        const o = (rnd() - 0.5) * 2 * amp * l;
        const t = 0.35 + rnd() * 0.3;
        next.push([s[0] + (e[0] - s[0]) * t - ((e[1] - s[1]) / l) * o, s[1] + (e[1] - s[1]) * t + ((e[0] - s[0]) / l) * o]);
      }
      next.push(e);
    }
    line = next;
  }
  return flip ? line.reverse() : line;
}

export interface Seams {
  w: number;
  h: number;
  hit: P2;
  seed: number;
}
/** The cracks a page of that size had when it was hit there, in its own css px. */
export function cracks({ w, h, hit, seed }: Seams, margin: number): P2[][] {
  const lines: P2[][] = [];
  const inside = (p: P2) => p[0] > -margin + 1 && p[0] < w + margin - 1 && p[1] > -margin + 1 && p[1] < h + margin - 1;
  for (const { poly } of cells(w, h, hit, seed, margin)) {
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      if ((a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])) && (inside(a) || inside(b))) lines.push(broken(a, b));
    });
  }
  return lines;
}

export const PAGE_VERT = /* glsl */ `
layout(location=0) in vec4 p; layout(location=1) in vec3 n; // place, depth (0 top, 1 underside), nearness to an edge | normal, which piece
uniform sampler2D uPose; uniform vec2 uHalf; uniform float uThick;
out vec3 vP, vN; out vec2 vU; out float vE, vS; flat out vec3 vI;
vec3 rot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main(){
  int id = int(n.z + .5);
  vec4 a = texelFetch(uPose, ivec2(id, 0), 0), q = texelFetch(uPose, ivec2(id, 1), 0), h = texelFetch(uPose, ivec2(id, 2), 0);
  vec3 l = vec3((p.xy - h.xy) * (1. - .05 * p.z * step(.001, h.z)), -p.z * uThick), m = dot(n.xy, n.xy) > .1 ? vec3(n.xy, 0.) : vec3(0., 0., 1. - 2. * p.z);
  vP = a.xyz + rot(q, l); vN = rot(q, m);
  // at rest, neighbours must land on exactly the same points, or light shows through the joins
  if (q.w == 1. && a.z == 0.) vP = vec3(p.xy, -p.z * uThick);
  vU = vec2(p.x, -p.y) / uHalf * .5 + .5; vE = p.w; vS = dot(n.xy, n.xy) > .1 ? 1. : p.z * 2.; vI = vec3(h.zw, a.w);
  gl_Position = project(vP);
}`;
export const PAGE_FRAG = /* glsl */ `
in vec3 vP, vN; in vec2 vU; in float vE, vS; flat in vec3 vI; // loose, crack, seed
uniform sampler2D uTex; uniform float uLive;
out vec4 o;
void main(){
  vec4 t = texture(uTex, vU);
  vec3 N = normalize(vN);
  vec3 sun = normalize(vec3(-.36, .5, 1.));
  float day = max(dot(N, sun), 0.) / sun.z, up = N.z * .5 + .5, k0 = clamp(-vP.z / 9., 0., 1.);
  vec3 mint = MINT * F[8].x * 3.2;
  if (vS < .5) {
    vec3 paint = pow(t.rgb, vec3(2.2));
    vec3 c = paint * mix(.18 + .30 * up + .52 * min(day, 1.5), 1., 1. - vI.x) * mix(1., .55, k0) + mint * paint * (1. - up) * .8;
    float w = fwidth(vE), line = smoothstep(1. - .012 - w * 1.6, 1. - w * .4, vE) * vI.y;
    if (uLive < .001 && vI.y < .004) { o = vec4(t.rgb, 0.); return; } // see screen.ts: nothing is to be done to it
    vec3 s = show(fog(c, vP.z)).rgb;
    s = mix(t.rgb, s, max(uLive, 1. - step(vI.x, .0)));
    s = mix(s, mix(vec3(.03, .13, .08), vec3(.30, .82, .54), smoothstep(.3, .9, vI.y) * (1. - uLive)), line * .9);
    s += vec3(.498, .957, .69) * pow(clamp(vE, 0., 1.), 14.) * vI.y * vI.y * .16 * (1. - uLive);
    o = vec4(s, uLive < .001 && vE < .9 ? 0. : 1.); // only the crack itself is smoothed while it is still a page
    return;
  }
  // the broken side: chalk, with mint coming up from below
  vec2 g = vec2(vU.x * 260. + vU.y * 190., vP.z * 38.);
  float grain = hash2(floor(g * 1.3) + vI.z) * .5 + hash2(floor(g * .45)) * .5;
  vec3 core = BONE * (.52 + .34 * grain);
  float low = vS > 1.5 ? 1. : clamp(1. - N.z, 0., 1.);
  vec3 c = core * (.10 + .30 * up + .42 * day) * mix(1., .55, k0) + core * mint * low * (.45 + .4 * max(-N.y, 0.));
  o = show(fog(c, vP.z));
}`;

export class Slab {
  pieces: Piece[] = [];
  private vao: WebGLVertexArrayObject;
  private vbo: WebGLBuffer | null = null;
  private count = 0;
  private pose: WebGLTexture;
  private data = new Float32Array(0);
  private tex: WebGLTexture;
  private half: P2 = [1, 1];
  /** 0 while it is a page, 1 once it is rubble. */
  live = 0;
  thick = 0.3;
  /** What it was cut with, which is all it takes to find the same cracks again. */
  cutBy: Seams | null = null;

  constructor(private gl: GL, private prog: Program) {
    this.vao = gl.createVertexArray()!;
    this.pose = gl.createTexture()!;
    this.tex = gl.createTexture()!;
  }

  /** `draw` paints the page in css px, on a canvas that reaches `margin` px past every edge of the screen. */
  paint(W: number, H: number, margin: number, dpr: number, draw: (x: CanvasRenderingContext2D) => void) {
    const { gl } = this;
    const c = document.createElement('canvas');
    const k = Math.min(dpr, 2, 4000 / Math.max(W + margin * 2, H + margin * 2));
    c.width = Math.round((W + margin * 2) * k);
    c.height = Math.round((H + margin * 2) * k);
    const x = c.getContext('2d')!;
    x.setTransform(c.width / (W + margin * 2), 0, 0, c.height / (H + margin * 2), 0, 0);
    x.translate(margin, margin);
    draw(x);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Cut it. `k` is how many css px one unit covers. */
  cut(W: number, H: number, margin: number, k: number, hit: P2, seed: number, even = false) {
    const { gl } = this;
    const rnd = seeded(seed + 99);
    const X = (x: number) => (x - W / 2) / k;
    const Y = (y: number) => (H / 2 - y) / k;
    this.half = [(W / 2 + margin) / k, (H / 2 + margin) / k];
    this.cutBy = { w: Math.round(W), h: Math.round(H), hit: [Math.round(hit[0]), Math.round(hit[1])], seed };
    const all = cells(W, H, hit, seed, margin, even).map((c) => {
      const ring: P2[] = [];
      c.poly.forEach((a, i) => {
        const line = broken(a, c.poly[(i + 1) % c.poly.length]);
        for (let j = 0; j < line.length - 1; j += 1) ring.push(line[j]);
      });
      return { ring, rim: c.rim };
    });
    const v = new Float32Array(all.reduce((n, c) => n + c.ring.length, 0) * 12 * 7);
    let o = 0;
    const put = (x: number, y: number, z: number, edge: number, nx: number, ny: number, id: number) => {
      v[o] = x;
      v[o + 1] = y;
      v[o + 2] = z;
      v[o + 3] = edge;
      v[o + 4] = nx;
      v[o + 5] = ny;
      v[o + 6] = id;
      o += 7;
    };
    this.pieces = all.map(({ ring, rim }, id) => {
      let [cx, cy, area] = [0, 0, 0];
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const s = a[0] * b[1] - b[0] * a[1];
        area += s;
        cx += (a[0] + b[0]) * s;
        cy += (a[1] + b[1]) * s;
      });
      cx /= 3 * area;
      cy /= 3 * area;
      const n = ring.length;
      const side = area > 0 ? 1 : -1;
      const [mx, my] = [X(cx), Y(cy)];
      for (let i = 0; i < n; i += 1) {
        const a = ring[i];
        const b = ring[i + 1 === n ? 0 : i + 1];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nx = ((b[1] - a[1]) / l) * side;
        const ny = ((b[0] - a[0]) / l) * side; // y runs the other way in the world
        const [ax, ay, bx, by] = [X(a[0]), Y(a[1]), X(b[0]), Y(b[1])];
        put(mx, my, 0, 0, 0, 0, id); put(ax, ay, 0, 1, 0, 0, id); put(bx, by, 0, 1, 0, 0, id);
        put(mx, my, 1, 0, 0, 0, id); put(bx, by, 1, 1, 0, 0, id); put(ax, ay, 1, 1, 0, 0, id);
        put(ax, ay, 0, 1, nx, ny, id); put(ax, ay, 1, 1, nx, ny, id); put(bx, by, 1, 1, nx, ny, id);
        put(ax, ay, 0, 1, nx, ny, id); put(bx, by, 1, 1, nx, ny, id); put(bx, by, 0, 1, nx, ny, id);
      }
      const far = Math.hypot(cx - hit[0], cy - hit[1]);
      return {
        x: X(cx), y: Y(cy), r: Math.sqrt(Math.abs(area) / 2) / k, rim, far, rnd: [rnd(), rnd(), rnd(), rnd()], pos: [X(cx), Y(cy), 0], q: [0, 0, 0, 1], v: [0, 0, 0],
        axis: [rnd() - 0.5, rnd() - 0.5, (rnd() - 0.5) * 0.5], spin: 0, wait: 0, loose: false, glow: 0,
      } satisfies Piece;
    });
    this.count = v.length / 7;
    if (this.vbo) gl.deleteBuffer(this.vbo);
    gl.bindVertexArray(this.vao);
    this.vbo = buffer(gl, v);
    attribute(gl, 0, 4, gl.FLOAT, 28, 0);
    attribute(gl, 1, 3, gl.FLOAT, 28, 16);
    gl.bindVertexArray(null);
    this.data = new Float32Array(this.pieces.length * 12);
    this.live = 0;
  }

  /**
   * It gives a little under a finger or a cursor before it goes, and something is already pushing at it from below.
   * `at` and `hint` in world units, the forces 0 to 1, `t` the clock.
   */
  lean(at: P2 | null, force: number, hint: P2, hintForce: number, reach: number, t: number) {
    for (const p of this.pieces) {
      const near = at ? Math.exp(-(((p.x - at[0]) ** 2 + (p.y - at[1]) ** 2) / 0.62)) * force : 0;
      const h = Math.exp(-(((p.x - hint[0]) ** 2 + (p.y - hint[1]) ** 2) / (reach * reach))) * hintForce;
      const beat = h * (0.72 + 0.28 * Math.sin(t * 2.3 + p.rnd[2] * 5));
      p.pos[2] = -near * 0.1 * (0.6 + p.rnd[0] * 0.8) + beat * 0.055 * (p.rnd[3] - 0.25);
      p.q = near > beat && near > 0.01 && at ? turn([-(p.y - at[1]), p.x - at[0], 0.001], -near * 0.16 * (0.4 + p.rnd[1])) : beat > 0.01 ? turn(p.axis, beat * 0.085) : [0, 0, 0, 1];
      p.glow = Math.min(1, Math.max(near * 1.35, beat * 1.1));
    }
  }

  /** The blow. Cracks run out from it; what they reach drops, nearest first. */
  hit() {
    for (const p of this.pieces) {
      p.wait = p.far / 2600 + p.rnd[2] * 0.05;
      p.loose = true;
      p.v = [0, 0, 0];
      p.spin = 0;
    }
  }

  step(dt: number, t: number) {
    this.live = ease(t / 0.18);
    for (const p of this.pieces) {
      const s = t - p.wait;
      if (s < 0) continue;
      const jolt = Math.min(1, s / 0.07);
      const hold = p.rim ? Infinity : 0.1 + (p.far / 900) * 0.4 + p.rnd[0] * 0.24;
      p.glow = Math.max(0, 1 - Math.max(0, s - 0.5) * 1.4);
      if (s < hold) {
        const lift = p.rim ? 0.35 : 1;
        p.pos = [p.x, p.y, -jolt * (0.03 + 0.11 * p.rnd[1]) * lift - Math.min(s, 0.5) * 0.1 * lift];
        p.q = turn(p.axis, jolt * (0.05 + 0.1 * p.rnd[2]) * lift);
        continue;
      }
      if (!p.spin) {
        p.spin = (0.7 + 2.6 * p.rnd[3]) / Math.max(0.5, p.r * 1.3);
        const out = 0.5 / (0.35 + Math.hypot(p.x, p.y));
        p.v = [p.x * out * (p.rnd[0] - 0.2), p.y * out * (p.rnd[1] - 0.2), -0.6];
      }
      p.v[2] -= 21 * dt;
      p.pos = [p.pos[0] + p.v[0] * dt, p.pos[1] + p.v[1] * dt, p.pos[2] + p.v[2] * dt];
      p.q = mulq(turn(p.axis, p.spin * dt), p.q);
    }
  }

  /** Where every piece comes to rest: spread over a floor at `z`, `hw` by `hh` units, face up, some on top of others. */
  settle(z: number, hw: number, hh: number) {
    const G = 2.399963;
    this.pieces.forEach((p, i) => {
      const r = Math.sqrt((i + 0.5) / this.pieces.length);
      const a = i * G + 1.1;
      p.pos = [Math.cos(a) * r * hw + (p.rnd[0] - 0.5) * 0.5, Math.sin(a) * r * hh + (p.rnd[1] - 0.5) * 0.5, z + this.thick + p.rnd[2] * 0.35];
      p.q = mulq(turn([p.rnd[0] - 0.5, p.rnd[1] - 0.5, 0], (p.rnd[2] - 0.3) * 0.34), turn([0, 0, 1], (p.rnd[3] - 0.5) * 3.4));
      p.glow = 0;
    });
    this.live = 1;
  }

  /** Back into place. `u` runs 0 to 1; `from` is where each piece was lying. */
  mend(u: number, from: { pos: [number, number, number]; q: [number, number, number, number] }[], lead: number) {
    this.pieces.forEach((p, i) => {
      const s = ease((u - (1 - Math.min(1, p.far / 900)) * 0.32 - p.rnd[0] * 0.12) / 0.5);
      const f = from[i];
      const home: P2 = [p.x, p.y];
      const swirl = Math.sin(s * Math.PI) * 0.7;
      p.pos = [f.pos[0] + (home[0] - f.pos[0]) * s + swirl * (p.rnd[1] - 0.5), f.pos[1] + (home[1] - f.pos[1]) * s + swirl * (p.rnd[2] - 0.5), f.pos[2] * (1 - s) - (1 - s) * lead];
      const d = f.q[3] < 0 ? -1 : 1;
      const q = [f.q[0] * d * (1 - s), f.q[1] * d * (1 - s), f.q[2] * d * (1 - s), f.q[3] * d * (1 - s) + s];
      const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
      p.q = [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
      p.glow = s > 0.96 ? 1 - ease((u - 0.86) / 0.14) : 0;
    });
    this.live = 1 - ease((u - 0.88) / 0.12);
  }

  draw(live = this.live, prog = this.prog) {
    const { gl, pieces, data } = this;
    const n = pieces.length;
    if (!n) return;
    pieces.forEach((p, i) => {
      data.set([p.pos[0], p.pos[1], p.pos[2], i], i * 4);
      data.set(p.q, (n + i) * 4);
      data.set([p.x, p.y, live, p.glow], (n * 2 + i) * 4);
    });
    gl.useProgram(prog.p);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.pose);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 3, 0, gl.RGBA, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(prog.u.uTex, 0);
    gl.uniform1i(prog.u.uPose, 1);
    gl.uniform2f(prog.u.uHalf, this.half[0], this.half[1]);
    gl.uniform1f(prog.u.uThick, this.thick);
    gl.uniform1f(prog.u.uLive, live);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.count);
  }
}
