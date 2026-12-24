import { useState } from 'react';
import { CALIPER_CHECKS, CARAPACE, ENGINES, type Engine } from '../data/portfolio';
import { ArrowUpRight, CarapaceMark, GitHub } from './Icons';
import { ShellStage } from './ShellStage';
import { panelId, tabId, Tabs } from './Tabs';

function EnginePanel({ engine, hidden }: { engine: Engine; hidden: boolean }) {
  return (
    <div
      role="tabpanel"
      id={panelId('engine', engine.id)}
      aria-labelledby={tabId('engine', engine.id)}
      className="engine"
      data-engine={engine.id}
      hidden={hidden}
    >
      <h4 className="engine-name">{engine.name}</h4>
      <p className="engine-status">{engine.status}</p>
      <p className="engine-body">{engine.body}</p>
      <dl className="facts">
        {engine.facts.map(([label, text]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <pre className="cmd" tabIndex={0} aria-label={`${engine.name} command`}>
        <code>{engine.command}</code>
      </pre>
    </div>
  );
}

function EngineExplorer() {
  const [active, setActive] = useState<Engine['id']>('caliper');
  const [replay, setReplay] = useState(0);
  const engine = ENGINES.find((e) => e.id === active) ?? ENGINES[0];

  return (
    <div className="engines" id="engines" data-active={active}>
      <h3 className="engines-title">Three engines. Measure, fix, guard.</h3>
      <Tabs<Engine['id']>
        id="engine"
        label="Carapace engines"
        className="engine-tabs"
        active={active}
        onSelect={setActive}
        items={ENGINES.map((e) => ({
          id: e.id,
          content: (
            <>
              <span className="engine-tab-name">{e.name}</span>
              <span className="engine-tab-verb">{e.verb}</span>
            </>
          ),
        }))}
      />
      <ShellStage mode={active} replay={replay} onTap={() => setReplay((n) => n + 1)} className="engine-stage">
        <div className="engine-well" data-well>
          <CarapaceMark />
        </div>
        <p className="engine-caption">{engine.caption}</p>
      </ShellStage>
      <div className="engine-panels">
        {ENGINES.map((e) => (
          <EnginePanel key={e.id} engine={e} hidden={e.id !== active} />
        ))}
      </div>
    </div>
  );
}

export function Carapace() {
  return (
    <section id="carapace" className="carapace" aria-labelledby="carapace-title">
      <div className="flag">
        <h2 className="flag-title" id="carapace-title">
          Carapace
        </h2>
        <div className="flag-copy">
          <p className="flag-lead">{CARAPACE.lead}</p>
          <p>{CARAPACE.detail}</p>
        </div>
        <div className="flag-links">
          <a href={CARAPACE.url} target="_blank" rel="noopener noreferrer">
            <span>Visit {CARAPACE.host}</span>
            <ArrowUpRight size={28} />
          </a>
          <a href={CARAPACE.caliperRepo} target="_blank" rel="noopener noreferrer">
            <span>Read Caliper’s source</span>
            <GitHub size={24} />
          </a>
        </div>
      </div>

      <EngineExplorer />

      <div className="caliper">
        <div className="caliper-head">
          <h3>What Caliper checks</h3>
          <p>Open any of these for the command that runs it.</p>
        </div>
        <figure className="caliper-shot">
          <picture>
            <source media="(min-width: 700px)" srcSet="/img/caliper-desktop.webp" width={1440} height={777} />
            <img
              src="/img/caliper-desktop-sm.webp"
              width={800}
              height={692}
              loading="lazy"
              decoding="async"
              alt="Caliper Desktop listing 32 findings for a demo bakery website, sorted by CVSS score from critical 9.8 down."
            />
          </picture>
          <figcaption>Caliper Desktop on Harbor Lane Bakery, its made-up and deliberately vulnerable demo site.</figcaption>
        </figure>
        <div className="checks">
          {CALIPER_CHECKS.map((c, i) => (
            <details key={c.id} name="caliper-check" open={i === 0}>
              <summary>{c.title}</summary>
              <div className="fold">
                <p>{c.text}</p>
                <pre className="cmd" tabIndex={0} aria-label={`Command for ${c.title}`}>
                  <code>$ {c.command}</code>
                </pre>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
