import { useEffect, useRef, type ReactNode } from 'react';
import type { Field as Handle, SceneId } from '../gl/field';
import { breakAt } from '../lib';

/** The canvas every scene is drawn on, and the opening. */
export function Field() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    let field: Handle | null = null;
    let gone = false;
    const done = () => {
      root.classList.remove('intro', 'intro-break');
      events.forEach((e) => window.removeEventListener(e, skip));
    };
    // Any sign of impatience ends the opening
    const skip = () => {
      field?.skipIntro();
      done();
    };
    const events = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;
    if (root.classList.contains('intro')) events.forEach((e) => window.addEventListener(e, skip, { passive: true }));

    import('../gl/field')
      .then(({ mountField }) => {
        if (gone || !canvas.current) return;
        field = mountField(canvas.current, {
          intro: root.classList.contains('intro'),
          onBeat: (beat) => {
            if (beat === 'break') root.classList.add('intro-break');
            if (beat === 'done') done();
          },
        });
        if (!field) throw new Error('no WebGL2');
      })
      .catch(() => {
        root.classList.add('no-gl');
        done();
      });
    return () => {
      gone = true;
      events.forEach((e) => window.removeEventListener(e, skip));
      field?.destroy();
    };
  }, []);
  return <canvas ref={canvas} className="field" aria-hidden="true" />;
}

/** An empty space for the dots to stand in. Tapping it breaks what is there. */
export function Stage({ scene, className = '', children }: { scene: SceneId; className?: string; children?: ReactNode }) {
  return (
    <div className={`stage ${className}`} data-scene={scene} aria-hidden="true" onClick={(e) => breakAt({ x: e.clientX, y: e.clientY })}>
      {children}
    </div>
  );
}
