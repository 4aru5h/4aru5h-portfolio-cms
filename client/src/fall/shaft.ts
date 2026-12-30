/** The shaft and the name standing in it. Light was traced once, in three groups, and is mixed here. */
import { attribute, buffer, type GL, type Program } from './gl';

const files = import.meta.glob(['./baked/*.avif', './baked/*.webp'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const url = (name: string) => files[`./baked/${name}`];

export interface World {
  W: number;
  H: number;
  D: number;
  L: number;
  size: [number, number];
  parts: Record<'crown' | 'deep', { solid: number; large: number; beams: number; glow: number; scale: Record<'sky' | 'deep' | 'lamps', number> }>;
  towers: { scale: number[]; top: number; glyphs: { mint: boolean; pts: number[][]; u: number[][]; cap: number[]; tri: number[] }[] };
}
interface Part {
  vao: WebGLVertexArrayObject;
  beam: WebGLVertexArrayObject;
  halo: WebGLVertexArrayObject;
  solid: number;
  /** How many of those, at the start, can still be told apart from far above. */
  large: number;
  /** How many of those, at the end, are beams right across the shaft. */
  beams: number;
  glow: number;
  tex: WebGLTexture[];
  scale: number[];
}
export interface Shaft {
  world: World;
  parts: Record<'crown' | 'deep', Part | null>;
  /** How many units of a tower's outline one unit of u covers. */
  side: number;
  towers: { vao: WebGLVertexArrayObject; count: number; caps: number; tex: WebGLTexture; glyphs: number };
}

const STRIDE = 24;

interface Grey {
  w: number;
  h: number;
  grey: Uint8Array;
}
/** One reader for all the light maps, on a thread of its own. It is let go once they have all been read. */
function reader() {
  const waiting = new Map<number, (g: Grey | null) => void>();
  let worker: Worker | null = null;
  const drop = () => {
    waiting.forEach((done) => done(null));
    waiting.clear();
    worker?.terminate();
    worker = null;
  };
  try {
    if (typeof OffscreenCanvas !== 'undefined') worker = new Worker(new URL('./light.worker.ts', import.meta.url), { type: 'module' });
  } catch { /* read them here instead */ }
  if (worker) {
    worker.onerror = drop;
    worker.onmessage = ({ data }: MessageEvent<Partial<Grey> & { id: number }>) => {
      waiting.get(data.id)?.(data.grey ? (data as Grey) : null);
      waiting.delete(data.id);
    };
  }
  let id = 0;
  return {
    /** The page does the fetching, because index.html has already sent for the first of them. */
    read: async (src: string) => {
      if (!worker) return null;
      const file = await (await fetch(src)).arrayBuffer();
      return new Promise<Grey | null>((done) => {
        if (!worker) return done(null);
        waiting.set((id += 1), done);
        worker.postMessage({ id, file }, [file]);
      });
    },
    drop,
  };
}

async function light(gl: GL, from: ReturnType<typeof reader>, name: string): Promise<WebGLTexture> {
  const here = async (type: 'avif' | 'webp') => {
    const blob = await (await fetch(url(`${name}.${type}`))).blob();
    return createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(blob));
  };
  const read = await from.read(url(`${name}.avif`));
  const img = read ? null : await here('avif').catch(() => here('webp'));
  const t = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (read) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, read.w, read.h, 0, gl.RED, gl.UNSIGNED_BYTE, read.grey);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img!);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  img?.close();
  return t;
}

/** Where a light does not reach at all. */
function dark(gl: GL): WebGLTexture {
  const t = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  return t;
}

const unpack = (data: string) => {
  const text = atob(data.slice(data.indexOf(',') + 1));
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i);
  return out;
};

