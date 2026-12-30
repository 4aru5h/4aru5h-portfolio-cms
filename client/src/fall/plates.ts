/** The plates of the shell: rows of twelve floats, x y z size | quaternion | weak, half its thickness, order of repair, which weak one. */
type V3 = [number, number, number];
type Q4 = [number, number, number, number];
const FLOATS = 12;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const rng = (seed: number) => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};

/** The turn that takes x to t (as nearly as it can) and z to n. */
function frame(t: V3, n: V3): Q4 {
  const z = unit(n);
  const d = dot(t, z);
  const x = unit([t[0] - z[0] * d, t[1] - z[1] * d, t[2] - z[2] * d]);
  const y = cross(z, x);
  const m = x[0] + y[1] + z[2];
  if (m > 0) {
    const s = Math.sqrt(m + 1) * 2;
    return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
  }
  if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
  }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}

class Plates {
  rows: number[][] = [];
  add(p: V3, size: number, t: V3, n: V3, kind = 0, thick = size * 0.4, aux = 0, which = 0) {
    this.rows.push([...p, size, ...frame(t, n), kind, thick, aux, which]);
  }
  seal(n: number): Float32Array {
    const out = new Float32Array(n * FLOATS);
    const have = this.rows.length;
    for (let i = 0; i < n; i += 1) {
      const row = this.rows[i < have ? i : (i * 7) % have];
      out.set(row, i * FLOATS);
      if (i >= have) {
        out[i * FLOATS + 3] = 0;
        out[i * FLOATS + 9] = 0;
      }
    }
    return out;
  }
}

/** Points of a honeycomb of hexagons with corners up, `s` from centre to corner. */
function* comb(s: number, w: number, h: number): Generator<[number, number]> {
  const dx = Math.sqrt(3) * s;
  const dy = 1.5 * s;
  const cols = Math.ceil(w / dx) + 1;
  const rows = Math.ceil(h / dy) + 1;
  for (let r = -rows; r <= rows; r += 1) {
    for (let c = -cols; c <= cols; c += 1) {
      const x = c * dx + (r & 1 ? dx / 2 : 0);
      const y = r * dy;
      if (Math.abs(x) <= w + dx / 2 && Math.abs(y) <= h + dy * 0.7) yield [x, y];
    }
  }
}
/** Carapace's shell: a dome of plates inside a ring of long ones. Kind 1 are the weak ones; aux is the order of repair. */
export function shell(n: number, weak: number): { data: Float32Array } {
  const b = 1.18;
  const deep = 0.56;
  const ri = 0.84;
  const s = n > 500 ? 0.078 : 0.1;
  const r = rng(19);
  const rows: { p: V3; s: number; t: V3; n: V3; ring: boolean; weak: boolean }[] = [];
  for (const [x, y] of comb(s, 1, b)) {
    if (Math.hypot(x / ri, y / (ri * b)) > 1.09) continue; // the last row tucks in under the ring
    const z = deep * Math.sqrt(Math.max(0.02, 1 - x * x - (y / b) ** 2));
    rows.push({ p: [x, y, z], s: s * 0.965, t: [1, 0, 0], n: [x, y / (b * b), z / (deep * deep)], ring: false, weak: false });
  }
  for (const [ring, out, z, lean] of [[0, 0.93, 0.14, 0.75], [1, 1.0, -0.04, 0.2]] as const) {
    const count = n > 500 ? 40 : 32;
    for (let i = 0; i < count; i += 1) {
      const a = ((i + ring / 2) / count) * Math.PI * 2;
      const c = Math.cos(a);
      const v = Math.sin(a);
      rows.push({ p: [out * c, out * b * v, z], s: (Math.PI / count) * 1.16, t: [-v, c, 0], n: [c, v / b, lean], ring: true, weak: false });
    }
  }
  const pool = rows.filter((q) => !q.ring && q.p[1] > -0.85);
  for (let i = 0; i < weak; i += 1) pool.splice(Math.floor(r() * pool.length), 1)[0].weak = true;
  const order = [...rows].sort((p, q) => Math.abs(p.p[0]) + Math.abs(p.p[1]) * 0.12 + (p.ring ? 0.3 : 0) - (Math.abs(q.p[0]) + Math.abs(q.p[1]) * 0.12 + (q.ring ? 0.3 : 0)));
  const at = new Map(order.map((q, i) => [q, i / (order.length - 1)]));
  const d = new Plates();
  let w = 0;
  for (const q of rows) d.add(q.p, q.s, q.t, q.n, q.weak ? 1 : 0, q.s * 0.42, at.get(q)!, q.weak ? w++ : 0);
  return { data: d.seal(n) };
}

/** One bevelled hexagonal prism: position, normal, how far out from the centre, how far up its side. */
export function prism(): Float32Array {
  const out: number[] = [];
  const inner = 0.86;
  const at = (k: number): [number, number] => [Math.cos((Math.PI / 3) * k + Math.PI / 6), Math.sin((Math.PI / 3) * k + Math.PI / 6)];
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, e: number) => out.push(x, y, z, nx, ny, nz, e);
  for (let i = 0; i < 6; i += 1) {
    const [ax, ay] = at(i);
    const [bx, by] = at(i + 1);
    const l = Math.hypot(ax + bx, ay + by);
    const mx = (ax + bx) / l;
    const my = (ay + by) / l;
    const c = 0.2; // the face is slightly domed, so light slides across it
    push(0, 0, 1.12, 0, 0, 1, 0);
    push(ax * inner, ay * inner, 1, ax * c, ay * c, 1, inner);
    push(bx * inner, by * inner, 1, bx * c, by * c, 1, inner);
    const quad = (r0: number, z0: number, r1: number, z1: number, nr: number, nz: number, e0: number, e1: number) => {
      for (const [x, y, z, e] of [[ax * r0, ay * r0, z0, e0], [ax * r1, ay * r1, z1, e1], [bx * r1, by * r1, z1, e1], [ax * r0, ay * r0, z0, e0], [bx * r1, by * r1, z1, e1], [bx * r0, by * r0, z0, e0]]) push(x, y, z, mx * nr, my * nr, nz, e);
    };
    quad(inner, 1, 1, 0.3, 0.75, 0.66, inner, 1);
    quad(1, 0.3, 1, -1, 1, 0, 1, 1);
    push(0, 0, -1, 0, 0, -1, 0);
    push(bx, by, -1, 0, 0, -1, 1);
    push(ax, ay, -1, 0, 0, -1, 1);
  }
  return new Float32Array(out);
}
