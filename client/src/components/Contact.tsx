import { useState } from 'react';
import { send } from '../bus';
import { CARAPACE, IDENTITY, RESUME_URL } from '../data/portfolio';
import { away } from '../lib';
import { Check, Copy } from './Icons';
import { Mark, Shard } from './Shard';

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
    <footer id="contact" className="contact" data-gate="floor" aria-labelledby="contact-title">
      <div className="wrap">
        <Shard seed={120} className="wide">
          <h2 id="contact-title">
            Got something
            <br />
            <Mark>I should try to break?</Mark>
          </h2>
          <a className="mail" href={`mailto:${IDENTITY.email}`}>
            {IDENTITY.email}
          </a>
          <div className="actions">
            <button type="button" className="btn btn-solid" onClick={copy}>
              <span aria-live="polite">{copied ? 'Copied' : 'Copy email'}</span>
              {copied ? <Check size={18} /> : <Copy size={18} />}
            </button>
            <a href={RESUME_URL} {...away} className="btn btn-line">
              Résumé
            </a>
          </div>
          <ul className="links">
            <li>
              <a href={IDENTITY.linkedin} {...away}>
                LinkedIn
              </a>
            </li>
            <li>
              <a href={IDENTITY.github} {...away}>
                GitHub
              </a>
            </li>
            <li>
              <a href={CARAPACE.url} {...away}>
                Carapace
              </a>
            </li>
          </ul>
        </Shard>
        <div className="mend">
          <p>These are the pieces of the page you broke.</p>
          <button type="button" className="btn btn-mint" onClick={() => send('mend', undefined)}>
            Put it back together
          </button>
        </div>
        <p className="fine">
          {/* the prerendered year can be older than the visitor's */}
          <span suppressHydrationWarning>
            © {new Date().getFullYear()} {IDENTITY.name}
          </span>
          , {IDENTITY.location}
        </p>
      </div>
    </footer>
  );
}
