import { useState } from 'react';
import { PROJECTS, type ProjectEntry } from '../data/portfolio';
import { ArrowUpRight, GitHub } from './Icons';
import { panelId, tabId, Tabs } from './Tabs';

function Inspector({ project }: { project: ProjectEntry }) {
  const [active, setActive] = useState(project.modes[0].id);
  const base = `inspect-${project.id}`;
  return (
    <div className="inspector">
      <Tabs
        id={base}
        label={`Inside ${project.title}`}
        className="inspector-tabs"
        active={active}
        onSelect={setActive}
        items={project.modes.map((m) => ({ id: m.id, content: m.label }))}
      />
      {project.modes.map((m) => (
        <div
          key={m.id}
          role="tabpanel"
          id={panelId(base, m.id)}
          aria-labelledby={tabId(base, m.id)}
          hidden={m.id !== active}
          className="inspector-panel"
        >
          <p>{m.summary}</p>
          <pre tabIndex={0} aria-label={`${project.title}: ${m.label}`}>
            <code>{m.code.join('\n')}</code>
          </pre>
        </div>
      ))}
    </div>
  );
}

export function Work() {
  return (
    <section id="work" className="work" aria-labelledby="work-title">
      <div className="work-head">
        <h2 id="work-title">Other work</h2>
        <p>Smaller things, built to understand how they work underneath.</p>
      </div>
      <div className="projects">
        {PROJECTS.map((p) => (
          <details key={p.id} id={p.id} className="project" name="project">
            <summary>
              <span className="project-title">{p.title}</span>
              <span className="project-short">{p.shortSummary}</span>
            </summary>
            <div className="project-body fold">
              <div className="project-copy">
                <p>{p.tagline}</p>
                <ul className="points">
                  {p.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <div className="project-links">
                  <a href={p.repoUrl} target="_blank" rel="noopener noreferrer" className="link">
                    <GitHub size={16} />
                    <span>Source</span>
                  </a>
                  {p.liveUrl && (
                    <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="link">
                      <span>{p.liveLabel ?? 'Open'}</span>
                      <ArrowUpRight size={16} />
                    </a>
                  )}
                </div>
              </div>
              <Inspector project={p} />
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