/** `first` is told once the top can be shown; `quiet` is waited for before the rest is brought in. */
export async function loadShaft(gl: GL, aspect: 'tall' | 'wide', first: (s: Shaft) => void, quiet: () => Promise<void>): Promise<Shaft> {
  const from = reader();
  const { default: top } = await (aspect === 'tall' ? import('./baked/tall-crown') : import('./baked/wide-crown'));
  const world = top.info as unknown as World;
  const part = async (name: 'crown' | 'deep', rows: string): Promise<Part> => {
    const tex = await Promise.all((['sky', 'deep', 'lamps'] as const).map((g) => (world.parts[name].scale[g] ? light(gl, from, `${aspect}-${name}-${g}`) : dark(gl))));
    const { solid, large, beams, glow, scale } = world.parts[name];
    const b = buffer(gl, unpack(rows));
    const make = (from: number) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      attribute(gl, 0, 4, gl.SHORT, STRIDE, from * STRIDE, 1, true);
      attribute(gl, 1, 4, gl.SHORT, STRIDE, from * STRIDE + 8, 1, true);
      attribute(gl, 2, 4, gl.UNSIGNED_SHORT, STRIDE, from * STRIDE + 16, 1, true);
      gl.bindVertexArray(null);
      return vao;
    };
    return { vao: make(0), beam: make(solid - beams), halo: make(solid), solid, large, beams, glow, tex, scale: [scale.sky, scale.deep, scale.lamps] };
  };
  const [crown, tex] = await Promise.all([part('crown', top.rows), light(gl, from, `${aspect}-towers`)]);
  const { pts, u } = world.towers.glyphs[0];
  const side = Math.hypot(pts[0][2] - pts[0][0], pts[0][3] - pts[0][1]) / (u[0][1] - u[0][0]);
  const shaft: Shaft = { world, side, parts: { crown, deep: null }, towers: towers(gl, world, tex) };
  first(shaft);
  await quiet();
  const { default: rest } = await (aspect === 'tall' ? import('./baked/tall-deep') : import('./baked/wide-deep'));
  shaft.parts.deep = await part('deep', rest.rows);
  from.drop();
  return shaft;
}

/** Sides first, then the tops. Rows: x y z, nx ny, u v (or 9 for a top), which glyph + mint/2. */
function towers(gl: GL, world: World, tex: WebGLTexture): Shaft['towers'] {
  const { glyphs, top } = world.towers;
  const sides = glyphs.reduce((n, g) => n + g.pts.reduce((m, p) => m + p.length / 2, 0), 0) * 12;
  const caps = glyphs.reduce((n, g) => n + g.tri.length, 0);
  const v = new Float32Array((sides + caps) * 8);
  let o = 0;
  const put = (x: number, y: number, z: number, nx: number, ny: number, u: number, t: number, id: number) => {
    v[o] = x;
    v[o + 1] = y;
    v[o + 2] = z;
    v[o + 3] = nx;
    v[o + 4] = ny;
    v[o + 5] = u;
    v[o + 6] = t;
    v[o + 7] = id;
    o += 8;
  };
  const deep = [top, -world.L, -30];
  glyphs.forEach((g, gi) => {
    const id = gi + (g.mint ? 0.5 : 0);
    g.pts.forEach((pts, ci) => {
      const n = pts.length / 2;
      // which way each length of the outline faces
      const face = new Float32Array(n * 2);
      let area = 0;
      for (let i = 0; i < n; i += 1) {
        const j = ((i + 1) % n) * 2;
        const dx = pts[j] - pts[i * 2];
        const dy = pts[j + 1] - pts[i * 2 + 1];
        const l = Math.hypot(dx, dy) || 1;
        face[i * 2] = dy / l;
        face[i * 2 + 1] = -dx / l;
        area += pts[i * 2] * pts[j + 1] - pts[j] * pts[i * 2 + 1];
      }
      const hole = g.pts.some((c, k) => k !== ci && within(pts[0], pts[1], c));
      const sign = area > 0 !== hole ? 1 : -1;
      for (let i = 0; i < n; i += 1) {
        const [p, q] = [((i + n - 1) % n) * 2, ((i + 1) % n) * 2];
        const [fx, fy] = [face[i * 2], face[i * 2 + 1]];
        // corners stay sharp, curves run on
        const [before, after] = [fx * face[p] + fy * face[p + 1] > 0.8 ? 1 : 0, fx * face[q] + fy * face[q + 1] > 0.8 ? 1 : 0];
        const [ax, ay, bx, by] = [(fx + face[p] * before) * sign, (fy + face[p + 1] * before) * sign, (fx + face[q] * after) * sign, (fy + face[q + 1] * after) * sign];
        const [x0, y0, x1, y1, u0, u1] = [pts[i * 2], pts[i * 2 + 1], pts[q], pts[q + 1], g.u[ci][i], g.u[ci][i + 1]];
        for (let k = 0; k < 2; k += 1) {
          const t0 = k;
          put(x0, y0, deep[k], ax, ay, u0, t0, id); put(x1, y1, deep[k], bx, by, u1, t0, id); put(x1, y1, deep[k + 1], bx, by, u1, 1, id);
          put(x0, y0, deep[k], ax, ay, u0, t0, id); put(x1, y1, deep[k + 1], bx, by, u1, 1, id); put(x0, y0, deep[k + 1], ax, ay, u0, 1, id);
        }
      }
    });
  });
  glyphs.forEach((g, gi) => {
    for (const i of g.tri) put(g.cap[i * 2], g.cap[i * 2 + 1], top, 0, 0, 0, 9, gi + (g.mint ? 0.5 : 0));
  });
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  buffer(gl, v);
  attribute(gl, 0, 3, gl.FLOAT, 32, 0);
  attribute(gl, 1, 2, gl.FLOAT, 32, 12);
  attribute(gl, 2, 3, gl.FLOAT, 32, 20);
  gl.bindVertexArray(null);
  return { vao, count: sides, caps, tex, glyphs: glyphs.length };
}
function within(x: number, y: number, c: number[]) {
  let hit = false;
  for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) if (c[i + 1] > y !== c[j + 1] > y && x < ((c[j] - c[i]) * (y - c[i + 1])) / (c[j + 1] - c[i + 1]) + c[i]) hit = !hit;
  return hit;
}

