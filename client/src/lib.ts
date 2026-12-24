import type { BreakDetail } from './gl/field';

export const BREAK = 'field:break';
export const SNAP = 'field:snap';

/** Throw the dots around a point. Does nothing when the field isn't running. */
export function breakAt(detail: BreakDetail) {
  navigator.vibrate?.(10);
  window.dispatchEvent(new CustomEvent(BREAK, { detail }));
}

/** 0 leaves the sung phrase as it was, 1 pulls it onto the notes. */
export function snapTo(value: number) {
  window.dispatchEvent(new CustomEvent(SNAP, { detail: value }));
}

export const away = { target: '_blank', rel: 'noopener noreferrer' } as const;
