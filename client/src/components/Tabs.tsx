import { useRef, type KeyboardEvent, type ReactNode } from 'react';

interface Props<T extends string> {
  /** Prefix for the ids that tie each tab to its panel. */
  id: string;
  label: string;
  className: string;
  items: { id: T; content: ReactNode }[];
  active: T;
  onSelect(id: T): void;
}

export const tabId = (base: string, id: string) => `${base}-${id}-tab`;
export const panelId = (base: string, id: string) => `${base}-${id}-panel`;

/** A tab list with arrow-key movement. The panels are the caller's. */
export function Tabs<T extends string>({ id: base, label, className, items, active, onSelect }: Props<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent) => {
    const at = items.findIndex((i) => i.id === active);
    const targets: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: items.length - 1 };
    if (!(e.key in targets)) return;
    e.preventDefault();
    const next = (targets[e.key] + items.length) % items.length;
    onSelect(items[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={className} onKeyDown={onKeyDown}>
      {items.map((item, i) => (
        <button
          key={item.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={tabId(base, item.id)}
          aria-selected={item.id === active}
          aria-controls={panelId(base, item.id)}
          tabIndex={item.id === active ? 0 : -1}
          data-tab={item.id}
          onClick={() => onSelect(item.id)}
        >
          {item.content}
        </button>
      ))}
    </div>
  );
}
