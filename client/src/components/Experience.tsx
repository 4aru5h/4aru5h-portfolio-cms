import { EXPERIENCE, type ExperienceEntry } from '../data/portfolio';
import { ArrowUpRight } from './Icons';

function Heading({ entry }: { entry: ExperienceEntry }) {
  return (
    <>
      <span className="role-when">
        <span>{entry.period}</span>
        {entry.kind && <span>{entry.kind}</span>}
      </span>
      <h3 className="role-title">
        <strong>{entry.role}</strong>
        <span>{entry.org}</span>
      </h3>
    </>
  );
}

function Detail({ entry }: { entry: ExperienceEntry }) {
  return (
    <div className="role-detail fold">
      <p className="role-place">{entry.location}</p>
      <div className="role-copy">
        <p className="role-summary">{entry.summary}</p>
        {entry.highlights.length > 0 && (
          <ul className="points">
            {entry.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
        <p className="role-stack">{entry.stack.join(', ')}</p>
        {entry.url && (
          <a href={entry.url} target="_blank" rel="noopener noreferrer" className="btn btn-paper">
            <span>Visit Carapace</span>
            <ArrowUpRight size={18} />
          </a>
        )}
      </div>
    </div>
  );
}

export function Experience() {
  const [flagship, ...others] = EXPERIENCE;
  return (
    <section id="experience" className="experience" aria-labelledby="experience-title">
      <h2 id="experience-title">Experience</h2>
      <ol className="roles">
        <li className="role role-flagship">
          <div className="role-row">
            <Heading entry={flagship} />
          </div>
          <Detail entry={flagship} />
        </li>
        {others.map((e) => (
          <li key={e.id} className="role">
            <details>
              <summary className="role-row">
                <Heading entry={e} />
              </summary>
              <Detail entry={e} />
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
