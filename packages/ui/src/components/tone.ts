import { oneOf } from './one-of.ts';

/**
 * A meaning, not a color. Each look selects the color. `work` is only for what runs now, and nothing else has its color.
 * `warning` says that something can go wrong, and `attention` says that it waits for a person.
 */
export type Tone = 'neutral' | 'info' | 'work' | 'success' | 'warning' | 'attention' | 'danger';

export const tones: readonly Tone[] = [
  'neutral',
  'info',
  'work',
  'success',
  'warning',
  'attention',
  'danger',
];

export function toneOf(tone: Tone, normal: Tone): Tone {
  return oneOf(tone, tones, normal);
}

/** The tone, or nothing for a part that has none and for a tone that does not exist. */
export function toneOrNone(tone: Tone | undefined): Tone | undefined {
  return tones.find((one) => one === tone);
}
