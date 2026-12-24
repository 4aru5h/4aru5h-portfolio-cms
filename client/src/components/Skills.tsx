import { ACCESSORY_SKILLS, CORE_SKILLS } from '../data/portfolio';

export function Skills() {
  return (
    <section id="skills" className="skills" aria-labelledby="skills-title">
      <div className="skills-head">
        <h2 id="skills-title">Skills</h2>
        <p>Security engineering comes first. Each skill is listed with the work it comes from.</p>
      </div>
      <dl className="core">
        {CORE_SKILLS.map((s) => (
          <div key={s.name}>
            <dt>{s.name}</dt>
            <dd>{s.from}</dd>
          </div>
        ))}
      </dl>
      <div className="accessories">
        <h3>Supporting stack</h3>
        {ACCESSORY_SKILLS.map((g) => (
          <div key={g.id} className="accessory">
            <h4>{g.title}</h4>
            <p>{g.items.join(', ')}</p>
            <p className="accessory-from">{g.from}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
