import { EXPERIENCE } from '../data/portfolio';

export function Experience() {
  return (
    <section id="experience" className="xp" data-ground="carbon" aria-labelledby="xp-title">
      <h2 id="xp-title" className="head">
        Where I’ve worked
      </h2>
      <div className="xp-list">
        {EXPERIENCE.map((e) => {
          const top = (
            <>
              <span className="xp-org">{e.org.replace(/^(Google Developer Group).*/, '$1')}</span>
              <span className="xp-role">{e.role}</span>
              <time className={e.current ? 'is-now' : undefined}>{e.period}</time>
            </>
          );
          return (
            <details key={e.id} name="xp">
              <summary>{top}</summary>
              <div className="xp-body">
                <p>{e.summary}</p>
                {e.highlights.length > 0 && (
                  <ul>
                    {e.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
                <p className="xp-where">
                  {e.org.startsWith('Google') && `${e.org}. `}
                  {[e.kind, e.location].filter(Boolean).join(', ')}
                </p>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
