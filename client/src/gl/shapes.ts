/**
 * Everything the dots can become. A shape is a list of dots, eight floats each:
 *
 *   x y z  radius  |  nx ny nz  tint
 *
 * Positions run -1..1 across the shape's width. A zero normal means "unlit" (always full size).
 * With a normal, the shader sizes the dot by how much light it catches, the way a halftone print
 * does, and hides it when it faces away. That is what makes a cloud of dots read as a solid.
 * tint 0 is ink, 1 is the accent colour. Some modes reuse the normal; see MODE.
 */
import { TREE } from './nodes';

export const FLOATS = 8;

/** How a shape moves while it stands. Mirrored in the vertex shader. */
export const MODE = {
  still: 0,
  /** Rings turn against each other. */
  rings: 1,
  /** Heights breathe, measured up from the base. */
  bars: 2,
  /** Dots with tint >= 2 travel from their position to their normal. */
  packets: 3,
  /** The normal's y is a second height: the retuned pitch. */
  pitch: 4,
  /** A band of light crosses the letters. */
  sweep: 5,
} as const;

export interface Shape {
  data: Float32Array;
  /** Size of the shape in its own units, for fitting it to a stage. */
  w: number;
  h: number;
  mode: number;
  yaw: number;
  pitch: number;
  /** Where the bars stand. */
  base?: number;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Dots {
  private v: number[] = [];
  get count() {
    return this.v.length / FLOATS;
  }
  add(x: number, y: number, z: number, r: number, nx = 0, ny = 0, nz = 0, tint = 0) {
    this.v.push(x, y, z, r, nx, ny, nz, tint);
  }
  /** Exactly n dots in random order, so drawing only the first half still shows the whole shape. */
  seal(n: number, seed: number): Float32Array {
    const r = rng(seed);
    const have = this.count;
    const order = Array.from({ length: have }, (_, i) => i);
    for (let i = have - 1; i > 0; i -= 1) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const out = new Float32Array(n * FLOATS);
    for (let i = 0; i < n; i += 1) {
      const from = order[i < have ? i : Math.floor(r() * have)] * FLOATS;
      for (let k = 0; k < FLOATS; k += 1) out[i * FLOATS + k] = this.v[from + k];
      if (i >= have) out[i * FLOATS + 3] = 0; // spare dots hide inside the shape
    }
    return out;
  }
}

/** Dots spread evenly over a sphere. */
function sphere(d: Dots, x: number, y: number, z: number, R: number, n: number, tint: number, size = 0.5) {
  const step = R * Math.sqrt((4 * Math.PI) / n);
  for (let i = 0; i < n; i += 1) {
    const ny = 1 - (2 * (i + 0.5)) / n;
    const s = Math.sqrt(1 - ny * ny);
    const a = i * 2.399963;
    const nx = Math.cos(a) * s;
    const nz = Math.sin(a) * s;
    d.add(x + nx * R, y + ny * R, z + nz * R, step * size, nx, ny, nz, tint);
  }
}

// ---- the wordmark ---------------------------------------------------------------------------

export const WORD_FONT = '820 200px "Archivo Variable"';

/** The handle as solid letters. Portrait screens stack it two letters to a row. */
export function word(n: number, rows: string[]): Shape {
  const W = 480;
  const gap = 13;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.font = WORD_FONT;

  const set = rows.map((row) => {
    let x = 0;
    let left = 0;
    let right = 0;
    let up = 0;
    let down = 0;
    const glyphs = Array.from(row).map((ch, i, all) => {
      const m = ctx.measureText(ch);
      const at = x;
      if (i === 0) left = -m.actualBoundingBoxLeft;
      if (i === all.length - 1) right = x + m.actualBoundingBoxRight;
      up = Math.max(up, m.actualBoundingBoxAscent);
      down = Math.max(down, m.actualBoundingBoxDescent);
      x += m.width - 9;
      return { ch, at };
    });
    return { glyphs, left, up, scale: W / (right - left), tall: ((up + down) * W) / (right - left) };
  });
  const H = Math.ceil(set.reduce((s, r) => s + r.tall, 0) + gap * (rows.length - 1));
  canvas.width = W;
  canvas.height = H;
  ctx.font = WORD_FONT;
  ctx.textBaseline = 'alphabetic';
  let top = 0;
  for (const r of set) {
    ctx.setTransform(r.scale, 0, 0, r.scale, -r.left * r.scale, top + r.up * r.scale);
    for (const g of r.glyphs) {
      ctx.fillStyle = /[0-9]/.test(g.ch) ? '#ff0' : '#f00'; // green channel marks the digits
      ctx.fillText(g.ch, g.at, 0);
    }
    top += r.tall + gap;
  }
  const px = ctx.getImageData(0, 0, W, H).data;
  // 0 outside, 1 inside, 2 inside a digit
  const mask = new Uint8Array(W * H);
  let area = 0;
  for (let i = 0; i < mask.length; i += 1) {
    if (px[i * 4 + 3] < 128) continue;
    mask[i] = px[i * 4 + 1] > 127 ? 2 : 1;
    area += 1;
  }
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : mask[y * W + x]);

