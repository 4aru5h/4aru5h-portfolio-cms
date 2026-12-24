import { Stage } from './Field';

export function Me() {
  return (
    <section id="about" className="me" data-ground="bone" aria-labelledby="me-title">
      <h2 id="me-title" className="me-title">
        I’m Aarush. I’d rather take a system apart than take its word for it.
      </h2>
      <Stage scene="network" className="me-stage" />
      <p className="me-more solid">
        A port scanner taught me more about TCP than any book. Writing a parser taught me why languages are shaped the way
        they are. In December 2026 I turned that habit into a company.
      </p>
    </section>
  );
}
