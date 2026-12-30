export const away = { target: '_blank', rel: 'noopener noreferrer' } as const;

/**
 * The outline of a piece of the broken page, as a clip-path. The breaks are in px and the sides in percent, so a piece can
 * be any size. The same seed always gives the same piece, on the server and in the browser.
 */
export function shard(seed: number, deep = 30, side = 9): string {
  let s = Math.imul(seed + 11, 2654435761) >>> 0;
  const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const run = (n: number, amp: number) => {
    let y = r() * amp;
    return Array.from({ length: n + 1 }, (_, i) => {
      if (i) y = Math.max(0, Math.min(amp, y + (r() - 0.5) * amp * (r() < 0.3 ? 2.2 : 0.7)));
      const t = i === 0 ? 0 : i === n ? 1 : (i + (r() - 0.5) * 0.8) / n;
      return [+(t * 100).toFixed(1), +y.toFixed(1)];
    });
  };
  const top = run(9, deep);
  const right = run(7, side).slice(1, -1);
  const bottom = run(8, deep).reverse();
  const left = run(6, side).slice(1, -1).reverse();
  return `polygon(${[
    ...top.map(([t, y]) => `${t}% ${y}px`),
    ...right.map(([t, x]) => `calc(100% - ${x}px) ${t}%`),
    ...bottom.map(([t, y]) => `${t}% calc(100% - ${y}px)`),
    ...left.map(([t, x]) => `${x}px ${t}%`),
  ].join(',')})`;
}
