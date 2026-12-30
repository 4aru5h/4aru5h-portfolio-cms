/** Notes passed between the page and the fall behind it. Neither needs to know whether the other is there. */
export interface Notes {
  /** To the fall. */
  shell: 'measure' | 'fix' | 'guard' | 'reset';
  strike: { at: number; power?: number };
  tune: boolean;
  pluck: number;
  mend: void;
  tilt: void;
  /** Something opaque is over all of it: there is no use in drawing. */
  covered: boolean;
  /** From the fall. */
  beat: 'ready' | 'broken' | 'open' | 'mending' | 'mended' | 'none';
  holes: { out: number; bounced: boolean };
  port: { n: number; x: number; y: number } | null;
  plucked: { i: number; hard: number };
}
const target = new EventTarget();
export function send<K extends keyof Notes>(type: K, detail: Notes[K]) {
  target.dispatchEvent(new CustomEvent(type, { detail }));
}
export function hear<K extends keyof Notes>(type: K, fn: (detail: Notes[K]) => void): () => void {
  const f = (e: Event) => fn((e as CustomEvent<Notes[K]>).detail);
  target.addEventListener(type, f);
  return () => target.removeEventListener(type, f);
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