export const WALL_VERT = /* glsl */ `
layout(location=0) in ivec4 a; layout(location=1) in ivec4 b; layout(location=2) in uvec4 c;
uniform vec4 uRing; // where its top is, mirrored x, mirrored y
uniform vec2 uSize;
out vec2 vL, vU; out vec3 vP; flat out vec4 vD; flat out vec2 vG; flat out vec3 vN;
vec3 ax(int i){ vec3 v = vec3(0.); v[i >> 1] = (i & 1) == 0 ? 1. : -1.; return v; }
void main(){
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec3 u = ax(b.y & 7), v = ax((b.y >> 3) & 7), n = ax((b.y >> 6) & 7), m = vec3(uRing.yz, 1.);
  vec2 d = vec2(float(a.w), float(b.x)) / 1600.;
  vec3 o = vec3(a.xyz) / 1600.;
  vP = (o + u * d.x * k.x + v * d.y * k.y) * m + vec3(0., 0., uRing.x);
  vN = n * m;
  vL = k * d; vD = vec4(d, float(b.z), hash(dot(o, vec3(7.1, 3.3, 1.7)) + uRing.x)); vG = vec2(float(b.w & 255), float((b.w >> 8) & 255));
  vU = (vec2(c.xy) + .5 + k * (vec2(c.zw) - 1.)) / uSize;
  gl_Position = project(vP);
  if (dot(vN, CAM - vP) < 0. ) gl_Position = vec4(2., 2., 2., 1.);
}`;

export const WALL_FRAG = /* glsl */ `
float T(sampler2D s, vec2 u){ float v = texture(s, u).r; return v * v; }
in vec2 vL, vU; in vec3 vP; flat in vec4 vD; flat in vec2 vG; flat in vec3 vN;
uniform sampler2D uSky, uDeep, uLamps; uniform vec3 uScale;
out vec4 o;
void main(){
  int k = zone(vP.z), kind = int(vD.z + .5);
  float r = vD.w;
  if (kind == 2 || kind == 3) {
    // a lit door, or a lamp
    vec2 q = vL / vD.xy;
    vec3 c = kind == 3 ? BONE : r < .72 ? MINT : BONE;
    float on = kind == 3 ? 1. : .55 + .45 * smoothstep(1., .0, abs(q.x - .5) * 1.4) ;
    on *= r > .94 ? step(.35, fract(sin(floor(TIME * 9.) * 12.3 + r * 90.) * 43.)) : 1.;
    o = show(fog(c * on * F[k + 2].w * 1.7, vP.z));
    return;
  }
  vec3 irr = vec3(T(uSky, vU), T(uDeep, vU), T(uLamps, vU)) * uScale;
  vec3 light = irr.x * F[k + 2].rgb + irr.y * F[k + 3].rgb + irr.z * F[k + 2].w * mix(MINT, BONE, .45);
  float open = clamp(irr.x * .5 + irr.y * .6 + irr.z, 0., 1.);
  float px = max(fwidth(vL.x), fwidth(vL.y)), e = min(min(vL.x, vL.y), min(vD.x - vL.x, vD.y - vL.y));
  float tone = .72 + .56 * r, gloss = fract(r * 17.3);
  if (kind == 1) {
    // rows of shut doors, sunk a little, each with a line of light on its sill
    vec2 g = vL / vD.xy * vG, id = floor(g), q = fract(g), w = fwidth(g);
    float near = smoothstep(.5, .12, max(w.x, w.y));
    vec2 a = smoothstep(vec2(.2, .17) - w, vec2(.2, .17) + w, q) * smoothstep(vec2(.8, .83) + w, vec2(.8, .83) - w, q);
    float door = a.x * a.y, h = hash2(id + r * 50.);
    float sill = door * smoothstep(.76 - w.y, .8, q.y);
    float leaf = door * smoothstep(.03 + w.x, .0, abs(q.x - .5));
    tone *= mix(1., mix(.34 + .2 * h, .9, sill) * (1. - leaf * .5), door * near) * mix(1., .8, (1. - near) * .5);
    gloss = mix(gloss, 1., door * near * .7);
  }
  vec3 albedo = vec3(.092, .094, .092) * tone * F[k + 3].w;
  float rim = smoothstep(.013 + px, .0, e) * smoothstep(.05, .012, px);
  vec3 V = normalize(CAM - vP), R = reflect(-V, vN);
  vec3 c = light * (albedo + rim * .1);
  // lacquer: at a low angle it mirrors what is above or below
  float f = pow(1. - max(dot(vN, V), 0.), 4.);
  c += f * (.1 + .9 * gloss) * (F[k + 3].rgb * smoothstep(.45, 1., -R.z) * .30 + F[k + 2].rgb * smoothstep(.5, 1., R.z) * .05) * (.25 + open);
  // the torch: your finger, or the cursor
  vec3 t = TORCH.xyz - vP; float d = length(t);
  c += BONE * TORCH.w * (max(dot(vN, t / d), 0.) * (.12 + albedo * 2.6) + rim * .5) * 1.5 / (1. + d * d * .9);
  c += FLASH * MINT * (albedo * 3. + rim * .3) * (.15 + open);
  o = show(fog(c, vP.z));
}`;

