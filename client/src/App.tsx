import { Band } from './components/Band';
import { Carapace } from './components/Carapace';
import { Contact } from './components/Contact';
import { Dock } from './components/Dock';
import { Experience } from './components/Experience';
import { Field } from './components/Field';
import { Hero } from './components/Hero';
import { Me } from './components/Me';
import { Projects } from './components/Projects';
import { Skills } from './components/Skills';

export default function App() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Field />
      <Dock />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Me />
        <Carapace />
        <Projects />
        <Band />
        <Experience />
        <Skills />
      </main>
      <Contact />
    </>
  );
}
