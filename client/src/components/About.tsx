import { EDUCATION, IDENTITY } from '../data/portfolio';
import { Terminal } from './Terminal';

export function About() {
  return (
    <section id="about" className="about" aria-labelledby="about-title">
      <div className="about-copy">
        <h2 id="about-title">About</h2>
        {IDENTITY.about.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p className="about-school">
          <strong>{EDUCATION.degree}</strong>
          <span>
            {EDUCATION.school}, {EDUCATION.period}
          </span>
        </p>
      </div>
      <Terminal />
    </section>
  );
}