export const HALO_VERT = /* glsl */ `
layout(location=0) in ivec4 a; layout(location=1) in ivec4 b;
uniform vec4 uRing;
out vec2 vQ; flat out vec4 vC; flat out float vZ;
vec3 ax(int i){ vec3 v = vec3(0.); v[i >> 1] = (i & 1) == 0 ? 1. : -1.; return v; }
void main(){
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec3 u = ax(b.y & 7), v = ax((b.y >> 3) & 7), m = vec3(uRing.yz, 1.);
  vec2 d = vec2(float(a.w), float(b.x)) / 1600.;
  vec3 o = vec3(a.xyz) / 1600., p = (o + u * d.x * .5 + v * d.y * .5) * m + vec3(0., 0., uRing.x);
  float r = hash(dot(o, vec3(7.1, 3.3, 1.7)) + uRing.x);
  float s = b.z == 3 ? 0. : .19;
  vec4 at = project(p); at.xy += k * s / (VIEW * .5);
  gl_Position = s > 0. ? at : vec4(2., 2., 2., 1.);
  gl_Position.z -= .0004 * at.w;
  vQ = k; vZ = p.z; vC = vec4(r < .72 ? MINT : BONE, 1.);
}`;
export const HALO_FRAG = /* glsl */ `
in vec2 vQ; flat in vec4 vC; flat in float vZ; out vec4 o;
void main(){ int k = zone(vZ); float d = dot(vQ, vQ); if (d > 1.) discard; o = vec4(vC.rgb * F[k + 2].w * pow(1. - d, 2.5) * .10 * pow(1. - haze(vZ, k), 2.), 0.); }`;

