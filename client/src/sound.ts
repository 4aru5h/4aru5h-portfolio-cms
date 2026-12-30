/** Plucked strings, worked out sample by sample (Karplus and Strong), and the pitch corrector's own demo files. Nothing sounds until you touch a string. */
import { NOTES, SUNG } from './fall/strings';
import corrected from './audio/corrected.mp3?url';
import original from './audio/original.mp3?url';

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let room: ConvolverNode | null = null;
let quiet = false;
const made = new Map<string, AudioBuffer>();
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

function start() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    out = ctx.createGain();
    out.gain.value = 0.5;
    const soft = ctx.createDynamicsCompressor();
    out.connect(soft).connect(ctx.destination);
    // a hall: noise that dies away
    room = ctx.createConvolver();
    const n = Math.floor(ctx.sampleRate * 2.2);
    const tail = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const d = tail.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i += 1) {
        low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * (i / n));
        d[i] = low * (1 - i / n) ** 3.2;
      }
    }
    room.buffer = tail;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    room.connect(wet).connect(out);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function wire(midi: number): AudioBuffer {
  const key = midi.toFixed(2);
  const have = made.get(key);
  if (have) return have;
  const { sampleRate: sr } = ctx!;
  const n = Math.floor(sr * 2.8);
  const buf = ctx!.createBuffer(1, n, sr);
  const y = buf.getChannelData(0);
  // the loop is one period long to a fraction of a sample, or the string would be out of tune by itself
  const period = sr / hz(midi) - 0.5;
  const N = Math.floor(period - 0.1);
  const d = period - N;
  const c = (1 - d) / (1 + d);
  const line = new Float32Array(N + 1);
  let soft = 0;
  for (let i = 0; i < N; i += 1) {
    soft += (Math.random() * 2 - 1 - soft) * 0.42;
    line[i] = soft;
  }
  const at = Math.floor(N * 0.18);
  for (let i = N - 1; i >= at; i -= 1) line[i] -= line[i - at] * 0.9;
  let [prev, px, py] = [0, 0, 0];
  for (let i = 0, k = 0; i < n; i += 1, k = (k + 1) % N) {
    const v = line[k];
    const avg = (v + prev) * 0.5 * 0.9972;
    prev = v;
    const ap = c * avg + px - c * py;
    px = avg;
    py = ap;
    line[k] = ap;
    y[i] = v;
  }
  for (let i = 0; i < 64; i += 1) y[i] *= i / 64;
  for (let i = 0; i < 4000; i += 1) y[n - 1 - i] *= i / 4000;
  made.set(key, buf);
  return buf;
}

/** The string as it is tuned, over a quiet, true version of the same note: when the two disagree you hear them beat. */
export function pluck(i: number, tuned: boolean, hard: number, when = 0) {
  if (quiet) return;
  const c = start();
  const t = c.currentTime + when;
  for (const [midi, gain] of [[tuned ? NOTES[i] : SUNG[i], 0.95], [NOTES[i], 0.4]] as const) {
    const s = c.createBufferSource();
    s.buffer = wire(midi);
    const g = c.createGain();
    g.gain.value = gain * (0.35 + 0.65 * hard);
    const p = c.createStereoPanner();
    p.pan.value = (i / 5 - 0.5) * 0.9;
    s.connect(g).connect(p);
    p.connect(out!);
    p.connect(room!);
    s.start(t);
  }
}
let playing: AudioBufferSourceNode | null = null;
const files = new Map<string, Promise<AudioBuffer>>();
/** The real thing: what went into the corrector, or what came out. Resolves when it starts. */
export async function playDemo(tuned: boolean): Promise<number> {
  const c = start();
  playing?.stop();
  const src = tuned ? corrected : original;
  if (!files.has(src)) files.set(src, fetch(src).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)));
  const buf = await files.get(src)!;
  playing = c.createBufferSource();
  playing.buffer = buf;
  const g = c.createGain();
  g.gain.value = 0.22;
  const warm = c.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 2600;
  playing.connect(warm).connect(g);
  g.connect(out!);
  g.connect(room!);
  playing.start();
  return buf.duration;
}
export const setQuiet = (q: boolean) => {
  quiet = q;
  if (q) playing?.stop();
};
