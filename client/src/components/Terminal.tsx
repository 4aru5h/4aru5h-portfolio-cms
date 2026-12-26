import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ACCESSORY_SKILLS, CALIPER_CHECKS, CARAPACE, CORE_SKILLS, ENGINES, EXPERIENCE, IDENTITY, PROJECTS, RESUME_URL,
} from '../data/portfolio';

type Tone = 'cmd' | 'out' | 'dim' | 'lit' | 'bad';
interface Line {
  tone: Tone;
  text: string;
  href?: string;
}

const PROMPT = '$';
const CHIPS = ['help', 'carapace', 'audit', 'experience', 'skills', 'projects'];
const MAX_LINES = 160;
const o = (text: string, tone: Tone = 'out', href?: string): Line => ({ tone, text, href });

const COMMANDS: Record<string, (args: string[]) => Line[]> = {
  help: () => [
    o('carapace     what I founded'),
    o('caliper      what the auditing engine covers'),
    o('audit        a sample audit, on a made-up shop'),
    o('experience   where I have worked'),
    o('projects     other work; open <1-3> to jump'),
    o('skills       what I work with'),
    o('contact      how to reach me'),
    o('resume       open the PDF'),
    o('clear        clear the screen'),
  ],
  whoami: () => [o(`${IDENTITY.name}, ${IDENTITY.role}`, 'lit'), o(IDENTITY.lead)],
  carapace: () => [
    ...ENGINES.map((e) => o(`${e.name.padEnd(10)}${e.verb.padEnd(9)}${e.status}`)),
    o(CARAPACE.host, 'lit', CARAPACE.url),
  ],
  caliper: () => [...CALIPER_CHECKS.map((c) => o(c.title)), o('github.com/4aru5h/caliper-lite', 'lit', CARAPACE.caliperRepo)],
  audit: () => [
    o('caliper audit harborlane.example', 'dim'),
    o('9.8  File Manager 6.8, exploited (CISA KEV)', 'bad'),
    o('9.1  /.env served as text', 'bad'),
    o('24 findings, 4 critical, 2 CISA KEV'),
    o('Posture score 33/100 (F)'),
    o('Harbor Lane is made up. This is Carapace’s published sample.', 'dim'),
  ],
  experience: () => EXPERIENCE.flatMap((e) => [o(e.period, 'dim'), o(`${e.role}, ${e.org}`)]),
  projects: () => PROJECTS.map((p, i) => o(`${i + 1}  ${p.title}`, 'out', `#${p.id}`)),
  open: ([n]) => {
    const project = PROJECTS[Number(n) - 1];
    if (!project) return [o('usage: open <1-3>', 'bad')];
    window.location.hash = project.id;
    return [o(`Opening ${project.title}`, 'lit')];
  },
  skills: () => [...CORE_SKILLS.map((s) => o(s.name)), ...ACCESSORY_SKILLS.map((g) => o(g.items.join(', '), 'dim'))],
  contact: () => [
    o(IDENTITY.email, 'lit', `mailto:${IDENTITY.email}`),
    o('linkedin.com/in/4aru5h', 'out', IDENTITY.linkedin),
    o('github.com/4aru5h', 'out', IDENTITY.github),
  ],
  resume: () => {
    window.open(RESUME_URL, '_blank', 'noopener,noreferrer');
    return [o('Aarush-Sharma-Resume.pdf', 'lit', RESUME_URL)];
  },
  crucible: () => [o(ENGINES[1].body)],
  canopy: () => [o('Canopy is v0.1, in testing and not for sale.')],
  sudo: () => [o('Permission denied. Get it in writing first.', 'bad')],
};
const NAMES = [...Object.keys(COMMANDS), 'clear'];

const FIRST: Line[] = [o('whoami', 'cmd'), ...COMMANDS.whoami([]), o('carapace', 'cmd'), ...COMMANDS.carapace([])];

export function Terminal() {
  const [lines, setLines] = useState(FIRST);
  const [input, setInput] = useState('');
  const past = useRef<string[]>([]);
  const at = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  const run = useCallback((raw: string) => {
    const text = raw.trim();
    if (!text) return;
    past.current.push(text);
    at.current = past.current.length;
    const [name, ...args] = text.split(/\s+/);
    const key = name.toLowerCase();
    if (key === 'clear') {
      setLines([]);
      return;
    }
    // hasOwn, so that a word like "constructor" is an unknown command and not a crash
    const result = Object.hasOwn(COMMANDS, key)
      ? COMMANDS[key](args)
      : [o(`${name}: not a command here. Try help.`, 'bad')];
    setLines((prev) => [...prev, o(text, 'cmd'), ...result].slice(-MAX_LINES));
  }, []);

  // Keep the newest line in view, inside the terminal only.
  useEffect(() => {
    if (past.current.length && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(input);
    setInput('');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!past.current.length) return;
      e.preventDefault();
      at.current = Math.min(past.current.length, Math.max(0, at.current + (e.key === 'ArrowUp' ? -1 : 1)));
      setInput(past.current[at.current] ?? '');
    } else if (e.key === 'Tab' && !e.shiftKey && input.trim()) {
      const hits = NAMES.filter((n) => n.startsWith(input.trim().toLowerCase()));
      if (hits.length === 1 && hits[0] !== input.trim()) {
        e.preventDefault();
        setInput(hits[0]);
      }
    }
  };
  const focusField = () => {
    if (window.getSelection()?.toString() || !window.matchMedia('(pointer: fine)').matches) return;
    field.current?.focus({ preventScroll: true });
  };

  return (
    <div className="term">
      <div className="term-log" ref={log} role="log" aria-label="Terminal output" tabIndex={0} onClick={focusField}>
        {lines.map((l, i) => (
          <div key={i} data-tone={l.tone}>
            {l.tone === 'cmd' && <span aria-hidden="true">{PROMPT} </span>}
            {l.href ? (
              <a href={l.href} {...(/^https|\.pdf$/.test(l.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                {l.text}
              </a>
            ) : (
              l.text
            )}
          </div>
        ))}
      </div>
      <form className="term-input" onSubmit={onSubmit}>
        <label htmlFor="term-input">
          <span aria-hidden="true">{PROMPT}</span>
          <span className="sr-only">Command</span>
        </label>
        <input
          id="term-input"
          ref={field}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Type help"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
      </form>
      <div className="term-chips" role="group" aria-label="Run a command">
        {CHIPS.map((c) => (
          <button key={c} type="button" onClick={() => run(c)}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
