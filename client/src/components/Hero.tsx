import { useState } from 'react';
import { CARAPACE, IDENTITY } from '../data/portfolio';
import { ArrowDown, ArrowUpRight, CarapaceMark } from './Icons';
import { ShellStage } from './ShellStage';

export function Hero() {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((v) => !v);

  return (
    <section id="top" aria-labelledby="hero-name">
      <ShellStage mode="idle" open={open} onTap={toggle} className="hero">
        <h1 className="hero-name" id="hero-name">
          <span>Aarush</span> <span>Sharma</span>
        </h1>
        <div className="hero-well" data-well>
          <CarapaceMark />
        </div>
        <button type="button" className="hero-open" aria-pressed={open} onClick={toggle}>
          {open ? 'Close the shell' : 'Open the shell'}
        </button>
        <div className="hero-foot">
          <p className="hero-lead">
            <strong>{IDENTITY.role}.</strong> {IDENTITY.lead}
          </p>
          <div className="hero-actions">
            <a href={CARAPACE.url} target="_blank" rel="noopener noreferrer" className="btn btn-blue">
              <span>Visit Carapace</span>
              <ArrowUpRight size={18} />
            </a>
            <a href="#engines" className="btn btn-line">
              <span>See the engines</span>
              <ArrowDown size={18} />
            </a>
          </div>
        </div>
      </ShellStage>
    </section>
  );
}