  const rim: [x: number, y: number, nx: number, ny: number, digit: number][] = [];
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const here = mask[y * W + x];
      if (!here || (at(x + 1, y) && at(x - 1, y) && at(x, y + 1) && at(x, y - 1))) continue;
      let gx = 0;
      let gy = 0;
      for (let j = -3; j <= 3; j += 1) {
        for (let i = -3; i <= 3; i += 1) {
          if (!at(x + i, y + j)) continue;
          gx -= i;
          gy -= j;
        }
      }
      const l = Math.hypot(gx, gy) || 1;
      rim.push([x, y, gx / l, gy / l, here - 1]);
    }
  }

  const d = new Dots();
  const u = 2 / W;
  const depth = 0.17;
  const step = Math.sqrt(area / (n * 0.7 * 0.866));
  let odd = false;
  for (let y = step / 2; y < H; y += step * 0.866) {
    odd = !odd;
    for (let x = odd ? step / 2 : step; x < W; x += step) {
      const m = at(Math.round(x), Math.round(y));
      if (m) d.add((x - W / 2) * u, (H / 2 - y) * u, depth, step * u * 0.47, 0, 0, 1, m - 1);
    }
  }
  const layers = Math.max(3, Math.round((depth * 2) / (step * u * 1.15)));
  const every = Math.max(1, Math.floor((rim.length * layers) / Math.max(1, n - d.count)) + 1);
  for (let k = 0; k < layers; k += 1) {
    for (let i = (k * 3) % every; i < rim.length; i += every) {
      const [x, y, nx, ny, digit] = rim[i];
      d.add((x - W / 2) * u, (H / 2 - y) * u, depth - ((k + 0.7) / layers) * depth * 2, step * u * 0.4, nx, -ny, 0, digit);
    }
  }
  return { data: d.seal(n, 11), w: 2, h: H * u, mode: MODE.sweep, yaw: 0, pitch: 0 };
}

// ---- the network from the first version of this site ----------------------------------------

export function network(n: number, tall: number): Shape {
  const r = rng(0x4a2b5);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
  const hubs: { p: number[]; s: number; lit: boolean }[] = [];
  let room = 0.62 * Math.sqrt(tall);
  for (let tries = 0; hubs.length < 13 && tries < 6000; tries += 1) {
    if (tries % 600 === 599) room *= 0.88;
    const s = 0.05 + r() * r() * 0.17;
    const p = [(r() * 2 - 1) * (1 - s), (r() * 2 - 1) * (tall - s), (r() * 2 - 1) * 0.45];
    if (hubs.every((h) => Math.hypot(h.p[0] - p[0], h.p[1] - p[1]) > room)) hubs.push({ p, s, lit: hubs.length % 4 === 1 });
  }
  const links: [number[], number[]][] = [];
  const seen = new Set<string>();
  hubs.forEach((h, i) => {
    hubs
      .map((q, j) => ({ j, d: Math.hypot(...q.p.map((v, k) => v - h.p[k])) }))
      .filter((q) => q.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2 + (i % 3 === 0 ? 1 : 0))
      .forEach(({ j }) => {
        const key = [i, j].sort((a, b) => a - b).join();
        if (!seen.has(key)) seen.add(key), links.push([h.p, hubs[j].p]);
      });
  });

  const d = new Dots();
  const total = hubs.reduce((s, h) => s + h.s * h.s, 0);
  for (const h of hubs) sphere(d, h.p[0], h.p[1], h.p[2], h.s, Math.max(60, Math.round((n * 0.5 * h.s * h.s) / total)), h.lit ? 1 : 0);
  const wires = Math.round((n * 0.2) / links.length);
  for (const [a, b] of links) {
    for (let i = 0; i < wires; i += 1) {
      const t = (i + 0.5) / wires;
      const j = () => gauss() * 0.004;
      d.add(a[0] + (b[0] - a[0]) * t + j(), a[1] + (b[1] - a[1]) * t + j(), a[2] + (b[2] - a[2]) * t, 0.0042);
    }
  }
  for (let i = 0; i < links.length * 9; i += 1) {
    const [a, b] = links[i % links.length];
    const [from, to] = i % 2 ? [a, b] : [b, a];
    d.add(from[0], from[1], from[2], 0.014, to[0], to[1], to[2], 3);
  }
  while (d.count < n) {
    const h = hubs[Math.floor(r() * hubs.length)];
    const s = h.s * (1.05 + Math.abs(gauss()) * 0.75);
    const a = r() * 6.283;
    const c = r() * 2 - 1;
    const e = Math.sqrt(1 - c * c);
    d.add(h.p[0] + Math.cos(a) * e * s, h.p[1] + c * s, h.p[2] + Math.sin(a) * e * s, 0.003 + r() * 0.004);
  }
  return { data: d.seal(n, 12), w: 2, h: tall * 2, mode: MODE.packets, yaw: 0.16, pitch: 0.06 };
}

