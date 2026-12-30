/**
 * The fall. One canvas behind the page: a slab with the page on it, a hole under the slab, and a shaft that goes down for
 * as long as the page scrolls. The page scrolls the way any page does; how far it has scrolled is how far you have fallen.
 *
 * Every element with [data-gate] is a window onto one of the things that stand across the shaft. The camera is keyed to
 * where those windows are, so it reaches each thing as its window reaches the middle of the screen, whatever the
 * length of the text between them.
 */
import { hear, send } from '../bus';
import { BACK_FRAG, BACK_VERT, DUST, DUST_FRAG, DUST_VERT, FLOOR_FRAG, FLOOR_VERT, GLOW_FRAG, MASK_FRAG, RAYS_FRAG } from './air';
import { BASE_FRAG, BASE_VERT, BEAM_FRAG, BEAM_VERT, DOOR_FRAG, DOOR_VERT, Doors, doorAt, doorNear } from './doors';
import { FRAME, compiler, type Program } from './gl';
import { PAGE_FRAG, PAGE_VERT, Slab, cracks, turn, type Seams } from './page';
import { HALO_FRAG, HALO_VERT, TOWER_FRAG, TOWER_VERT, WALL_FRAG, WALL_VERT, drawTowers, drawWalls, loadShaft, type Shaft } from './shaft';
import { BOT_FRAG, BOT_VERT, HITS, SHELL_FRAG, SHELL_VERT, SHOTS, SHOT_FRAG, SHOT_VERT, Shell } from './shell';
import { BOLT_FRAG, BOLT_VERT, Storm } from './storm';
import { Pace, Picture, SMOOTH_FRAG, SMOOTH_VERT } from './screen';
import { STRINGS, STRING_FRAG, STRING_VERT, Strings } from './strings';

type P2 = [number, number];
type Gate = 'shell' | 'doors' | 'storm' | 'strings' | 'floor';
/** How far down each thing stands. */
const DEEP: Record<Gate, number> = { shell: 42, doors: 80, storm: 112, strings: 148, floor: 232 };

const CLEAR = [DEEP.shell, DEEP.doors, DEEP.storm, DEEP.strings, DEEP.floor];
const MINT = [0.212, 0.905, 0.434];
const BONE = [0.888, 0.871, 0.823];
const mul = (c: number[], s: number) => c.map((v) => v * s);
interface Zone { from: number; air: number[]; thick: number; glow: number[]; wide: number; sky: number[]; lamps: number; deep: number[]; paint: number; ink: number }
/** The light changes on the way down. A zone starts at a depth, and can be seen from above before you are in it. */
const ZONES: Zone[] = [
  { from: 0, air: [0.0035, 0.006, 0.0048], thick: 0.0155, glow: mul(MINT, 0.6), wide: 0.25, sky: mul(BONE, 1), lamps: 1, deep: mul(MINT, 1), paint: 0.74, ink: 0 },
  { from: 20, air: [0.0032, 0.0046, 0.004], thick: 0.0165, glow: mul(MINT, 0.3), wide: 0.22, sky: mul(BONE, 0.5), lamps: 1, deep: mul(MINT, 0.9), paint: 0.72, ink: 0 },
  { from: DEEP.doors, air: [0.0036, 0.0075, 0.0058], thick: 0.026, glow: mul(MINT, 0.16), wide: 0.4, sky: mul(BONE, 0.10), lamps: 0.4, deep: mul(MINT, 0.42), paint: 0.7, ink: 0 },
  { from: 130, air: mul(BONE, 0.94), thick: 0.06, glow: mul(BONE, 0), wide: 0.5, sky: mul(BONE, 3.1), lamps: 0, deep: mul(BONE, 2.4), paint: 1.35, ink: 1 },
  { from: 166, air: mul(MINT, 0.96), thick: 0.075, glow: mul(MINT, 0), wide: 0.5, sky: mul(MINT, 3.3), lamps: 0, deep: mul(MINT, 2.6), paint: 1.45, ink: 1 },
  { from: 212, air: [0.0036, 0.006, 0.005], thick: 0.013, glow: mul(MINT, 0.05), wide: 0.5, sky: mul(BONE, 0.8), lamps: 1, deep: mul(MINT, 0.5), paint: 0.74, ink: 0 },
];

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A curve through every key that never overshoots one (Fritsch and Carlson). */
function curve(xs: number[], ys: number[]) {
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / Math.max(1e-6, x - xs[i]));
  const m = ys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i += 1;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    return ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1);
  };
}

export interface Fall { destroy(): void }

const KEEP = '4aru5h:seams';
/** Seconds before an untouched page gives in. */
const ALONE = 7.5;
const MARGIN = 46;

