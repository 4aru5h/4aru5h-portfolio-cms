import { useEffect, useRef, useState } from 'react';
import { hear, send, type Notes } from '../bus';
import { IDENTITY } from '../data/portfolio';
import { reveal } from '../reveal';

/** Resolves once the page can really be seen: starting the graphics engine holds up the first paint. */
const painted = () =>
  new Promise<void>((done) => {
    if (performance.getEntriesByName('first-contentful-paint').length) return done();
    window.setTimeout(done, 900);
    try {
      new PerformanceObserver((list, o) => {
        if (!list.getEntriesByName('first-contentful-paint').length) return;
        o.disconnect();
        done();
      }).observe({ type: 'paint', buffered: true });
    } catch {
      done();
    }
  });

/** The canvas everything behind the page is drawn on. It is fetched once the page itself can be read. */
export function Behind() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const off = hear('beat', (b) => {
      root.dataset.beat = b;
      // the bar of the browser belongs to the page: it goes dark with it
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', b === 'broken' || b === 'open' || b === 'mending' ? '#0a0a0a' : '#f2f0ea');
      if (b === 'none') root.classList.replace('falls', 'flat') || root.classList.add('flat');
    });
    const stop = reveal();
    if (!root.classList.contains('falls')) {
      send('beat', 'none');
      return off;
    }
    let fall: { destroy(): void } | null = null;
    let gone = false;
    const el = canvas.current;
    let again = () => undefined as void;
    // a phone may take the graphics away while you are in another app. When it gives them back, everything is made anew
    const lost = (e: Event) => e.preventDefault();
    const back = () => again();
    el?.addEventListener('webglcontextlost', lost);
    el?.addEventListener('webglcontextrestored', back);
    void painted()
      .then(() => import('../fall/fall'))
      .then(({ mountFall }) => {
        if (gone || !el) return;
        again = () => {
          fall?.destroy();
          fall = mountFall(el);
        };
        again();
      })
      .catch((err) => {
        console.warn('[fall]', err);
        send('beat', 'none');
      });
    return () => {
      gone = true;
      el?.removeEventListener('webglcontextlost', lost);
      el?.removeEventListener('webglcontextrestored', back);
      fall?.destroy();
      stop();
      off();
    };
  }, []);
  return <canvas ref={canvas} className="behind" aria-hidden="true" />;
}

export function Hero() {
  const [beat, setBeat] = useState<Notes['beat'] | ''>('');
  const [mended, setMended] = useState(false);
  const [canTilt, setCanTilt] = useState(false);
  useEffect(() => {
    try {
      setMended(!!localStorage.getItem('4aru5h:seams'));
    } catch {
      /* private window */
    }
    setCanTilt(typeof DeviceOrientationEvent !== 'undefined' && 'requestPermission' in DeviceOrientationEvent);
    return hear('beat', (b) => {
      setBeat(b);
      if (b === 'mending') setMended(true);
    });
  }, []);
  const open = beat === 'broken' || beat === 'open';
  return (
    <section id="top" className="top" aria-labelledby="title">
      <div className="page">
        <p className="page-who">
          <span data-ink="">{IDENTITY.name}</span>
          <span data-ink="">Mumbai</span>
        </p>
        <h1 id="title">
          <span data-ink="">I build</span> <span data-ink="">software</span> <span data-ink="">from scratch,</span> <em data-ink="mark">then try to</em>{' '}
          <em data-ink="mark" data-crack="">
            break it.
          </em>
        </h1>
        <p className="page-hint" aria-hidden="true">
          <span className="by-touch" data-ink="">
            {mended ? 'Mended. Tap to break it again' : 'Tap to break it'}
          </span>
          <span className="by-mouse" data-ink="">
            {mended ? 'Mended. Click to break it again' : 'Click to break it'}
          </span>
        </p>
      </div>
      <div className={`drop ${open ? 'is-on' : ''}`}>
        <p>
          <b>{IDENTITY.name}.</b> Security and systems engineer in Mumbai, founder of Carapace.
        </p>
        <p className="drop-go">
          <a href="#about">
            Fall in <i aria-hidden="true" />
          </a>
          {canTilt && (
            <button type="button" className="by-touch" onClick={() => send('tilt', undefined)}>
              Tilt to look down
            </button>
          )}
        </p>
      </div>
    </section>
  );
}

/** The mark: a square hole in the page, with the light coming up it. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 64 64" aria-hidden="true">
      <path fill="#f2f0ea" d="M0 0h64v64H0z" />
      <path fill="#0a0a0a" d="M7 7h50v50H7z" />
      <path fill="#1f5b3d" d="M7 7l17 19h16L57 7zM7 57l17-19h16l17 19z" />
      <path fill="#2f8a5c" d="M7 7l17 19v12L7 57zM57 7L40 26v12l17 19z" />
      <path fill="#7ff4b0" d="M24 26h16v12H24z" />
    </svg>
  );
}
