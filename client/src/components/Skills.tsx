import { ACCESSORY_SKILLS, CORE_SKILLS } from '../data/portfolio';
import { Mark, Shard } from './Shard';
import { Terminal } from './Terminal';

export function Skills() {
  return (
    <section id="skills" className="skills" data-tone="ink" aria-labelledby="skills-title">
      <div className="wrap head">
        <h2 id="skills-title">
          What I <Mark>work with.</Mark>
        </h2>
      </div>
      <div className="stack wrap">
        <Shard seed={90} ground="night" className="wide">
          <ul className="core">
            {CORE_SKILLS.map((s) => (
              <li key={s.name}>
                <b>{s.name}</b>
                <span>{s.from}</span>
              </li>
            ))}
          </ul>
        </Shard>
        <Shard seed={97} className="left">
          <dl className="spec">
            {ACCESSORY_SKILLS.map((g) => (
              <div key={g.id}>
                <dt>{g.title}</dt>
                <dd>{g.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </Shard>
        <Shard seed={104} ground="night" className="right">
          <Terminal />
        </Shard>
      </div>
    </section>
  );
}
