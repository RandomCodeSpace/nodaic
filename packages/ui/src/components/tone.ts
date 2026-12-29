import { oneOf } from './one-of.ts';

/** A meaning, not a color. Each look selects the color. */
export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function toneOf(tone: Tone, normal: Tone): Tone {
  return oneOf(tone, ['neutral', 'info', 'success', 'warning', 'danger'], normal);
}
