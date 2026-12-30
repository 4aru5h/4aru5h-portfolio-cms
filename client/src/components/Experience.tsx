import { EXPERIENCE } from '../data/portfolio';
import { Mark, Shard } from './Shard';

export function Experience() {
  return (
    <section id="experience" className="xp" data-tone="ink" aria-labelledby="xp-title">
      <div className="wrap head">
        <h2 id="xp-title">
          Where I’ve <Mark>worked.</Mark>
        </h2>
      </div>
      <ol className="stack wrap">
        {EXPERIENCE.map((e, i) => (
          <li key={e.id} className={i % 2 ? 'right' : 'left'}>
            <Shard seed={50 + i * 7} ground={e.current ? 'night' : 'bone'}>
              <p className="when">{e.period}</p>
              <h3>{e.org.replace(/^(Google Developer Group).*/, '$1')}</h3>
              <p className="lead">
                {e.role}. {e.summary}
              </p>
              {e.highlights.length > 0 && (
                <ul>
                  {e.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              )}
              <p className="fine">
                {e.org.startsWith('Google') && `${e.org}. `}
                {[e.kind, e.location].filter(Boolean).join(', ')}
              </p>
            </Shard>
          </li>
        ))}
      </ol>
    </section>
  );
}
