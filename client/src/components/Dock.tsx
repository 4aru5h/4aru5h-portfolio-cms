import { useEffect, useRef, useState } from 'react';
import { IDENTITY, RESUME_URL } from '../data/portfolio';
import { away } from '../lib';

const NAV = [
  { id: 'about', label: 'About' },
  { id: 'carapace', label: 'Carapace' },
  { id: 'threat-detection', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'skills', label: 'Skills' },
  { id: 'contact', label: 'Contact' },
];
/** Sections that belong to a link without being its target. */
const ALSO: Record<string, string> = { 'bolt-lang': 'threat-detection', 'vocal-pitch-corrector': 'threat-detection' };

function useActive() {
  const [active, setActive] = useState('');
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(ALSO[e.target.id] ?? e.target.id);
      },
      { rootMargin: '-45% 0px -54% 0px' },
    );
    for (const id of ['top', ...NAV.map((n) => n.id), ...Object.keys(ALSO)]) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return active;
}

function useClock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const read = () =>
      setTime(new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date()));
    read();
    const id = window.setInterval(read, 15000);
    return () => window.clearInterval(id);
  }, []);
  return time;
}

/** On a phone this sits under the thumb; from 1000px up it is the bar across the top. */
export function Dock() {
  const active = useActive();
  const time = useClock();
  const menu = useRef<HTMLDialogElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const here = NAV.find((n) => n.id === active)?.label;

  useEffect(() => {
    let raf = 0;
    const paint = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (line.current) line.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const wide = window.matchMedia('(min-width: 1000px)');
    const shut = () => {
      if (wide.matches) menu.current?.close();
    };
    paint();
    window.addEventListener('scroll', onScroll, { passive: true });
    wide.addEventListener('change', shut);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      wide.removeEventListener('change', shut);
    };
  }, []);

  const close = () => menu.current?.close();
  return (
    <header className="dock">
      <a href="#top" className="dock-mark" aria-label={`${IDENTITY.handle}, back to top`}>
        <i>4</i>aru<i>5</i>h
      </a>
      <span className="dock-here" aria-hidden="true">
        {here ?? (time ? `Mumbai, ${time}` : 'Mumbai')}
      </span>
      <nav className="dock-nav" aria-label="Primary">
        {NAV.slice(0, -1).map((n) => (
          <a key={n.id} href={`#${n.id}`} aria-current={active === n.id ? 'location' : undefined}>
            {n.label}
          </a>
        ))}
      </nav>
      <a href="#contact" className="dock-cta">
        Contact
      </a>
      <button
        type="button"
        className="dock-menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          menu.current?.showModal();
          setOpen(true);
        }}
      >
        Menu
      </button>
      <span className="dock-line" ref={line} aria-hidden="true" />

      <dialog ref={menu} className="sheet" aria-label="Menu" onClose={() => setOpen(false)}>
        <nav aria-label="Menu">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} onClick={close} aria-current={active === n.id ? 'location' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="sheet-foot">
          <a href={RESUME_URL} {...away}>
            Résumé
          </a>
          <a href={`mailto:${IDENTITY.email}`}>Email me</a>
          <button type="button" onClick={close}>
            Close
          </button>
        </div>
      </dialog>
    </header>
  );
}
