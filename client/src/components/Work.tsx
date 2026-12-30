import { useEffect, useRef, useState } from 'react';
import { hear, send } from '../bus';
import { CARAPACE, ENGINES, FINDINGS, PROJECTS, type ProjectEntry } from '../data/portfolio';
import { away } from '../lib';
import type { Run } from '../run';
import { ArrowUpRight, GitHub } from './Icons';
import { Mark, Shard } from './Shard';
import { panelId, tabId, Tabs } from './Tabs';

const [cyber, boltLang, vocal] = PROJECTS;

/** The code, and how it was built. */
function Bench({ project, only }: { project: ProjectEntry; only?: string[] }) {
  const modes = only ? project.modes.filter((m) => only.includes(m.id)) : project.modes;
  const [active, setActive] = useState(modes[0].id);
  const base = `con-${project.id}`;
  return (
    <div className="bench">
      <Tabs id={base} label={`Inside ${project.title}`} className="switch" active={active} onSelect={setActive} items={modes.map((m) => ({ id: m.id, content: m.label }))} />
      {modes.map((m) => (
        <div key={m.id} role="tabpanel" id={panelId(base, m.id)} aria-labelledby={tabId(base, m.id)} hidden={m.id !== active}>
          <pre tabIndex={0}>
            <code>{m.code.join('\n')}</code>
          </pre>
          <p>{m.summary}</p>
        </div>
      ))}
      <details className="built">
        <summary>
          How it’s built <i aria-hidden="true" />
        </summary>
        <p>{project.architecture}</p>
      </details>
    </div>
  );
}
function Links({ project }: { project: ProjectEntry }) {
  return (
    <div className="actions">
      {project.liveUrl && (
        <a href={project.liveUrl} {...away} className="btn btn-solid">
          {project.liveLabel}
          <ArrowUpRight size={18} />
        </a>
      )}
      <a href={project.repoUrl} {...away} className={`btn ${project.liveUrl ? 'btn-line' : 'btn-solid'}`}>
        View source
        <GitHub size={18} />
      </a>
    </div>
  );
}

const DOES = [
  ['Caliper', 'measures', 'measure'],
  ['Crucible', 'fixes', 'fix'],
  ['Canopy', 'guards', 'guard'],
] as const;

/** You are the bot. Loose plates come off until Crucible has been; after that, nothing you throw gets in. */
function Carapace() {
  const [at, setAt] = useState(-1);
  const [holes, setHoles] = useState(0);
  const [bounces, setBounces] = useState(0);
  useEffect(
    () =>
      hear('holes', ({ out, bounced }) => {
        setHoles(out);
        if (bounced) setBounces((n) => n + 1);
      }),
    [],
  );
  const pick = (i: number) => {
    setAt(i);
    setBounces(0);
    if (i > 0) setHoles(0);
    send('shell', DOES[i][2]);
  };
  const [count, label] = at === 0 ? ['15', 'loose plates found'] : at > 0 ? [String(bounces), bounces === 1 ? 'attack turned away' : 'attacks turned away'] : [String(holes), holes === 1 ? 'way in' : 'ways in'];
  return (
    <section id="carapace" aria-labelledby="cara-title">
      <div className="gate gate-shell" data-gate="shell">
        <div className="gate-head wrap">
          <h2 id="cara-title" className="giant">
            Carapace
          </h2>
          <p>
            What I’m building: a shell for a business’s website, email and network.{' '}
            <span className="live">
              Right now <b>you’re the bot.</b> <b className="by-touch">Tap it to get in.</b>
              <b className="by-mouse">Click it to get in.</b>
            </span>
          </p>
        </div>
        <div className="panel" data-quiet="">
          <p className="panel-score" aria-live="polite">
            <b>{count}</b> {label}
          </p>
          <div className="switch" role="group" aria-label="What each engine does to the shell">
            {DOES.map(([name, verb], i) => (
              <button key={name} type="button" aria-pressed={i === at} onClick={() => pick(i)}>
                {name} <small>{verb}</small>
              </button>
            ))}
          </div>
          <p className="panel-text">
            {at < 0 ? 'Some of the plates are loose. Every one you find is a way in.' : ENGINES[at].short} {at >= 0 && <em>{ENGINES[at].status}.</em>}
          </p>
        </div>
      </div>
      <div className="stack wrap">
        <Shard seed={3} className="left">
          <p className="lead">{CARAPACE.lead}</p>
          <p>{CARAPACE.detail}</p>
          <div className="actions">
            <a href={CARAPACE.url} {...away} className="btn btn-solid">
              Visit {CARAPACE.host}
              <ArrowUpRight size={18} />
            </a>
            <a href={CARAPACE.caliperRepo} {...away} className="btn btn-line">
              Read Caliper’s source
              <GitHub size={18} />
            </a>
          </div>
        </Shard>
        <Shard seed={8} ground="night" className="right shot">
          <picture>
            <source media="(min-width: 700px)" srcSet="/img/caliper-desktop.webp" width={1440} height={777} />
            <img src="/img/caliper-desktop-sm.webp" width={800} height={692} loading="lazy" decoding="async" alt="Caliper Desktop listing 32 findings for a demo bakery website, sorted by CVSS score from critical 9.8 down." />
          </picture>
          <p className="fine">Caliper Desktop, run on a bakery site I made up and left full of holes.</p>
        </Shard>
      </div>
    </section>
  );
}

