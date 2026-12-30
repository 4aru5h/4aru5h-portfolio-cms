import { About } from './components/About';
import { Contact } from './components/Contact';
import { Dock } from './components/Dock';
import { Experience } from './components/Experience';
import { Behind, Hero } from './components/Hero';
import { Skills } from './components/Skills';
import { Pins, Work } from './components/Work';

export default function App() {
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <Behind />
      <main id="main" tabIndex={-1}>
        <Hero />
        <About />
        <Work />
        <Experience />
        <Skills />
      </main>
      <Contact />
      <Pins />
      <Dock />
    </>
  );
}
