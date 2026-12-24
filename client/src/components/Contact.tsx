import { useState } from 'react';
import { CARAPACE, IDENTITY, RESUME_URL } from '../data/portfolio';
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
    <footer id="contact" className="contact" aria-labelledby="contact-title">
      <h2 id="contact-title">Get in touch</h2>
      <div className="contact-mail">
        <a href={`mailto:${IDENTITY.email}`}>{IDENTITY.email}</a>
        <button type="button" className="btn btn-line" onClick={copy}>
          <span aria-live="polite">{copied ? 'Copied' : 'Copy email'}</span>
          {copied ? <Check size={18} /> : <Copy size={18} />}
        </button>
      </div>
      <ul className="contact-links">
        <li>
          <a href={CARAPACE.url} target="_blank" rel="noopener noreferrer">
            <span>Get a business checked by Carapace</span>
            <ArrowUpRight size={20} />
          </a>
        </li>
        <li>
          <a href={IDENTITY.linkedin} target="_blank" rel="noopener noreferrer">
            <span>LinkedIn</span>
            <LinkedIn size={20} />
          </a>
        </li>
        <li>
          <a href={IDENTITY.github} target="_blank" rel="noopener noreferrer">
            <span>GitHub</span>
            <GitHub size={20} />
          </a>
        </li>
        <li>
          <a href={RESUME_URL} target="_blank" rel="noopener noreferrer">
            <span>Résumé (PDF)</span>
            <Download size={20} />
          </a>
        </li>
      </ul>
      <p className="contact-word" aria-hidden="true">
        {IDENTITY.handle}
      </p>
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