// ---- Carapace's mark, seven stacked bars, turned into armour --------------------------------

export function shell(n: number): Shape {
  const d = new Dots();
  const widths = [0.503, 0.839, 0.968, 1, 0.968, 0.839, 0.503];
  const tube = 0.118;
  const pitchY = 0.3;
  const open = 0.42; // how far round the inside of a ring the plates reach
  const arc = Math.PI * (1 + open);
  const area = widths.reduce((s, w) => s + 2 * Math.PI * (w - tube) * arc * tube, 0);
  const step = Math.sqrt(area / (n * 0.97));
  widths.forEach((w, ring) => {
    const R = w - tube;
    const y0 = (3 - ring) * pitchY;
    const nv = Math.max(6, Math.round((arc * tube) / step));
    const plates = Math.round(6 + w * 10);
    for (let v = 0; v < nv; v += 1) {
      const a = -arc / 2 + (arc * (v + 0.5)) / nv;
      const rad = R + Math.cos(a) * tube;
      const nu = Math.round((2 * Math.PI * rad) / step);
      for (let k = 0; k < nu; k += 1) {
        const t = ((k + (v % 2) * 0.5) / nu) * plates;
        const seam = Math.abs((t % 1) - 0.5);
        if (seam > 0.455) continue; // the gap between two plates
        const th = (t / plates) * Math.PI * 2;
        const cx = Math.cos(th);
        const cz = Math.sin(th);
        const co = Math.cos(a);
        d.add(cx * rad, y0 + Math.sin(a) * tube, cz * rad, step * 0.47, cx * co, Math.sin(a), cz * co, ring === 2 ? 1 : 0);
      }
    }
  });
  return { data: d.seal(n, 13), w: 2.1, h: 2.2, mode: MODE.rings, yaw: 0, pitch: 0.34 };
}

// ---- traffic, with two hosts that give themselves away --------------------------------------

export function traffic(n: number, tall: number): Shape {
  const d = new Dots();
  const cols = tall > 0.8 ? 13 : 21;
  const rows = 4;
  const cell = 2 / cols;
  const bw = cell * 0.64;
  const r = rng(77);
  const spikes: Record<string, number> = { [`${Math.round(cols * 0.3)}:1`]: 1, [`${Math.round(cols * 0.72)}:2`]: 0.84 };
  const boxes: { x: number; z: number; h: number; hot: number }[] = [];
  for (let z = 0; z < rows; z += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = -1 + (c + 0.5) * cell;
      const wave = 0.16 + 0.2 * Math.exp(-(((x + 0.45 - z * 0.08) / 0.3) ** 2)) + 0.15 * Math.exp(-(((x - 0.5 + z * 0.1) / 0.26) ** 2));
      const hot = spikes[`${c}:${z}`] ?? 0;
      boxes.push({ x, z: (rows / 2 - z - 0.5) * cell * 1.25, h: (hot || wave * (0.65 + r() * 0.6)) * tall * 1.7, hot: hot ? 1 : 0 });
    }
  }
  const area = boxes.reduce((s, b) => s + b.h * bw * 3 + bw * bw, 0);
  const step = Math.sqrt(area / (n * 0.98));
  const base = -tall * 0.85;
  const line = (len: number) => Math.max(2, Math.round(len / step));
  for (const b of boxes) {
    const nx = line(bw);
    const ny = line(b.h);
    for (let i = 0; i < nx; i += 1) {
      const a = -bw / 2 + (bw * (i + 0.5)) / nx;
      for (let j = 0; j < ny; j += 1) {
        const y = base + (b.h * (j + 0.5)) / ny;
        d.add(b.x + a, y, b.z + bw / 2, step * 0.44, 0, 0, 1, b.hot);
        d.add(b.x + bw / 2, y, b.z + a, step * 0.44, 1, 0, 0, b.hot);
        d.add(b.x - bw / 2, y, b.z + a, step * 0.44, -1, 0, 0, b.hot);
      }
      for (let k = 0; k < nx; k += 1) d.add(b.x + a, base + b.h, b.z - bw / 2 + (bw * (k + 0.5)) / nx, step * 0.44, 0, 1, 0, b.hot);
    }
  }
  return { data: d.seal(n, 14), w: 2.15, h: tall * 2, mode: MODE.bars, yaw: -0.42, pitch: 0.3, base };
}