export const TOWER_VERT = /* glsl */ `
layout(location=0) in vec3 p; layout(location=1) in vec2 n; layout(location=2) in vec3 t;
uniform float uRise[8];
out vec3 vP; out vec2 vN, vU; flat out float vCap, vMint; out float vDown;
void main(){
  int g = int(t.z);
  float low = (1. - uRise[g]);
  vP = vec3(p.xy, p.z - low * 40.); vN = n; vU = t.xy; vCap = step(5., t.y); vMint = step(.25, fract(t.z)); vDown = -.55 - p.z;
  gl_Position = project(vP);
}`;
export const TOWER_FRAG = /* glsl */ `
in vec3 vP; in vec2 vN, vU; flat in float vCap, vMint; in float vDown;
uniform sampler2D uTex; uniform vec3 uScale; uniform float uSide; // css px of perimeter per unit of u
out vec4 o;
void main(){
  int k = zone(vP.z);
  float lit = F[k + 2].r / .888;
  vec3 paint = mix(BONE, MINT, vMint);
  if (vCap > .5) {
    vec3 t = TORCH.xyz - vP; float d = length(t);
    o = show(fog(paint * (.02 + .98 * min(lit, 1.)) + paint * TORCH.w * .12 / (1. + d * d), vP.z));
    return;
  }
  vec3 irr;
  for (int i = 0; i < 3; i++) { float v = texture(uTex, vec2(vU.x, (float(i) + clamp(1. - vU.y, .004, .996)) / 3.)).r; irr[i] = v * v * uScale[i]; }
  vec3 N = normalize(vec3(vN, 0.)), V = normalize(CAM - vP), R = reflect(-V, N);
  // storeys, and a few rooms with the light on
  vec2 g = vec2(vU.x * uSide / .075, vDown / .17), id = floor(g), q = fract(g), w = fwidth(g);
  float near = smoothstep(.7, .15, max(w.x, w.y));
  float line = smoothstep(.06 + w.y, .0, min(q.y, 1. - q.y)) * near;
  vec2 b = smoothstep(vec2(.22, .3) - w, vec2(.22, .3) + w, q) * smoothstep(vec2(.78, .74) + w, vec2(.78, .74) - w, q);
  float h = hash2(id + 3.), room = b.x * b.y * near * step(.925, h) * smoothstep(1.5, 5., vDown);
  vec3 light = irr.x * F[k + 2].rgb + irr.y * F[k + 3].rgb + irr.z * F[k + 2].w * mix(MINT, BONE, .45);
  // the paint runs over the edge and wears off on the way down
  float worn = exp(-vDown * .9);
  vec3 albedo = mix(vec3(.085), paint * .34, worn) * (1. - line * .45) * mix(1., .55, b.x * b.y * near * (1. - worn));
  vec3 c = light * albedo;
  float f = pow(1. - max(dot(N, V), 0.), 4.);
  c += f * F[k + 3].rgb * smoothstep(.4, 1., -R.z) * .34;
  c += mix(MINT, BONE, step(.96, h)) * room * F[k + 2].w * .9;
  vec3 t = TORCH.xyz - vP; float d = length(t);
  c += BONE * TORCH.w * (max(dot(N, t / d), 0.) * (.1 + albedo * 2.)) * 1.5 / (1. + d * d * .9) + FLASH * MINT * albedo * 2.;
  o = show(fog(c, vP.z));
}`;

/** `clear` are depths that need an open view: no beam is drawn in the rings around them. */
export function drawWalls(gl: GL, P: Program, H: Program, s: Shaft, camZ: number, far: number, clear: number[]) {
  const { L, size } = s.world;
  const rings: { part: Part; z: number; mx: number; my: number; open: boolean }[] = [];
  const top = 0.35;
  const from = Math.max(0, Math.floor((top - camZ) / L));
  for (let i = from; top - i * L > camZ - far; i += 1) {
    const part = i ? s.parts.deep : s.parts.crown;
    if (part) rings.push({ part, z: top - i * L, mx: i && (i * 7) % 3 === 1 ? -1 : 1, my: i && i % 2 ? 1 : i ? -1 : 1, open: clear.some((d) => d > i * L - 2 && d < (i + 1) * L + 7) });
  }
  gl.useProgram(P.p);
  gl.uniform2f(P.u.uSize, size[0], size[1]);
  gl.uniform1i(P.u.uSky, 0);
  gl.uniform1i(P.u.uDeep, 1);
  gl.uniform1i(P.u.uLamps, 2);
  for (const r of rings) {
    r.part.tex.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    gl.uniform3fv(P.u.uScale, r.part.scale);
    gl.uniform4f(P.u.uRing, r.z, r.mx, r.my, 0);
    gl.bindVertexArray(r.part.vao);
    const far = camZ - r.z > 40;
    if (!r.open) {
      gl.bindVertexArray(r.part.beam);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.part.beams);
      gl.bindVertexArray(r.part.vao);
    }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, far ? r.part.large : r.part.solid - r.part.beams);
    gl.bindVertexArray(r.part.halo);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.part.glow);
  }
  return () => {
    gl.useProgram(H.p);
    for (const r of rings) {
      if (camZ - r.z > 60) break; // too far for a lamp to have a glow
      gl.uniform4f(H.u.uRing, r.z, r.mx, r.my, 0);
      gl.bindVertexArray(r.part.halo);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.part.glow);
    }
  };
}
export function drawTowers(gl: GL, P: Program, s: Shaft, rise: Float32Array) {
  const t = s.towers;
  gl.useProgram(P.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.uniform1i(P.u.uTex, 0);
  gl.uniform3fv(P.u.uScale, s.world.towers.scale);
  gl.uniform1fv(P.u.uRise, rise);
  gl.uniform1f(P.u.uSide, s.side);
  gl.bindVertexArray(t.vao);
  gl.drawArrays(gl.TRIANGLES, 0, t.count + t.caps);
}
