import { ACCESSORY_SKILLS, CORE_SKILLS } from '../data/portfolio';
import { Terminal } from './Terminal';

export function Skills() {
  return (
    <section id="skills" className="skills" data-ground="carbon" aria-labelledby="skills-title">
      <h2 id="skills-title" className="head">
        What I work with
      </h2>
      <ul className="bricks">
        {CORE_SKILLS.map((s) => (
          <li key={s.name}>
            <b>{s.name}</b>
            <span>{s.from}</span>
          </li>
        ))}
      </ul>
      <div className="stack">
        {ACCESSORY_SKILLS.map((g) => (
          <div key={g.id}>
            <h3>{g.title}</h3>
            <p>{g.items.join(', ')}</p>
          </div>
        ))}
      </div>
      <Terminal />
    </section>
  );
}