// ---- the syntax tree of `give n * factorial(n - 1);` ----------------------------------------

const BRANCHES: [string, string][] = [['give', 'mul'], ['mul', 'n'], ['mul', 'call'], ['call', 'sub'], ['sub', 'n2'], ['sub', 'one']];

export function tree(n: number): Shape {
  const d = new Dots();
  const at = Object.fromEntries(TREE.map((t) => [t.id, t]));
  const total = TREE.reduce((s, t) => s + t.r * t.r, 0);
  for (const t of TREE) sphere(d, t.x, t.y, t.z, t.r, Math.round((n * 0.72 * t.r * t.r) / total), t.id === 'call' || t.id === 'mul' ? 1 : 0, 0.54);
  const each = Math.floor((n * 0.25) / BRANCHES.length);
  for (const [p, q] of BRANCHES) {
    const a = at[p];
    const b = at[q];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const round = 9;
    const along = Math.floor(each / round);
    for (let i = 0; i < along; i += 1) {
      const t = (i + 0.5) / along;
      for (let k = 0; k < round; k += 1) {
        const th = ((k + (i % 2) * 0.5) / round) * Math.PI * 2;
        const c = Math.cos(th);
        const s = Math.sin(th);
        const R = 0.02;
        d.add(a.x + (b.x - a.x) * t + nx * c * R, a.y + (b.y - a.y) * t + ny * c * R, a.z + (b.z - a.z) * t + s * R, 0.0072, nx * c, ny * c, s);
      }
    }
  }
  return { data: d.seal(n, 15), w: 2, h: 2.5, mode: MODE.still, yaw: 0, pitch: 0.05 };
}

// ---- a sung phrase, and the notes it should have hit ----------------------------------------

export function pitch(n: number, tall: number): Shape {
  const d = new Dots();
  // C4 E4 G4 A4, the detuned demo phrase from the project, there and back
  const notes = [0, 4, 7, 9, 7, 4, 0];
  const off = [0.55, -0.6, 0.7, -0.5, 0.6, -0.65, 0.5];
  const y = (semi: number) => (semi / 9 - 0.5) * tall * 1.35;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  /** Semitones above C4 at time t: as sung, and as it should have been. */
  const contour = (t: number, v: number) => {
    const f = t * notes.length;
    const k = Math.min(notes.length - 1, Math.floor(f));
    const next = Math.min(notes.length - 1, k + 1);
    const in01 = f - k;
    const slide = smooth(Math.max(0, (in01 - 0.62) / 0.38));
    return [
      notes[k] + off[k] + (notes[next] + off[next] - notes[k] - off[k]) * slide + Math.sin(f * 15 + v * 2.4) * 0.62,
      notes[k] + (in01 > 0.96 ? (notes[next] - notes[k]) * ((in01 - 0.96) / 0.04) : 0),
    ];
  };
  const strands = tall > 0.7 ? 34 : 26;
  const line = Math.floor(n * 0.07);
  const each = Math.floor((n - line) / strands);
  for (let s = 0; s < strands; s += 1) {
    const v = s / (strands - 1);
    const mid = Math.abs(v - 0.5) * 2;
    for (let i = 0; i < each; i += 1) {
      const t = (i + (s % 2) * 0.5) / each;
      const [sung, tuned] = contour(t, v);
      const fall = 1 - mid * mid * 0.55;
      const dip = -mid * mid * 0.16 * tall;
      d.add(-1 + t * 2, y(sung) * fall + dip, (v - 0.5) * 0.95, (0.0125 - mid * 0.0075) * (strands > 30 ? 1 : 0.8), 0, y(tuned) * fall + dip, 0, 0);
    }
  }
  // the voice itself, one bold line lifted clear of the ridge
  for (let i = 0; i < line; i += 1) {
    const t = i / line;
    const [sung, tuned] = contour(t, 0.5);
    const lift = 0.17;
    d.add(-1 + t * 2, y(sung) + lift, 0.06, 0.02, 0, y(tuned) + lift, 0, 1);
  }
  return { data: d.seal(n, 16), w: 2.1, h: tall * 2, mode: MODE.pitch, yaw: -0.22, pitch: 0.42 };
}

/** Loose dots in the air around everything. */
export function dust(n: number): Float32Array {
  const d = new Dots();
  const r = rng(5);
  for (let i = 0; i < n; i += 1) d.add(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, 0.6 + r() * 1.1, 0, 0, 0, r() < 0.14 ? 1 : 0);
  return d.seal(n, 17);
}
