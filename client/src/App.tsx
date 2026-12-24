import { useEffect } from 'react';
import { About } from './components/About';
import { Carapace } from './components/Carapace';
import { Contact } from './components/Contact';
import { Experience } from './components/Experience';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Skills } from './components/Skills';
import { Work } from './components/Work';

/** A link to a folded project opens it. */
function useOpenLinkedDetails() {
  useEffect(() => {
    const open = () => {
      const el = document.getElementById(window.location.hash.slice(1));
      if (!(el instanceof HTMLDetailsElement)) return;
      el.open = true;
      el.scrollIntoView();
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
}

export default function App() {
  useOpenLinkedDetails();
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Carapace />
        <Experience />
        <Skills />
        <Work />
        <About />
      </main>
      <Contact />
    </>
  );
}
