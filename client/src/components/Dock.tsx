import { useEffect, useRef, useState } from 'react';
import { send } from '../bus';
import { IDENTITY, RESUME_URL } from '../data/portfolio';
import { away } from '../lib';
import { Mark } from './Hero';
import { GitHub } from './Icons';

const PLACES = [
  { id: 'about', label: 'About' },
  { id: 'carapace', label: 'Carapace' },
  { id: 'threat-detection', label: '65,535 doors' },
  { id: 'bolt-lang', label: 'bolt-lang' },
  { id: 'vocal-pitch-corrector', label: 'Auto-tune' },
  { id: 'experience', label: 'Experience' },
  { id: 'skills', label: 'Skills' },
  { id: 'contact', label: 'Contact' },
];

/** Everything a thumb needs, at the thumb. */
export function Dock() {
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [here, setHere] = useState('');
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setHere(e.target.id);
      },
      { rootMargin: '-45% 0px -54% 0px' },
    );
    for (const id of ['top', ...PLACES.map((p) => p.id)]) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  const close = () => menu.current?.close();
  const where = PLACES.find((p) => p.id === here)?.label;
  return (
    <>
      <nav className="dock" aria-label="Quick links">
        <button
          type="button"
          className="dock-mark"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            menu.current?.showModal();
            setOpen(true);
            send('covered', true);
          }}
        >
          <Mark />
          <span>Menu</span>
        </button>
        <a className="btn btn-mint" href={`mailto:${IDENTITY.email}`}>
          Email me
        </a>
        <a className="dock-icon" href={IDENTITY.github} {...away} aria-label="GitHub">
          <GitHub size={22} />
        </a>
      </nav>
      <dialog ref={menu} className="menu" aria-label="Menu" onClose={() => {
          setOpen(false);
          send('covered', false);
        }}>
        <nav aria-label="Menu">
          {PLACES.map((p) => (
            <a key={p.id} href={`#${p.id}`} onClick={close} aria-current={p.label === where ? 'location' : undefined}>
              {p.label}
            </a>
          ))}
        </nav>
        <div className="menu-foot">
          <button type="button" className="btn btn-mint" onClick={close}>
            Close
          </button>
          <a href={RESUME_URL} {...away} className="btn btn-dark">
            Résumé
          </a>
        </div>
      </dialog>
    </>
  );
}
