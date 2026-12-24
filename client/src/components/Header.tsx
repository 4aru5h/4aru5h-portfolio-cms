import { useEffect, useRef, useState } from 'react';
import { CARAPACE, IDENTITY, RESUME_URL } from '../data/portfolio';
import { ArrowRight, ArrowUpRight, Download, Mail } from './Icons';

const NAV = [
  { id: 'carapace', label: 'Carapace' },
  { id: 'experience', label: 'Experience' },
  { id: 'skills', label: 'Skills' },
  { id: 'work', label: 'Other work' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];

/** The section under the upper part of the screen. */
function useActive(): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) seen.add(e.target.id);
          else seen.delete(e.target.id);
        }
        setActive([...NAV].reverse().find((n) => seen.has(n.id))?.id ?? null);
      },
      { rootMargin: '-25% 0px -70% 0px' },
    );
    for (const n of NAV) {
      const el = document.getElementById(n.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return active;
}

export function Header() {
  const active = useActive();
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  // The sheet is for small screens; widening the window puts it away.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1000px)');
    const shut = () => {
      if (wide.matches) menu.current?.close();
    };
    wide.addEventListener('change', shut);
    return () => wide.removeEventListener('change', shut);
  }, []);

  const show = () => {
    menu.current?.showModal();
    setOpen(true);
  };
  const close = () => menu.current?.close();

  return (
    <header className="top">
      <a href="#top" className="wordmark" aria-label={`${IDENTITY.name}, back to top`}>
        4aru5h
      </a>
      <nav className="top-nav" aria-label="Primary">
        {NAV.map((n) => (
          <a key={n.id} href={`#${n.id}`} aria-current={active === n.id ? 'location' : undefined}>
            {n.label}
          </a>
        ))}
      </nav>
      <a href={CARAPACE.url} target="_blank" rel="noopener noreferrer" className="top-out">
        <span>{CARAPACE.host}</span>
        <ArrowUpRight size={16} />
      </a>
      <button type="button" className="top-menu" aria-haspopup="dialog" aria-expanded={open} onClick={show}>
        Menu
      </button>

      <dialog ref={menu} className="sheet" aria-label="Menu" onClose={() => setOpen(false)}>
        <div className="sheet-head">
          <span className="wordmark">4aru5h</span>
          <button type="button" className="top-menu" onClick={close}>
            Close
          </button>
        </div>
        <nav className="sheet-nav" aria-label="Menu">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} onClick={close}>
              <span>{n.label}</span>
              <ArrowRight size={22} />
            </a>
          ))}
        </nav>
        <div className="sheet-foot">
          <a href={`mailto:${IDENTITY.email}`} className="btn btn-line">
            <span>Email me</span>
            <Mail size={18} />
          </a>
          <a href={RESUME_URL} target="_blank" rel="noopener noreferrer" className="btn btn-line">
            <span>Résumé</span>
            <Download size={18} />
          </a>
        </div>
      </dialog>
    </header>
  );
}