/** Whichever door the finger is on. */
function PortUnder() {
  const el = useRef<HTMLParagraphElement>(null);
  useEffect(
    () =>
      hear('port', (p) => {
        const e = el.current;
        if (!e) return;
        e.classList.toggle('is-on', !!p && !FINDINGS.some((f) => f.port === p.n));
        if (!p) return;
        e.firstElementChild!.textContent = String(p.n);
        const w = e.offsetWidth / 2 + 10;
        e.style.transform = `translate(${Math.max(w, Math.min(innerWidth - w, p.x)).toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
      }),
    [],
  );
  return (
    <p ref={el} className="chip chip-port">
      <b>0</b> <span>shut</span>
    </p>
  );
}
/** Labels that ride on the open doors. They sit above the page and never take a tap. */
export function Pins() {
  return (
    <div className="pins" aria-hidden="true">
      {FINDINGS.map((f) => (
        <p key={f.port} className="chip" data-pin={f.port}>
          <b>{f.port}</b> <span>{f.plain}</span>
        </p>
      ))}
      <PortUnder />
    </div>
  );
}
function Cyber() {
  return (
    <section id={cyber.id} aria-labelledby="cyber-title">
      <div className="gate gate-doors" data-gate="doors">
        <div className="gate-head wrap">
          <h2 id="cyber-title">
            65,535 doors. <em>Five gave it away.</em>
          </h2>
          <p>
            That is every port a computer has, one door each. I wrote my own scanner, then audited a lab network built to be broken.{' '}
            <span className="live">
              <b className="by-touch">Drag across them.</b>
              <b className="by-mouse">Move over them.</b>
            </span>
          </p>
        </div>
        <p className="gate-end wrap">
          <span>
            <b>Port 21.</b> A copy of vsftpd 2.3.4 went out with a backdoor in it. That’s the way through.
          </span>
        </p>
      </div>
      <div className="stack wrap">
        <Shard seed={14} className="right">
          <h3>{cyber.title}</h3>
          <p className="lead">I wrote my own recon and threat-detection tools, then audited a deliberately vulnerable lab end to end.</p>
          <ul className="log">
            {FINDINGS.map((f) => (
              <li key={f.name}>
                <b>{f.score}</b>
                <span>{f.name}</span>
                <code>port {f.port}</code>
              </li>
            ))}
          </ul>
          <Links project={cyber} />
        </Shard>
        <Shard seed={21} ground="night" className="left">
          <Bench project={cyber} only={['recon', 'ml']} />
        </Shard>
      </div>
    </section>
  );
}

/** Numbers in braces can be dragged. */
const PROGRAMS = [
  { id: 'storm', name: 'Storm', limit: 2000, code: 'def storm(n) {\n    for i in 0..n {\n        strike(i);\n        wait({110:20:400});\n    }\n}\nstorm({10:1:30});' },
  { id: 'fib', name: 'Fibonacci', limit: 40000, code: 'def fib(n) {\n    if n < 2 { give n; }\n    give fib(n - 1) + fib(n - 2);\n}\nfor i in 0..{9:2:14} {\n    strike(fib(i));\n    wait({220:40:600});\n}' },
  { id: 'loop', name: 'Break it', limit: 90, code: 'let n = 0;\nloop {\n    strike(n);\n    n += {3:1:9};\n    wait({70:20:300});\n}' },
];
type Piece = string | { value: number; min: number; max: number; key: number };
const parse = (code: string): Piece[] =>
  code.split(/(\{\d+:\d+:\d+\})/).map((p, key) => {
    const m = /^\{(\d+):(\d+):(\d+)\}$/.exec(p);
    return m ? { value: +m[1], min: +m[2], max: +m[3], key } : p;
  });
const WORDS = /(\b(?:def|let|for|in|if|give|loop|repeat)\b|\b(?:strike|wait)\b)/;

/** A number in the program. Drag it sideways, or use the arrow keys, and the program runs again. */
function Dial({ value, min, max, onChange, onDone }: { value: number; min: number; max: number; onChange(v: number): void; onDone(): void }) {
  const from = useRef<[number, number] | null>(null);
  const set = (v: number) => onChange(Math.max(min, Math.min(max, Math.round(v))));
  return (
    <span
      className="dial"
      role="slider"
      tabIndex={0}
      aria-label="A number in the program"
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={(e) => {
        from.current = [e.clientX, value];
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (from.current) set(from.current[1] + ((e.clientX - from.current[0]) * (max - min)) / 190);
      }}
      onPointerUp={() => {
        from.current = null;
        onDone();
      }}
      onPointerCancel={() => (from.current = null)}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        set(value + by * Math.max(1, Math.round((max - min) / 20)));
      }}
    >
      {value}
    </span>
  );
}
function Editor() {
  const [which, setWhich] = useState(0);
  const [pieces, setPieces] = useState(() => PROGRAMS.map((p) => parse(p.code)));
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const now = useRef<Run | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ which, pieces });
  live.current = { which, pieces };
  const go = async (i = live.current.which) => {
    now.current?.stop();
    const { run } = await import('../run');
    const source = live.current.pieces[i].map((p) => (typeof p === 'string' ? p : p.value)).join('');
    let hits = 0;
    setBusy(true);
    setSaid('Running');
    const r = run(source, { strike: (n) => { hits += 1; setSaid(`strike(${n})`); send('strike', { at: n }); }, emit: setSaid }, PROGRAMS[i].limit);
    now.current = r;
    const error = await r.done;
    if (now.current !== r) return;
    setBusy(false);
    setSaid(error ?? `Done. ${hits} ${hits === 1 ? 'strike' : 'strikes'}.`);
  };
  // it starts by itself the first time it is seen
  useEffect(() => {
    const el = box.current;
    if (!el || !document.documentElement.classList.contains('falls')) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return now.current?.stop();
      if (!now.current) void go();
    }, { threshold: 0.55 });
    io.observe(el);
    return () => {
      io.disconnect();
      now.current?.stop();
    };
  }, []);
  return (
    <div className="panel editor" ref={box} data-quiet="" data-ground-rod="">
      <Tabs
        id="run"
        label="Program"
        className="switch"
        active={PROGRAMS[which].id}
        onSelect={(id) => {
          const i = PROGRAMS.findIndex((p) => p.id === id);
          setWhich(i);
          void go(i);
        }}
        items={PROGRAMS.map((p) => ({ id: p.id, content: p.name }))}
      />
      {PROGRAMS.map((p, i) => (
        <div key={p.id} role="tabpanel" id={panelId('run', p.id)} aria-labelledby={tabId('run', p.id)} hidden={i !== which}>
          <pre>
            <code>
              {pieces[i].map((q, j) =>
                typeof q === 'string' ? (
                  q.split(WORDS).map((w, n) => (n % 2 ? <b key={`${j}-${n}`}>{w}</b> : w))
                ) : (
                  <Dial
                    key={j}
                    value={q.value}
                    min={q.min}
                    max={q.max}
                    onChange={(value) => setPieces((all) => all.map((a, n) => (n === i ? a.map((x) => (typeof x !== 'string' && x.key === q.key ? { ...x, value } : x)) : a)))}
                    onDone={() => void go()}
                  />
                ),
              )}
            </code>
          </pre>
        </div>
      ))}
      <div className="editor-foot">
        <p aria-live="polite">{said || 'Drag a number, then run it.'}</p>
        <button type="button" className="btn btn-mint" onClick={() => (busy ? now.current?.stop() : void go())}>
          {busy ? 'Stop' : 'Run'}
        </button>
      </div>
    </div>
  );
}
function Bolt() {
  return (
    <section id={boltLang.id} aria-labelledby="bolt-title">
      <div className="gate gate-storm" data-gate="storm">
        <div className="gate-head wrap">
          <h2 id="bolt-title" className="giant">
            bolt-lang
          </h2>
          <p>
            A programming language I wrote from scratch. <b className="live">It’s running this storm.</b> Drag a number and see.
          </p>
        </div>
        <Editor />
      </div>
      <div className="stack wrap">
        <Shard seed={27} className="left">
          <p className="lead">The lexer, parser and interpreter are all written by hand, in TypeScript, to understand how languages work.</p>
          <Links project={boltLang} />
        </Shard>
        <Shard seed={33} ground="night" className="right">
          <Bench project={boltLang} only={['pipeline', 'loops']} />
        </Shard>
      </div>
    </section>
  );
}

const PHRASE = [0, 1, 2, 3, 4, 5];
/** Each note of demo_autotune.m, and how many cents sharp it was sung. */
const OFF = [['C', 25], ['D', 30], ['E', 25], ['G', 35], ['E', 30], ['C', 25]] as const;
/** Six strings. Out of tune by exactly as much as the demo phrase was; one switch puts them right. */
function Vocal() {
  const [tuned, setTuned] = useState(false);
  const [playing, setPlaying] = useState(false);
  const is = useRef(false);
  is.current = tuned;
  useEffect(() => hear('plucked', ({ i, hard }) => void import('../sound').then((s) => s.pluck(i, is.current, hard))), []);
  const set = (to: boolean) => {
    setTuned(to);
    send('tune', to);
  };
  const play = async () => {
    setPlaying(true);
    try {
      const length = await (await import('../sound')).playDemo(tuned);
      PHRASE.forEach((i) => window.setTimeout(() => send('pluck', -1 - i), (length / 6) * i * 1000));
      window.setTimeout(() => setPlaying(false), length * 1000);
    } catch {
      setPlaying(false);
    }
  };
  return (
    <section id={vocal.id} aria-labelledby="vocal-title">
      <div className="gate gate-strings" data-gate="strings" data-tone="ink">
        <div className="gate-head wrap">
          <h2 id="vocal-title">
            Auto-tune, <Mark>from first principles.</Mark>
          </h2>
          <p>
            The six notes of my demo phrase, each exactly as far off as it was.{' '}
            <span className="live">
              <b>Strum them,</b> then put them right.
            </span>
          </p>
        </div>
        <ol className="notes" aria-hidden="true">
          {OFF.map(([name, cents], i) => (
            <li key={i} data-note="">
              <b>{name}</b> {tuned ? '0' : `+${cents}`}
            </li>
          ))}
        </ol>
        <div className="panel" data-quiet="">
          <p className="panel-score">
            <b>{tuned ? '2.50' : '29.23'}</b> cents off, on average
          </p>
          <div className="switch" role="group" aria-label="Pitch correction">
            <button type="button" aria-pressed={!tuned} onClick={() => set(false)}>
              As sung
            </button>
            <button type="button" aria-pressed={tuned} onClick={() => set(true)}>
              Retuned
            </button>
          </div>
          <button type="button" className="btn btn-dark" onClick={() => void play()} disabled={playing}>
            {playing ? 'Playing' : tuned ? 'Play what came out' : 'Play what went in'}
          </button>
        </div>
      </div>
      <div className="stack wrap">
        <Shard seed={41} ground="night" className="right">
          <h3>{vocal.title}</h3>
          <p className="lead">Every stage is written by hand in base MATLAB, with no toolboxes.</p>
          <Bench project={vocal} />
          <Links project={vocal} />
        </Shard>
      </div>
    </section>
  );
}

export function Work() {
  return (
    <>
      <Carapace />
      <Cyber />
      <Bolt />
      <Vocal />
    </>
  );
}
