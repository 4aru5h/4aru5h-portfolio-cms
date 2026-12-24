import { useEffect, useState } from 'react';
import { FINDINGS, PROJECTS, type ProjectEntry } from '../data/portfolio';
import { TREE } from '../gl/nodes';
import { away, snapTo } from '../lib';
import { Stage } from './Field';
import { ArrowUpRight, GitHub } from './Icons';
import { panelId, tabId, Tabs } from './Tabs';

const [cyber, bolt, vocal] = PROJECTS;

function Console({ project, only }: { project: ProjectEntry; only?: string[] }) {
  const modes = only ? project.modes.filter((m) => only.includes(m.id)) : project.modes;
  const [active, setActive] = useState(modes[0].id);
  const base = `con-${project.id}`;
  return (
    <div className="console">
      <Tabs
        id={base}
        label={`Inside ${project.title}`}
        className="console-tabs"
        active={active}
        onSelect={setActive}
        items={modes.map((m) => ({ id: m.id, content: m.label }))}
      />
      {modes.map((m) => (
        <div key={m.id} role="tabpanel" id={panelId(base, m.id)} aria-labelledby={tabId(base, m.id)} hidden={m.id !== active}>
          <pre tabIndex={0}>
            <code>{m.code.join('\n')}</code>
          </pre>
          <p>{m.summary}</p>
        </div>
      ))}
    </div>
  );
}

function Built({ project }: { project: ProjectEntry }) {
  return (
    <details className="built">
      <summary>How it’s built</summary>
      <p>{project.architecture}</p>
    </details>
  );
}

function Links({ project }: { project: ProjectEntry }) {
  return (
    <div className="bars">
      {project.liveUrl && (
        <a href={project.liveUrl} {...away} className="bar bar-lit">
          <span>{project.liveLabel}</span>
          <ArrowUpRight size={20} />
        </a>
      )}
      <a href={project.repoUrl} {...away} className="bar">
        <span>View source</span>
        <GitHub size={20} />
      </a>
    </div>
  );
}

function Cyber() {
  return (
    <section id={cyber.id} className="proj cyber" data-ground="carbon" data-ink="alarm" aria-labelledby="cyber-title">
      <Stage scene="traffic" className="proj-stage" />
      <div className="proj-head solid">
        <h2 id="cyber-title" className="proj-title">
          {cyber.title}
        </h2>
        <p className="lead">
          I wrote my own recon and threat-detection tools, then audited a deliberately vulnerable lab network end to end.
          This is what it was hiding.
        </p>
      </div>
      <ul className="finds">
        {FINDINGS.map((f) => (
          <li key={f.name} data-hot={Number(f.score) >= 9 || undefined}>
            <b>{f.score}</b>
            <span>{f.name}</span>
            <code>{f.id}</code>
          </li>
        ))}
      </ul>
      <Console project={cyber} only={['recon', 'ml']} />
      <Built project={cyber} />
      <Links project={cyber} />
    </section>
  );
}

function Bolt() {
  return (
    <section id={bolt.id} className="proj bolt" data-ground="mint" aria-labelledby="bolt-title">
      <h2 id="bolt-title" className="giant bolt-title under">
        bolt-lang
      </h2>
      <Stage scene="tree" className="proj-stage bolt-stage">
        {TREE.map((n) => (
          <span key={n.id} className="node" data-node={n.id}>
            {n.text}
          </span>
        ))}
      </Stage>
      <div className="proj-head solid">
        <p className="lead">
          A small programming language, built from scratch in TypeScript to see how languages work. That tree is one line of
          it: <code>give n * factorial(n - 1);</code>
        </p>
      </div>
      <Console project={bolt} />
      <Built project={bolt} />
      <Links project={bolt} />
    </section>
  );
}

function Vocal() {
  const [tuned, setTuned] = useState(false);
  useEffect(() => snapTo(tuned ? 1 : 0), [tuned]);
  return (
    <section id={vocal.id} className="proj vocal" data-ground="bone" aria-labelledby="vocal-title">
      <div className="proj-head solid">
        <h2 id="vocal-title" className="proj-title">
          {vocal.title}
        </h2>
        <p className="lead">
          Auto-tune with every stage written by hand in base MATLAB, no toolboxes. Switch it on and watch the phrase land.
        </p>
      </div>
      <Stage scene="pitch" className="proj-stage vocal-stage" />
      <div className="tune" role="group" aria-label="Pitch correction">
        <button type="button" aria-pressed={!tuned} onClick={() => setTuned(false)}>
          <span>As sung</span>
          <small>29.23 cents off</small>
        </button>
        <button type="button" aria-pressed={tuned} onClick={() => setTuned(true)}>
          <span>Retuned</span>
          <small>2.50 cents off</small>
        </button>
      </div>
      <Console project={vocal} />
      <Built project={vocal} />
      <Links project={vocal} />
    </section>
  );
}

export function Projects() {
  return (
    <>
      <Cyber />
      <Bolt />
      <Vocal />
    </>
  );
}
