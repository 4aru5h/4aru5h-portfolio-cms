import { useEffect, useRef } from 'react';

const ROWS = ['Build it. Break it. Learn why. ', 'Recon. Parse. Detect. Harden. '];

/** Two rows of type that run against each other and lean with the speed of the scroll. Decorative. */
export function Band() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rows = Array.from(el.querySelectorAll<HTMLElement>('p'));
    let widths: number[] = [];
    const size = () => (widths = rows.map((r) => r.scrollWidth / 4));
    size();
    void document.fonts.ready.then(size);
    let raf = 0;
    let x = 0;
    let vel = 0;
    let y = window.scrollY;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last) || 16;
      last = now;
      const dy = window.scrollY - y;
      y = window.scrollY;
      if (Math.abs(dy) < 400) vel += (dy / dt - vel) * 0.12;
      x += (0.045 + Math.abs(vel) * 0.22) * dt;
      rows.forEach((r, i) => {
        const w = widths[i] || 1;
        const at = i ? (x % w) - w : -(x % w);
        r.style.transform = `translate3d(${at.toFixed(1)}px,0,0) skewX(${Math.max(-12, Math.min(12, vel * -5)).toFixed(2)}deg)`;
      });
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (!e.isIntersecting) return;
      last = performance.now();
      y = window.scrollY;
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    window.addEventListener('resize', size);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
    };
  }, []);
  return (
    <div className="band" ref={host} aria-hidden="true" data-ground="carbon">
      {ROWS.map((t) => (
        <p key={t}>{t.repeat(4)}</p>
      ))}
    </div>
  );
}
