'use client';

import { createContext } from 'react';

export interface StepPlace {
  clocks: boolean;
  /** Each row has a lane for its bar. */
  scaled: boolean;
}

// The same objects each time, so that a new list draws no step again.
const places: readonly StepPlace[] = [false, true].flatMap((scaled) =>
  [false, true].map((clocks) => ({ clocks, scaled })),
);

export const placeOf = (clocks: boolean, scaled: boolean): StepPlace | null =>
  places[(scaled ? 2 : 0) + (clocks ? 1 : 0)] ?? null;

/** In a `StepList`, a step is an entry of the list. */
export const StepContext = createContext<StepPlace | null>(null);
