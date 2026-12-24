import { useState } from 'react';
import { CARAPACE, IDENTITY, RESUME_URL } from '../data/portfolio';
import { away } from '../lib';
import { Stage } from './Field';
import { ArrowUpRight, Check, Copy, Download, GitHub, LinkedIn } from './Icons';

export function Contact() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(IDENTITY.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${IDENTITY.email}`;
    }
  };
  return (
    <footer id="contact" className="contact" data-ground="mint" aria-labelledby="contact-title">
      <h2 id="contact-title" className="contact-title">
        Got something I should try to break?
      </h2>
      <a className="contact-mail" href={`mailto:${IDENTITY.email}`}>
        {IDENTITY.email}
      </a>
      <div className="bars contact-bars">
        <button type="button" className="bar bar-dark" onClick={copy}>
          <span aria-live="polite">{copied ? 'Copied' : 'Copy email'}</span>
          {copied ? <Check size={20} /> : <Copy size={20} />}
        </button>
        <a href={RESUME_URL} {...away} className="bar">
          <span>Résumé</span>
          <Download size={20} />
        </a>
        <a href={IDENTITY.linkedin} {...away} className="bar">
          <span>LinkedIn</span>
          <LinkedIn size={20} />
        </a>
        <a href={IDENTITY.github} {...away} className="bar">
          <span>GitHub</span>
          <GitHub size={20} />
        </a>
        <a href={CARAPACE.url} {...away} className="bar">
          <span>Carapace</span>
          <ArrowUpRight size={20} />
        </a>
      </div>
      <Stage scene="word-end" className="contact-stage" />
      <p className="contact-note">
        {/* the prerendered year can be older than the visitor's */}
        <span suppressHydrationWarning>
          © {new Date().getFullYear()} {IDENTITY.name}
        </span>
        <span>{IDENTITY.location}</span>
      </p>
    </footer>
  );
}
