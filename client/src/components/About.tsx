import { Mark, Shard } from './Shard';

export function About() {
  return (
    <section id="about" className="about wrap" aria-labelledby="about-title">
      <Shard seed={5} className="right">
        <h2 id="about-title">
          I’d rather take a system apart <Mark>than take its word for it.</Mark>
        </h2>
        <p className="lead">
          A port scanner taught me more about TCP than any book. Writing a parser taught me why languages are shaped the way they are. In December 2026 I turned that habit into a company.
        </p>
      </Shard>
    </section>
  );
}
