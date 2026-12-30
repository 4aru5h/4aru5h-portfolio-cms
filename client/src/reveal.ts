/**
 * The first screen is laid out by itself, so that it can be seen as early as possible; index.html holds the rest back.
 * This lets the rest in once the page can be broken: a section at a time, whenever there is a moment, and all of it at
 * once if anybody starts to scroll.
 */
import { hear } from './bus';

export function reveal(): () => void {
  const root = document.documentElement;
  if (!root.classList.contains('hold')) return () => undefined;
  const rest = [...document.querySelectorAll<HTMLElement>('main > section:not(#top), footer')];
  let timer = 0;
  /** Nothing may get in the way while the page breaks. */
  let calmUntil = 0;
  const all = () => {
    stop();
    root.classList.remove('hold');
  };
  const one = () => {
    if (!root.classList.contains('hold')) return;
    const wait = calmUntil - performance.now();
    if (wait > 0) return later(wait);
    const next = rest.shift();
    if (!next) return all();
    next.dataset.in = '';
    later(40);
  };
  const later = (ms: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(one, { timeout: 500 }) : one()), ms);
  };
  const wants = ['wheel', 'touchmove', 'keydown'] as const;
  wants.forEach((w) => addEventListener(w, all, { passive: true, capture: true }));
  // a link needs somewhere to go; the tap that breaks the page does not
  const link = (e: Event) => {
    if ((e.target as Element).closest?.('a, button')) all();
  };
  addEventListener('click', link, true);
  const off = hear('beat', (b) => {
    if (b === 'none') return all();
    if (b === 'broken') calmUntil = performance.now() + 2300;
    later(60);
  });
  timer = window.setTimeout(all, 6000);
  const stop = () => {
    clearTimeout(timer);
    off();
    wants.forEach((w) => removeEventListener(w, all, { capture: true }));
    removeEventListener('click', link, true);
  };
  return stop;
}
