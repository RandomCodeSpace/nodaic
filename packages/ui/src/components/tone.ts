import { oneOf } from './one-of.ts';

/**
 * A meaning, not a color. Each look selects the color. `warning` says that something can go wrong, and `attention` says
 * that it waits for a person.
 */
export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'attention' | 'danger';

export const tones: readonly Tone[] = ['neutral', 'info', 'success', 'warning', 'attention', 'danger'];

export function toneOf(tone: Tone, normal: Tone): Tone {
  return oneOf(tone, tones, normal);
}