export function mountFall(canvas: HTMLCanvasElement): Fall {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })!;
  if (!gl) throw new Error('no WebGL2');
  const root = document.documentElement;
  const compile = compiler(gl);
  const F = new Float32Array(FRAME * 4);
  const ubo = gl.createBuffer()!;
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
  gl.bufferData(gl.UNIFORM_BUFFER, F.byteLength, gl.DYNAMIC_DRAW);
  const bare = gl.createVertexArray()!;
  const picture = new Picture(gl);
  const pace = new Pace();

  // ---- what has arrived so far
  let dead = false;
  let slab: Slab | null = null;
  let shaft: Shaft | null = null;
  const prog: Partial<Record<'back' | 'dust' | 'wall' | 'halo' | 'tower' | 'floor' | 'mask' | 'glow' | 'rays' | 'smooth', Program>> = {};
  let shell: Shell | null = null;
  let doors: Doors | null = null;
  let storm: Storm | null = null;
  let strings: Strings | null = null;

  // ---- the screen, and where the windows are on the page
  let [W, H, dpr, k, tall] = [0, 0, 1, 100, true];
  /** Px of the picture per css px, this frame. */
  let px_ = 1;
  let [Wv, Hv, D] = [3.9, 8.44, 5.6];
  let gates: { id: Gate; el: HTMLElement; top: number; h: number }[] = [];
  /** Labels that ride on something in the shaft, with their widths, and where on the page the words above the doors end. */
  let pins: { el: HTMLElement; port: number; half: number; on: boolean }[] = [];
  let notes: HTMLElement[] = [];
  let wordsEnd = 0;
  /** Words that stand straight on the scene: where on the page, and how much ground to lay behind them. */
  let heads: { top: number; end: number; much: number; light: number }[] = [];
  let path: Record<'depth' | 'vx' | 'vy' | 'cx' | 'cy', (s: number) => number> | null = null;
  const centre: Partial<Record<Gate, number>> = {};
  let hint: P2 = [0, 0];

  // ---- the state of things
  type Mode = 'whole' | 'broken' | 'mending';
  let mode: Mode = scrollY > innerHeight * 0.4 || location.hash.length > 1 ? 'broken' : 'whole';
  let struck = mode === 'broken' ? -99 : 0; // when it was hit, on the clock
  let settled = false;
  let clock = 0;
  let depth = 0;
  let speed = 0;
  let light = 0;
  let arrived = 0; // how long the shaft has been there to be seen
  let mending = 0;
  let mendFrom: { pos: [number, number, number]; q: [number, number, number, number] }[] = [];
  let mendDepth = 0;
  let seams: Seams | null = null;
  try {
    seams = JSON.parse(localStorage.getItem(KEEP) ?? 'null') as Seams | null;
    if (!seams?.hit) seams = null;
  } catch { /* private window */ }

  const ptr = { x: 0, y: 0, on: 0, want: 0, until: 0, fine: false, sx: 0, sy: 0 };
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  let press: P2 | null = null;
  let pressed = 0;
  const push = new Float32Array(8).fill(1);
  const rise = new Float32Array(8);

  // ---- light behind the pieces is worked out small
  let small: { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number } | null = null;

  // ================= the page, painted onto the slab
  const ink = (x: CanvasRenderingContext2D) => {
    const page = document.querySelector<HTMLElement>('.page');
    x.fillStyle = '#f2f0ea';
    x.fillRect(-MARGIN, -MARGIN, W + MARGIN * 2, H + MARGIN * 2);
    if (!page) return;
    const shift = page.getBoundingClientRect().top;
    const words = [...page.querySelectorAll<HTMLElement>('[data-ink]')].map((el) => ({ el, r: el.getBoundingClientRect(), css: getComputedStyle(el) })).filter(({ r }) => r.width);
    for (const { el, r, css } of words) {
      if (el.dataset.ink !== 'mark') continue;
      const size = parseFloat(css.fontSize);
      x.fillStyle = '#7ff4b0';
      x.fillRect(r.left, r.top - shift + (r.height - size * 0.95) * 0.58, r.width, size * 0.95);
    }
    for (const { el, r, css } of words) {
      const top = r.top - shift;
      x.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      x.fillStyle = css.color;
      const f = x.measureText('x');
      const line = top + (r.height - f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2 + f.fontBoundingBoxAscent;
      // letter by letter, each where the browser has put it: not every browser can space out text on a canvas
      const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const at = document.createRange();
      for (let n = text.nextNode(); n; n = text.nextNode()) {
        const s = n.nodeValue ?? '';
        for (let i = 0; i < s.length; i += 1) {
          if (!s[i].trim()) continue;
          at.setStart(n, i);
          at.setEnd(n, i + 1);
          x.fillText(s[i], at.getBoundingClientRect().left, line);
        }
      }
    }
    if (seams) {
      const [sx, sy] = [W / seams.w, H / seams.h];
      x.lineCap = 'round';
      x.lineJoin = 'round';
      const lines = cracks(seams, MARGIN);
      for (const [width, style] of [[5, 'rgb(127 244 176 / .3)'], [2.1, '#4fc987'], [1.1, '#7ff4b0']] as const) {
        x.lineWidth = width;
        x.strokeStyle = style;
        x.beginPath();
        for (const line of lines) line.forEach(([a, b], i) => (i ? x.lineTo(a * sx, b * sy) : x.moveTo(a * sx, b * sy)));
        x.stroke();
      }
    }
  };
  const paint = () => {
    if (!slab || !W) return;
    slab.paint(W, H, MARGIN, dpr, ink);
    slab.cut(W, H, MARGIN, k, [W * 0.5 + hint[0] * k, H / 2 - hint[1] * k], 7, true);
  };

  // ================= the page, measured
  const measure = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const [cw, ch] = [Math.round(W * dpr), Math.round(H * dpr)];
    if (canvas.width !== cw || canvas.height !== ch) [canvas.width, canvas.height] = [cw, ch];
    picture.size(cw, ch);
    pace.start(cw, ch, matchMedia('(pointer: coarse)').matches ? 1.15e6 : 1.5e6);
    tall = W / H < 0.92;
    if (shaft && (tall ? 'tall' : 'wide') !== shape) {
      shape = tall ? 'tall' : 'wide';
      void bring();
    }
    const world = tall ? { W: 3.9, H: 8.44, D: 5.6 } : { W: 14.4, H: 9, D: 8.6 };
    k = Math.max(W / world.W, H / world.H);
    [Wv, Hv, D] = [W / k, H / k, world.D];
    const y = scrollY;
    const end = Math.max(1, root.scrollHeight - innerHeight);
    const seen = innerHeight;
    gates = [...document.querySelectorAll<HTMLElement>('[data-gate]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.dataset.gate as Gate, el, top: r.top + y, h: r.height };
    });
    pins = [...document.querySelectorAll<HTMLElement>('[data-pin]')].map((el) => ({ el, port: Number(el.dataset.pin), half: el.offsetWidth / 2 + 10, on: el.classList.contains('is-on') }));
    notes = [...document.querySelectorAll<HTMLElement>('[data-note]')];
    heads = gates.flatMap(({ id, el }) => {
      const head = el.querySelector<HTMLElement>('.gate-head');
      if (!head) return [];
      const r = head.getBoundingClientRect();
      return [{ top: r.top + y - seen * 0.1, end: r.bottom + y + (id === 'shell' || id === 'storm' ? seen * 0.1 : 0), much: { shell: 0.42, doors: 0.84, storm: 0.42, strings: 0.84, floor: 0 }[id], light: id === 'strings' ? 1 : 0 }];
    });
    wordsEnd = (gates.find((g) => g.id === 'doors')?.el.firstElementChild?.getBoundingClientRect().bottom ?? 0) + y;
    const low = tall ? -0.27 : -0.3;
    const keys: [s: number, d: number, vy: number, cy: number, vx: number][] = [[0, 0, low, low, 0], [seen * 0.85, 8.5, low, low * 0.8, 0], [seen * 1.7, 19, low, tall ? 0 : -0.24, 0]];
    for (const g of gates) {
      const z = DEEP[g.id];
      const mid = g.top + g.h / 2 - seen / 2;
      const out = g.top + g.h;
      if (g.id === 'floor') {
        keys.push([end - seen * 0.9, z - D * 2.6, low * 0.6, 0, 0], [end, z - D * 0.12, 0, 0, 0]);
        continue;
      }
      if (g.id === 'doors') {
        // closer by the same factor for the same distance scrolled: that is what makes it feel endless
        const [a, b] = [g.top - seen * 0.25, out - seen * 0.95];
        const [far, near] = [D * 1.22, 0.05];
        const N = 9;
        for (let i = 0; i <= N; i += 1) keys.push([mix(a, b, i / N), z + D - far * (near / far) ** (i / N), 0, i / N > 0.15 ? doorAt(21, spacing())[1] / Hv : 0, tall ? 0 : 0.17 * (1 - i / N)]);
        keys.push([b + seen * 0.16, z + D + 1.6, 0, 0, 0], [b + seen * 0.7, z + D + 7, low * 0.5, 0, 0]);
        centre.doors = (a + b) / 2;
        continue;
      }
      // it holds its distance while the window goes by, so the words and the controls pass over it
      const [vx, y0, y1] = tall ? [0, g.id === 'storm' ? 0.12 : 0, g.id === 'storm' ? 0.12 : 0.13] : [g.id === 'storm' ? 0 : 0.18, 0, 0.02];
      keys.push([mid - seen * 0.66, z - D * 0.95, mix(low, y0, 0.5), !tall && g.id === 'shell' ? -0.16 : 0, vx * 0.5], [mid - seen * 0.2, z - D * 0.06, y0, 0, vx], [mid + seen * 0.4, z + D * 0.07, y1, 0, vx], [out - seen * 0.14, z + D + 0.4, mix(low, y1, 0.5), 0, 0]);
      centre[g.id] = mid;
    }
    // keep them in order even where a window is very short
    keys.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < keys.length; i += 1) {
      keys[i][0] = Math.max(keys[i][0], keys[i - 1][0] + 2);
      keys[i][1] = Math.max(keys[i][1], keys[i - 1][1]);
    }
    const s = keys.map((q) => q[0]);
    path = { depth: curve(s, keys.map((q) => q[1])), vx: curve(s, keys.map((q) => q[4])), vy: curve(s, keys.map((q) => q[2])), cx: () => 0, cy: curve(s, keys.map((q) => q[3])) };
    const stop = document.querySelector<HTMLElement>('[data-crack]')?.getBoundingClientRect();
    const page = document.querySelector<HTMLElement>('.page')?.getBoundingClientRect();
    hint = stop && page ? [(stop.right - W / 2) / k, (H / 2 - (stop.bottom - stop.height * 0.32 - page.top)) / k] : [Wv * 0.2, 0];
    // drawn again only when it would look different: the page below may still be growing
    const looks = [cw, ch, page?.height, document.querySelector('.page')?.textContent].join();
    if (mode === 'whole' && looks !== painted) {
      painted = looks;
      paint();
    }
    kick();
  };
  let painted = '';
  /** How far apart the doors are, so that the last of them reach into the corners of the shaft. */
  const spacing = () => (Math.hypot(tall ? 3.9 : 14.4, tall ? 8.44 : 9) / 2 + 0.1) / 256;

  // ================= the blow
  const blow = (x: number, y: number) => {
    if (mode !== 'whole' || !slab) return;
    mode = 'broken';
    struck = clock;
    settled = false;
    slab.cut(W, H, MARGIN, k, [x, y], (Math.random() * 1e9) | 0);
    slab.hit();
    press = null;
    navigator.vibrate?.([12, 40, 22, 30, 45]);
    send('beat', 'broken');
    wake();
  };
  const mend = () => {
    if (mode !== 'broken' || !slab) return;
    mode = 'mending';
    mending = 0;
    mendDepth = depth;
    if (!slab.pieces.length) slab.cut(W, H, MARGIN, k, [W * 0.5, H * 0.45], 11);
    mendFrom = slab.pieces.map((p) => ({ pos: [...p.pos], q: [...p.q] }));
    send('beat', 'mending');
    wake();
  };

  // ================= the shell's little war
  let phase: 'raw' | 'measured' | 'fixed' | 'guarded' = 'raw';
  const does = { line: 9, fixed: 0, guard: 0 };
  const from = new Float32Array(SHOTS * 4).fill(-1);
  const to = new Float32Array(SHOTS * 4);
  const flights: { t: number; hit: P2; weak: number }[] = Array.from({ length: SHOTS }, () => ({ t: -1, hit: [0, 0], weak: -1 }));
  let shotAt = 0;
  let touched = false;
  const lie = () => {
    const a = Math.sin(clock * 0.3) * 0.06 - 0.1 + lean.y * 0.12;
    const b = Math.sin(clock * 0.23) * 0.07 + lean.x * 0.14;
    const [q, r] = [turn([1, 0, 0], a), turn([0, 1, 0], b)];
    return [q[3] * r[0] + q[0] * r[3], q[3] * r[1] + q[1] * r[3], q[0] * r[1], q[3] * r[3]];
  };
  const shellAt = (): [number, number, number, number] => [0, 0, -DEEP.shell, tall ? 1.72 : 3.2];
  /** From the screen, in css px, to a point in the world at depth z. */
  const under = (x: number, y: number, z: number): P2 => {
    const w = (F[3] - z) / D;
    return [F[4] + ((x - W / 2) / k - F[6]) * w, F[5] + ((H / 2 - y) / k - F[7]) * w];
  };
  const onScreen = (x: number, y: number, z: number): [number, number, number] => {
    const w = (F[3] - z) / D;
    return [W / 2 + (F[6] + (x - F[4]) / w) * k, H / 2 - (F[7] + (y - F[5]) / w) * k, 1 / w];
  };
  const shoot = (x: number, y: number, aimed: boolean) => {
    if (!shell) return;
    const at = shellAt();
    const p = under(x, y, at[2] + at[3] * 0.42);
    let local: P2 = [(p[0] - at[0]) / at[3], (p[1] - at[1]) / at[3]];
    let weak = -1;
    if (phase === 'raw' || phase === 'measured') {
      let best = aimed ? 0.24 : 9;
      shell.weak.forEach((q, i) => {
        const d = Math.hypot(q.x - local[0], q.y - local[1]);
        if (!q.to && d < best) [best, weak] = [d, i];
      });
      if (weak >= 0) local = [shell.weak[weak].x, shell.weak[weak].y];
    }
    const rho = Math.hypot(local[0], local[1] / 1.18);
    if (rho > 1.15) return;
    const i = shotAt++ % SHOTS;
    const z = 0.56 * Math.sqrt(Math.max(0, 1 - rho * rho)) + 0.04;
    const s = under(x + (Math.random() - 0.5) * W * 0.9, H * 1.02, F[3] - 1.4);
    from.set([s[0], s[1], F[3] - 1.4, 0], i * 4);
    const keep = phase === 'guarded' ? 1.3 : 1;
    to.set([at[0] + local[0] * at[3] * keep, at[1] + local[1] * at[3] * keep, at[2] + z * at[3] * keep, weak < 0 ? 1 : 0], i * 4);
    flights[i] = { t: 0, hit: local, weak };
  };
  const runShell = (dt: number) => {
    if (!shell) return;
    does.line += ((phase === 'raw' ? 9 : -1.7) - does.line) * (phase === 'raw' ? 1 : 0);
    if (phase !== 'raw') does.line = Math.max(-1.7, Math.min(1.7, does.line) - dt * 2.3);
    does.fixed = clamp(does.fixed + (phase === 'fixed' || phase === 'guarded' ? dt / 0.9 : -dt * 4));
    does.guard = clamp(does.guard + (phase === 'guarded' ? dt / 0.6 : -dt * 4));
    shell.weak.forEach((w, i) => {
      if (w.to > w.off) w.off = Math.min(1, w.off + dt / 0.85);
      else if (w.to < w.off && clock > (w as { back?: number }).back!) w.off = Math.max(0, w.off - dt / 0.42);
      void i;
    });
    flights.forEach((f, i) => {
      if (f.t < 0) return;
      const before = f.t;
      f.t += dt / (f.t < 1 ? 0.24 : 0.55);
      from[i * 4 + 3] = f.t;
      if (before < 1 && f.t >= 1) {
        const slot = i % HITS;
        shell!.hits.set([f.hit[0], f.hit[1], 0, f.weak < 0 ? 1 : 0], slot * 4);
        if (f.weak >= 0 && phase !== 'fixed' && phase !== 'guarded') {
          shell!.weak[f.weak].to = 1;
          navigator.vibrate?.(16);
        }
        send('holes', { out: shell!.weak.filter((w) => w.to).length, bounced: f.weak < 0 });
      }
      if (f.t > 1.95) { f.t = -1; from[i * 4 + 3] = -1; }
    });
    for (let i = 0; i < HITS; i += 1) if (shell.hits[i * 4 + 2] >= 0) shell.hits[i * 4 + 2] += dt;
  };

  // ================= every frame
  let raf = 0;
  let last = 0;
  let autoShot = 0;
  let wave = 0;
  let part = 0;
  let tuned = 0;
  let tuneTo = 0;
  let wasPort = 0;
  let portAt = 0;
  let nextStrike = 0;
  /** Nothing is happening that anyone would miss at half the rate. */
  const resting = (now: number) =>
    now - touchedAt > (mode === 'whole' ? 400 : 1500) && mode !== 'mending' && !(mode === 'whole' && press) && (mode === 'whole' || clock - struck > 4.5) && Math.abs(speed) < 0.4 &&
    !(storm && storm.flash(clock) > 0.02) && !strings?.wires.some((w) => w.swing > 0.01) && !flights.some((f) => f.t >= 0);

  const frame = (now: number) => {
    if (dead || !W || !path || document.hidden || gl.isContextLost()) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    clock += dt;
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);

    // ---- how far down
    const s = scrollY;
    let want = path.depth(s);
    if (mode === 'mending') {
      mending += dt / 3.1;
      want = mendDepth * (1 - step(0.02, 0.74, mending));
      depth = want;
    } else depth += (want - depth) * (Math.abs(want - depth) > 60 ? 1 : ease(15));
    const v = mode === 'mending' ? -mendDepth * (step(0.02, 0.74, mending + 0.01) - step(0.02, 0.74, mending)) / (0.01 * 3.1) : (want - depth) * 15;
    speed += (v - speed) * ease(9);
    const rush = clamp(Math.abs(speed) / 90);

    // ---- where you look from
    ptr.on += ((ptr.want && (!ptr.until || now < ptr.until) ? 1 : 0) - ptr.on) * ease(ptr.want ? 8 : 3);
    ptr.sx += (ptr.x - ptr.sx) * ease(12);
    ptr.sy += (ptr.y - ptr.sy) * ease(12);
    lean.x += ((lean.tx || Math.sin(clock * 0.37) * 0.16) - lean.x) * ease(4);
    lean.y += ((lean.ty || Math.cos(clock * 0.29) * 0.13) - lean.y) * ease(4);
    const whole = mode === 'whole' ? 0 : 1;
    const away = mode === 'mending' ? 1 - step(0.7, 0.95, mending) : whole * step(0, 0.9, clock - struck);
    const px = lean.x * Wv * (tall ? 0.085 : 0.05) * away;
    const py = lean.y * Hv * (tall ? 0.035 : 0.05) * away;
    const at = mode === 'mending' ? 0 : s;
    const vyKey = mode === 'mending' ? (tall ? -0.27 : -0.3) : path.vy(at);
    const cyKey = mode === 'mending' ? (tall ? -0.27 : -0.3) * (1 - step(4, 30, depth)) : path.cy(at);
    // near the page the vanishing point moves and the page does not: the screen becomes a window
    const near = 1 - step(6, 24, depth);
    const doorIn = doors && shaft ? step(DEEP.doors - D * 0.25, DEEP.doors + D * 0.55, depth) * (1 - step(DEEP.doors + D + 0.5, DEEP.doors + D + 6, depth)) : 0;
    const [dx] = doorAt(21, spacing());
    const shake = mode === 'broken' ? Math.exp(-(clock - struck) * 7) * 0.05 : 0;
    F.set([Wv, Hv, D * (1 - rush * 0.22), D - depth], 0);
    F.set([px * near + dx * doorIn + shake * Math.sin(clock * 91), cyKey * Hv + py * near + shake * Math.cos(clock * 77), (mode === 'mending' ? 0 : path.vx(at)) * Wv + px * (1 - doorIn), vyKey * Hv + py * (1 - doorIn)], 4);
    const [n, f] = [0.0035, 24];
    F.set([(f + n) / (f - n), (-2 * f * n) / (f - n), clock, speed], 8);

    // ---- light
    if (shaft && mode !== 'whole') arrived += dt;
    const open = mode === 'mending' ? 1 - step(0.78, 0.98, mending) : mode === 'whole' ? 0 : step(0.25, 1.25, clock - struck);
    light += ((shaft ? open : 0) - light) * (mode === 'mending' ? 1 : ease(5));
    const torch = under(ptr.sx, ptr.sy, F[3] - D * 0.92);
    F.set([torch[0], torch[1], F[3] - D * 0.92, ptr.on * (mode === 'whole' ? 0 : 0.85)], 12);
    let zi = ZONES.length - 1;
    while (zi > 0 && ZONES[zi].from > depth - D) zi -= 1;
    const [A, B] = [ZONES[zi], ZONES[zi + 1]];
    const flash = storm ? storm.flash(clock) : 0;
    const spill = B && B.from !== DEEP.doors && B.from > 20 ? Math.exp(-Math.max(0, B.from - depth) / 16) : 0;
    const share = mode === 'whole' ? 1 : pace.part;
    px_ = dpr * share;
    F.set([B ? -B.from : -1e6, px_, k * px_, depth > DEEP.doors ? flash : 0], 16);
    [A, B ?? A].forEach((z, i) => {
      const lit = z.from < 20 ? mix(0.05, 1, light) : 1;
      const behind = mode === 'whole' && i === 0; // all there is to see through the cracks is light
      F.set([...(behind ? mul(MINT, 0.55) : z.air).map((c) => c * (z.from === DEEP.doors ? 1 + flash * 3 : 1)), z.thick], 20 + i * 16);
      F.set([...z.glow.map((c, n) => c * (1 + (z.from === DEEP.doors ? flash * 1.2 : 0)) + (i ? 0 : ((B?.air[n] ?? 0) - z.air[n]) * spill * 0.8)), z.wide + (i ? 0 : spill * 0.2)], 24 + i * 16);
      F.set([...z.sky.map((c) => c * lit), z.lamps * mix(0, 1, step(0.1, 0.9, light || (z.from >= 20 ? 1 : 0)))], 28 + i * 16);
      F.set([...z.deep, z.paint], 32 + i * 16);
    });
    gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, F);

    // ---- the page and its pieces
    const age = clock - struck;
    let rays = 0;
    if (slab) {
      if (mode === 'whole') {
        pressed += ((press ? 1 : 0) - pressed) * ease(press ? 14 : 6);
        // it gives way a little more every second; left alone long enough, it goes by itself
        const since = clock - armed;
        const give = seams ? 0 : step(0.1, 1.2, since) * (0.42 + 0.58 * step(2.2, ALONE, since));
        push.set([...under(ptr.sx, ptr.sy, 0), 0.95, pressed, ...hint, 0.55 + 1.6 * step(2.4, ALONE, since), give]);
        slab.lean(press ?? (pressed > 0.01 ? under(ptr.sx, ptr.sy, 0) : null), pressed, hint, give, 0.45 + 1.5 * step(2.4, ALONE, since), clock);
        rays = Math.max(pressed * 0.25, give * 0.2);
        if (!seams && since > ALONE && scrollY < 4) blow(W / 2 + hint[0] * k, H / 2 - hint[1] * k);
      } else if (mode === 'broken') {
        if (depth > DEEP.floor - 70 && !settled) {
          if (slab.pieces.length) slab.settle(-DEEP.floor, Math.min(Wv * 0.62, 7.5), Hv * 0.56);
          settled = true;
        } else if (!settled && age < 9) slab.step(dt, age);
        rays = step(0, 0.12, age) * (1 - step(0.4, 1.7, age)) * 0.8 * (1 - step(4, 11, depth));
      } else {
        const u = clamp(mending);
        const ride = step(0, 0.14, u);
        mendFrom.forEach((m, i) => {
          const p = slab!.pieces[i];
          const a = i * 2.4 + u * 5;
          const r = 0.5 + p.rnd[1] * Math.min(Wv, Hv) * 0.42;
          p.pos = [mix(m.pos[0], Math.cos(a) * r, ride), mix(m.pos[1], Math.sin(a) * r, ride), mix(m.pos[2], F[3] - D * (1.05 + p.rnd[0] * 1.5), ride)];
          p.q = turn([p.rnd[0] - 0.5, p.rnd[1] - 0.5, p.rnd[2] - 0.5], u * 9 * (1 + p.rnd[3]) + i);
        });
        const now_ = slab.pieces.map((p) => ({ pos: p.pos, q: p.q }));
        slab.mend(clamp((u - 0.42) / 0.58), now_, 0);
        rays = step(0.45, 0.6, u) * (1 - step(0.84, 0.97, u)) * 0.9;
        if (mending >= 1) {
          mode = 'whole';
          depth = 0;
          seams = slab.cutBy;
          try { localStorage.setItem(KEEP, JSON.stringify(seams)); } catch { /* private window */ }
          scrollTo({ top: 0, behavior: 'instant' });
          painted = '';
          measure();
          light = 0;
          rise.fill(0);
          settled = false;
          armed = clock;
          for (const w of shell?.weak ?? []) w.to = 0;
          send('beat', 'mended');
        }
      }
    }

    // the name comes up as the page goes down
    const up = mode === 'mending' ? 1 - step(0.74, 0.95, mending) : mode === 'whole' ? 0 : 1;
    for (let i = 0; i < 8; i += 1) {
      const t = clamp((Math.min(age, arrived + 0.5) - 0.62 - i * 0.055) / 1.15);
      rise[i] = mode === 'mending' ? up : up * (1 - (1 - t) ** 4);
    }

    // ---- light past the pieces, small
    if (rays > 0.01 && slab && prog.mask && prog.rays && prog.glow) {
      const [w, h] = [Math.max(2, Math.round((W * dpr) / 5)), Math.max(2, Math.round((H * dpr) / 5))];
      if (!small || small.w !== w || small.h !== h) {
        const tex = small?.tex ?? gl.createTexture()!;
        const fbo = small?.fbo ?? gl.createFramebuffer()!;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
        for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        small = { fbo, tex, w, h };
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.fbo);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(prog.glow.p);
      gl.uniform2f(prog.glow.u.uSize, w, h);
      gl.bindVertexArray(bare);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      slab.draw(slab.live, prog.mask);
      gl.enable(gl.DEPTH_TEST);
    }

    // ---- everything solid
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    picture.begin(share);
    const covered = mode === 'whole';
    // nearest first, so what is hidden behind it costs nothing
    if (slab && (mode !== 'broken' || age < 9 || depth < 30 || depth > DEEP.floor - 70)) slab.draw();
    if (shaft && prog.tower && !covered && depth < 38) drawTowers(gl, prog.tower, shaft, rise);
    const dist = (g: Gate) => F[3] + DEEP[g];
    const half: P2 = tall ? [2.1, 4.4] : [7.4, 4.7];
    const adds: (() => void)[] = [];
    if (shell && dist('shell') > -0.3 && dist('shell') < 62) {
      runShell(dt);
      const a = shellAt();
      const gone = step(D * 0.66, D * 0.24, dist('shell'));
      shell.draw(a, lie(), [does.line, does.fixed, does.guard, gone]);
      adds.push(() => {
        shell!.drawBots(a, (1 - gone) * step(60, 20, dist('shell')) * (tall ? 0.6 : 1), Math.max(does.fixed, 0.35), does.guard);
        shell!.drawShots(from, to);
      });
      if (!touched && phase === 'raw' && dist('shell') < D * 1.35 && dist('shell') > D * 0.8) {
        autoShot += dt;
        if (autoShot > 1.1) {
          autoShot = 0;
          const left = shell.weak.filter((w) => !w.to);
          if (left.length > 9) {
            const w = left[Math.floor(Math.random() * left.length)];
            const [x, y] = onScreen(a[0] + w.x * a[3], a[1] + w.y * a[3], a[2] + w.z * a[3]);
            shoot(x, y, true);
          }
        }
      }
    }
    if (doors && dist('doors') > -0.02 && dist('doors') < 60) {
      const far = dist('doors');
      const reach = (Math.hypot(Wv, Hv) / 2) * (far / F[2]) * 1.12 + Math.hypot(F[4], F[5]);
      wave += dt / 2.6;
      if (wave > 1.25) wave = 0;
      const p = under(ptr.sx, ptr.sy, -DEEP.doors);
      const c = spacing();
      doors.draw([0, 0, -DEEP.doors, c], half, reach, [p[0], p[1], Math.max(c * 1.6, (40 / k) * (far / F[2])), ptr.on * step(26, 12, far)], [wave * reach, reach * 0.07], (1.68 * c * k * px_ * F[2]) / Math.max(far, 0.01));
      adds.push(() => doors!.drawBeams([0, 0, -DEEP.doors, c], step(46, 14, far)));
      const sees = far < D * 2.2 && far > 0.12;
      if (sees && ptr.on > 0.3) {
        const port = doorNear(p[0], p[1], c);
        if (port !== wasPort || (port && Math.abs(ptr.sx - portAt) > 0.5)) {
          wasPort = port;
          portAt = ptr.sx;
          const [ax, ay] = doorAt(port || 1, c);
          const [hx, hy, big] = onScreen(ax, ay + c * 0.9, -DEEP.doors);
          send('port', port ? { n: port, x: big * c * k > 16 ? hx : ptr.sx, y: Math.min(hy, ptr.sy) - 8 } : null);
        }
      } else if (wasPort) {
        wasPort = 0;
        send('port', null);
      }
      // labels wait until the words have gone by
      const words = wordsEnd - s;
      pins.forEach((pin) => {
        const { el, port, half: half_ } = pin;
        const [x, y] = doorAt(port, c);
        const [sx, sy, scale] = onScreen(x, y, -DEEP.doors);
        const from_ = port > 3000 ? 0.75 : port > 400 ? 2.4 : port > 50 ? 6.5 : 13;
        const on = sees && scale > from_ && scale < 70 && sx > -20 && sx < W + 20 && sy > Math.max(60, words + 44) && sy < H - 110;
        if (on !== pin.on) el.classList.toggle('is-on', (pin.on = on));
        if (on) {
          const gap = Math.max(20, c * scale * k * 1.15);
          el.style.transform = `translate(${clamp(sx, half_, W - half_).toFixed(1)}px,${(port === 23 ? sy + gap : sy - gap).toFixed(1)}px) translate(-50%,${port === 23 ? '0' : '-100%'})`;
        }
      });
    } else if (wasPort !== -1) {
      wasPort = -1;
      send('port', null);
      for (const pin of pins) if (pin.on) pin.el.classList.toggle('is-on', (pin.on = false));
    }
    if (strings && dist('strings') > -0.4 && dist('strings') < 30) {
      tuned += (tuneTo - tuned) * ease(9);
      const gap = (Wv * (tall ? 0.86 : 0.62)) / STRINGS;
      part = step(D * 0.5, D * 0.08, dist('strings')) * gap * 0.75;
      strings.step(dt, tuned, gap);
      // they reach out from the middle as you come near, so they never cross the words above
      const grown = step(0.6, 0.86, F[2] / Math.max(dist('strings'), 0.01));
      strings.draw([0, 0, -DEEP.strings, gap], Hv * 0.62 * grown, tall ? 0.03 : 0.04, part, tuned);
      adds.push(() => strings!.drawBlur());
      const wires = strings.wires;
      notes.forEach((el, i) => {
        const [sx, , scale] = onScreen((i - (STRINGS - 1) / 2) * gap + wires[i].x, 0, -DEEP.strings);
        el.style.transform = `translateX(${sx.toFixed(1)}px) translateX(-50%)`;
        el.style.opacity = scale > 0.84 && scale < 1.9 ? '1' : '0';
      });
    }
    if (prog.floor && dist('floor') < 110) {
      gl.useProgram(prog.floor.p);
      gl.uniform3f(prog.floor.u.uFloor, half[0] * 1.02, half[1] * 1.02, -DEEP.floor);
      gl.bindVertexArray(bare);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    let halos: (() => void) | null = null;
    const shut = doors && depth < DEEP.doors + D;
    if (shaft && prog.wall && prog.halo && !covered) halos = drawWalls(gl, prog.wall, prog.halo, shaft, F[3], Math.min(130, (shut ? DEEP.doors : DEEP.floor + 0.02) + F[3] + 0.5), CLEAR);
    if (prog.back) {
      gl.useProgram(prog.back.p);
      gl.uniform1f(prog.back.u.uPage, mode === 'whole' ? 1 : 0);
      gl.uniform4fv(prog.back.u.uPush, push);
      gl.bindVertexArray(bare);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);
    }

    // ---- and everything made of light
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    halos?.();
    adds.forEach((fn) => fn());
    if (storm && depth > DEEP.doors) {
      if (depth < 126 && clock > nextStrike) {
        nextStrike = clock + 1.1 + Math.random() * 2.4;
        const x = (Math.random() - 0.5) * half[0] * 1.7;
        const z = -Math.max(depth - D + 7, DEEP.doors + 5) - Math.random() * 12;
        storm.strike(x, half[1], x + (Math.random() - 0.5) * half[0], -half[1], z, clock);
      }
      storm.draw(clock);
    }
    if (prog.dust && !covered) {
      gl.useProgram(prog.dust.p);
      gl.uniform1f(prog.dust.u.uInk, A.ink);
      gl.blendFunc(A.ink ? gl.ZERO : gl.ONE, A.ink ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
      gl.bindVertexArray(bare);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, DUST);
      gl.blendFunc(gl.ONE, gl.ONE);
    }
    if (rays > 0.01 && small && prog.rays) {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(prog.rays.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, small.tex);
      gl.uniform1i(prog.rays.u.uTex, 0);
      gl.uniform2f(prog.rays.u.uSize, picture.w, picture.h);
      gl.uniform1f(prog.rays.u.uPower, rays);
      gl.bindVertexArray(bare);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    if (prog.smooth) {
      const head = mode === 'broken' ? heads.find((h) => h.end > s && h.top < s + H) : undefined;
      picture.show(prog.smooth, head ? [(H - (head.top - s)) * dpr, (H - (head.end - s)) * dpr, head.much, head.light] : [0, 0, 0, 0]);
    }
    if (mode !== 'whole' || pressed > 0.004 || press || clock - armed < 60) next(resting(now));
    else last = 0;
  };
  let armed = 0;
  let touchedAt = -1e9;
  let nap = 0;
  let hidden = false;
  const beat = (now: number) => {
    raf = 0;
    const rests = resting(now);
    if (pace.due(now, rests)) frame(now);
    else next(false);
  };
  /** The next frame. At rest it sleeps in between, instead of being woken on every beat of the screen. */
  const next = (rests: boolean) => {
    if (raf || nap || dead || hidden) return;
    // slower still while the rest is arriving, or once nobody has touched it for a while
    if (rests) nap = window.setTimeout(() => { nap = 0; next(false); }, !here || performance.now() - touchedAt > 25000 ? 52 : 22);
    else raf = requestAnimationFrame(beat);
  };
  /** Something changed: draw it. */
  const kick = () => {
    if (nap) nap = (clearTimeout(nap), 0);
    next(false);
  };
  /** Somebody did something: draw it, and keep to the full rate for a while. */
  const wake = () => {
    touchedAt = performance.now();
    kick();
  };
  /** Everything has arrived. */
  let here = false;

  // ================= fingers, cursors, tilt
  const gateAt = (t: EventTarget | null) => (t as Element | null)?.closest?.<HTMLElement>('[data-gate]')?.dataset.gate as Gate | undefined;
  const point = (x: number, y: number, hold = 0) => {
    if (ptr.on < 0.03) [ptr.sx, ptr.sy] = [x, y];
    [ptr.x, ptr.y, ptr.want] = [x, y, 1];
    ptr.until = hold ? performance.now() + hold : 0;
    wake();
  };
  let was: P2 | null = null;
  const strum = (x: number, y: number, target: EventTarget | null) => {
    if (!strings || gateAt(target) !== 'strings') { was = null; return; }
    const gap = (Wv * (tall ? 0.86 : 0.62)) / STRINGS;
    if (was) {
      for (let i = 0; i < STRINGS; i += 1) {
        const [sx] = onScreen((i - (STRINGS - 1) / 2) * gap + strings.wires[i].x, 0, -DEEP.strings);
        if (was[0] < sx !== x < sx) pluck(i, y, Math.min(1, 0.35 + Math.abs(x - was[0]) / 40));
      }
    }
    was = [x, y];
  };
  const pluck = (i: number, y: number, hard: number, silent = false) => {
    if (!strings) return;
    const [, py] = under(0, y, -DEEP.strings);
    const w = strings.wires[i];
    w.at = clamp(py / (Hv * 1.24) + 0.5, 0.08, 0.92);
    w.swing = (tall ? 0.23 : 0.46) * (0.45 + 0.55 * hard);
    w.phase = 0;
    navigator.vibrate?.(5);
    if (!silent) send('plucked', { i, hard });
    wake();
  };
  const onDown = (e: PointerEvent) => {
    if (!W) return;
    if ((e.target as Element).closest?.('a, button, input, textarea, dialog, [data-quiet]')) return;
    ptr.fine = e.pointerType === 'mouse';
    point(e.clientX, e.clientY);
    if (mode === 'whole' && scrollY < innerHeight * 0.5) return blow(e.clientX, e.clientY + scrollY);
    was = null;
    strum(e.clientX, e.clientY, e.target);
  };
  const onMove = (e: PointerEvent) => {
    if (!W || !path) return;
    if (e.pointerType === 'mouse') {
      point(e.clientX, e.clientY);
      lean.tx = (e.clientX / W - 0.5) * -2;
      lean.ty = (e.clientY / H - 0.5) * 2;
      if (mode === 'whole' && clock - armed > 0.4) press = scrollY < 10 && !(e.target as Element).closest?.('a, button') ? under(e.clientX, e.clientY, 0) : null;
    } else if (e.isPrimary) point(e.clientX, e.clientY);
    if (e.pointerType !== 'mouse' || e.buttons || gateAt(e.target) === 'strings') strum(e.clientX, e.clientY, e.target);
  };
  const onUp = () => {
    ptr.until = performance.now() + (ptr.fine ? 1e9 : 900);
    was = null;
  };
  const onTap = (e: MouseEvent) => {
    const g = gateAt(e.target);
    if ((e.target as Element).closest?.('a, button, input, [data-quiet]')) return;
    if (g === 'shell') {
      touched = true;
      shoot(e.clientX, e.clientY, true);
      wake();
    }
    if (g === 'strings' && strings) {
      const gap = (Wv * (tall ? 0.86 : 0.62)) / STRINGS;
      const all = strings.wires.map((w, i) => Math.abs(onScreen((i - (STRINGS - 1) / 2) * gap + w.x, 0, -DEEP.strings)[0] - e.clientX));
      const i = all.indexOf(Math.min(...all));
      if (all[i] < 34 && strings.wires[i].swing < 0.05) pluck(i, e.clientY, 0.7);
    }
  };
  const onScroll = () => {
    if (mode === 'whole' && scrollY > 3 && slab) blow(ptr.want ? ptr.x : W * 0.5, ptr.want ? ptr.y : H * 0.42);
    wake();
  };
  let level: P2 | null = null;
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null) return;
    root.dataset.tilt = 'on';
    // whatever way the phone is being held is level; it drifts there again after a while
    level ??= [e.gamma, e.beta];
    level = [level[0] + (e.gamma - level[0]) * 0.004, level[1] + (e.beta - level[1]) * 0.004];
    lean.tx = clamp((e.gamma - level[0]) / 20, -1, 1) || 0.0001;
    lean.ty = clamp((e.beta - level[1]) / 20, -1, 1) || 0.0001;
  };
  const askTilt = async () => {
    const D_ = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if ((await D_.requestPermission?.()) === 'granted') addEventListener('deviceorientation', onTilt);
    root.dataset.tilt = 'on';
  };
  const onVis = () => {
    last = 0;
    wake();
  };
  const passive = { passive: true } as const;
  const listen: [EventTarget, string, (e: never) => void, AddEventListenerOptions?][] = [
    [window, 'pointerdown', onDown, passive], [window, 'pointermove', onMove, passive], [window, 'pointerup', onUp, passive], [window, 'pointercancel', onUp, passive],
    [window, 'click', onTap], [window, 'scroll', onScroll, passive], [document, 'visibilitychange', onVis],
  ];
  listen.forEach(([t, name, fn, o]) => t.addEventListener(name, fn as EventListener, o));
  if (matchMedia('(pointer: coarse)').matches) addEventListener('deviceorientation', onTilt);
  const ears = [
    hear('mend', mend), hear('tilt', () => void askTilt()),
    hear('covered', (on) => {
      hidden = on;
      last = 0;
      if (!on) wake();
    }),
    hear('shell', (to_) => {
      touched = true;
      if (to_ === 'measure') { phase = 'measured'; does.line = 1.7; }
      if (to_ === 'fix') {
        phase = 'fixed';
        shell?.weak.forEach((w, i) => { w.to = 0; (w as { back?: number }).back = clock + i * 0.045; });
      }
      if (to_ === 'guard') phase = 'guarded';
      if (to_ === 'reset') { phase = 'raw'; does.line = 9; }
      wake();
    }),
    hear('strike', ({ at }) => {
      if (!storm) return;
      const box = gates.find((g) => g.id === 'storm')?.el.querySelector('[data-ground-rod]')?.getBoundingClientRect();
      const x = W * (0.08 + 0.84 * ((((at % 10) + 10) % 10) / 9));
      const a = under(x + (Math.random() - 0.5) * W * 0.12, -20, -DEEP.storm);
      const b = under(box ? clamp(x, box.left + 14, box.right - 14) : x, box ? box.top + 2 : H * 0.6, -DEEP.storm);
      storm.strike(a[0], a[1], b[0], b[1], -DEEP.storm, clock);
      navigator.vibrate?.(9);
      wake();
    }),
    hear('tune', (on) => { tuneTo = on ? 1 : 0; strings?.wires.forEach((w) => (w.swing = Math.max(w.swing, 0.05))); wake(); }),
    // below zero: the sound is already coming from somewhere else
    hear('pluck', (i) => pluck(i < 0 ? -1 - i : i, H * (0.35 + Math.random() * 0.2), 0.75, i < 0)),
  ];

  // ================= arriving, most needed first
  const ro = new ResizeObserver(() => measure());
  let shape: 'tall' | 'wide' = innerWidth / innerHeight < 0.92 ? 'tall' : 'wide';
  /** Nothing is brought in while the page is coming apart: loading can wait for that, and that can't wait for loading. */
  const quiet = () =>
    new Promise<void>((go) => {
      const look = () => (mode === 'broken' && clock - struck < 2.3 && depth < 4 && !dead ? setTimeout(look, 90) : go());
      look();
    });
  /** A tall screen and a wide one look down different shafts. */
  const bring = async () => {
    const mine = shape;
    const old = shaft;
    await loadShaft(gl, mine, (s) => {
      if (mine !== shape || dead) return;
      shaft = s;
      for (const t of [...(old?.parts.crown?.tex ?? []), ...(old?.parts.deep?.tex ?? []), old?.towers.tex]) if (t) gl.deleteTexture(t);
      performance.mark('fall:shaft');
      kick();
    }, quiet);
  };
  void (async () => {
    const make = compile;
    // the slab needs nothing but the page itself, so it is there almost at once
    const [page, smooth] = await Promise.all([make(PAGE_VERT, PAGE_FRAG), make(SMOOTH_VERT, SMOOTH_FRAG), Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))])]);
    if (dead) return;
    slab = new Slab(gl, page);
    prog.smooth = smooth;
    gl.clearColor(0.012, 0.03, 0.02, 1);
    measure();
    if (mode === 'broken') { slab.cut(W, H, MARGIN, k, [W * 0.5, H * 0.45], 7); slab.hit(); for (const p of slab.pieces) if (!p.rim) p.pos[2] = -400; }
    frame(performance.now());
    ro.observe(document.body);
    ro.observe(canvas);
    send('beat', mode === 'whole' ? 'ready' : 'open');
    armed = clock;
    const add = async (name: keyof typeof prog, v: string, f: string) => { prog[name] = await make(v, f); };
    await Promise.all([add('back', BACK_VERT, BACK_FRAG), add('mask', PAGE_VERT, MASK_FRAG), add('glow', BACK_VERT, GLOW_FRAG), add('rays', BACK_VERT, RAYS_FRAG)]);
    kick();
    performance.mark('fall:page');
    const walls = Promise.all([add('wall', WALL_VERT, WALL_FRAG), add('halo', HALO_VERT, HALO_FRAG), add('tower', TOWER_VERT, TOWER_FRAG), add('dust', DUST_VERT, DUST_FRAG)]);
    const load = bring();
    await walls;
    kick();
    await load;
    if (dead) return;
    const lite = Math.min(innerWidth, innerHeight) < 700;
    await quiet();
    shell = new Shell(gl, await make(SHELL_VERT, SHELL_FRAG), await make(BOT_VERT, BOT_FRAG), await make(SHOT_VERT, SHOT_FRAG), lite);
    await quiet();
    doors = new Doors(gl, await make(DOOR_VERT, DOOR_FRAG), await make(BASE_VERT, BASE_FRAG), await make(BEAM_VERT, BEAM_FRAG));
    await quiet();
    storm = new Storm(gl, await make(BOLT_VERT, BOLT_FRAG));
    strings = new Strings(gl, await make(STRING_VERT, STRING_FRAG));
    await add('floor', FLOOR_VERT, FLOOR_FRAG);
    performance.mark('fall:all');
    here = true;
    kick();
  })().catch((err) => {
    console.warn('[fall]', err);
    send('beat', 'none');
  });

  return {
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(nap);
      ro.disconnect();
      removeEventListener('deviceorientation', onTilt);
      listen.forEach(([t, name, fn]) => t.removeEventListener(name, fn as EventListener));
      ears.forEach((off) => off());
    },
  };
}
