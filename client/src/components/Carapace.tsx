import { CARAPACE, ENGINES } from '../data/portfolio';
import { away } from '../lib';
import { Stage } from './Field';
import { ArrowUpRight, GitHub } from './Icons';

const DOES = { caliper: 'measures', crucible: 'fixes', canopy: 'guards' };

export function Carapace() {
  return (
    <section id="carapace" className="cara" data-ground="blue" aria-labelledby="cara-title">
      <h2 id="cara-title" className="giant cara-title under">
        Carapace
      </h2>
      <Stage scene="shell" className="cara-stage" />
      <div className="cara-lead solid">
        <p className="lead">{CARAPACE.lead}</p>
        <p>{CARAPACE.detail}</p>
      </div>
      <ol className="engines">
        {ENGINES.map((e) => (
          <li key={e.id}>
            <h3>
              {e.name} <span>{DOES[e.id]}</span>
            </h3>
            <p>{e.short}</p>
            <p className="engine-status">{e.status}</p>
          </li>
        ))}
      </ol>
      <figure className="cara-shot">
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
        <figcaption className="solid">Caliper Desktop, run on a bakery site I made up and left full of holes.</figcaption>
      </figure>
      <div className="bars">
        <a href={CARAPACE.url} {...away} className="bar bar-lit">
          <span>Visit {CARAPACE.host}</span>
          <ArrowUpRight size={20} />
        </a>
        <a href={CARAPACE.caliperRepo} {...away} className="bar">
          <span>Read Caliper’s source</span>
          <GitHub size={20} />
        </a>
      </div>
    </section>
  );
}
