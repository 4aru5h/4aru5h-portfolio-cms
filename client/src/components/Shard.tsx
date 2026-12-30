import type { CSSProperties, ReactNode } from 'react';
import { shard } from '../lib';

/** A piece of the page that broke, with something written on it. */
export function Shard({ seed, ground = 'bone', className = '', children }: { seed: number; ground?: 'bone' | 'night' | 'mint'; className?: string; children: ReactNode }) {
  return (
    <div className={`shard ${className}`} data-ground={ground} style={{ '--cut': shard(seed), '--lean': `${((seed * 37) % 9) / 3 - 1.4}deg` } as CSSProperties}>
      <div className="shard-face">{children}</div>
    </div>
  );
}

/** The second voice in a headline: a block of colour behind each word, so that it can wrap. */
export function Mark({ children }: { children: string }) {
  return (
    <em>
      {children.split(' ').map((word, i, all) => (
        <span key={i}>{i < all.length - 1 ? `${word} ` : word}</span>
      ))}
    </em>
  );
}
