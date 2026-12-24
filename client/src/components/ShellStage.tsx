import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ShellHandle, ShellMode } from '../gl/shell';

interface Props {
  mode: ShellMode;
  open?: boolean;
  onTap?: () => void;
  /** Bump to run the current mode again from the start. */
  replay?: number;
  className: string;
  /** Must contain one `[data-well]`: the square the shell is drawn in, holding the flat mark as its fallback. */
  children: ReactNode;
}

/**
 * A box with the WebGL shell behind its content. The flat SVG mark in the well is what the server renders, and what
 * stays if WebGL2 is missing or lost. The renderer is a separate chunk, fetched when the stage is near the screen.
 */
export function ShellStage({ mode, open = false, onTap, replay = 0, className, children }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shell = useRef<ShellHandle | null>(null);
  const now = useRef({ mode, open, onTap });
  now.current = { mode, open, onTap };
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = host.current;
    const surface = canvas.current;
    const well = el?.querySelector<HTMLElement>('[data-well]');
    if (!el || !surface || !well) return;
    let gone = false;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        import('../gl/shell')
          .then(({ mountShell }) => {
            if (gone) return;
            shell.current = mountShell(surface, el, well, {
              mode: now.current.mode,
              onLive: setLive,
              onTap: () => now.current.onTap?.(),
            });
            shell.current?.setOpen(now.current.open);
          })
          .catch(() => setLive(false));
      },
      { rootMargin: '400px 0px' },
    );
    near.observe(el);
    return () => {
      gone = true;
      near.disconnect();
      shell.current?.destroy();
      shell.current = null;
    };
  }, []);

  useEffect(() => shell.current?.setMode(mode), [mode, replay]);
  useEffect(() => shell.current?.setOpen(open), [open]);

  return (
    <div ref={host} className={`stage ${className} ${live ? 'is-live' : ''}`}>
      <canvas ref={canvas} className="stage-canvas" aria-hidden="true" />
      {children}
    </div>
  );
}
