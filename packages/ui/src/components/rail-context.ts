'use client';

import { createContext } from 'react';

interface RailValue {
  id: string;
  /** Only a `Workspace` has these. Without them, the browser opens the rail as a popover. */
  open?: boolean;
  toggle?: () => void;
}

/** The part that a `RailButton` opens. It is null if there is nothing to open. */
export const RailContext = createContext<RailValue | null>(null);
