import { createContext } from 'react';

/** A part of the page that the application can cover. */
export interface Cover {
  /** Runs `hide` each time when the part is covered. Returns how to stop. */
  add: (hide: () => void) => () => void;
}

export const CoverContext = createContext<Cover | null>(null);
