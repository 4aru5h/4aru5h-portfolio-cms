import { useRef, useState } from 'react';
import { IDENTITY } from '../data/portfolio';
import { breakAt } from '../lib';
import { Stage } from './Field';
import { ArrowDown } from './Icons';

export function Hero() {
  const section = useRef<HTMLElement>(null);
  const [broken, setBroken] = useState(0);

  const smash = () => {
    const r = section.current?.querySelector('[data-scene]')?.getBoundingClientRect();
    if (!r) return;
    breakAt({
      x: r.left + r.width * (0.2 + Math.random() * 0.6),
      y: r.top + r.height * (0.25 + Math.random() * 0.5),
      reach: Math.max(r.width, r.height) * 0.6,
    });
    setBroken((n) => n + 1);
  };

  return (
    <section id="top" className="hero" data-ground="carbon" ref={section} aria-labelledby="hero-title">
      <Stage scene="word" className="hero-stage">
        <span className="hero-word">
          <i>4</i>aru<i>5</i>h
        </span>
      </Stage>
      <div className="hero-foot">
        <h1 id="hero-title" className="hero-title">
          <span className="line line-build">I build software from scratch,</span>{' '}
          <span className="line line-break">then try to break it.</span>
        </h1>
        <p className="hero-who">
          {IDENTITY.name}, founder of Carapace
        </p>
      </div>
      <div className="bars hero-bars">
        <button type="button" className="bar bar-lit" onClick={smash}>
          <span>{broken ? 'Break it again' : 'Break it'}</span>
          <span className="count" aria-live="polite">
            {broken > 0 && (
              <>
                {broken}
                <span className="sr-only"> {broken === 1 ? 'time' : 'times'} so far</span>
              </>
            )}
          </span>
        </button>
        <a href="#carapace" className="bar">
          <span>See the work</span>
          <ArrowDown size={20} />
        </a>
      </div>
    </section>
  );
}
