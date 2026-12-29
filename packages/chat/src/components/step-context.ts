'use client';

import { createContext } from 'react';

/** In a `StepList`, a step is an entry of the list. */
export const StepContext = createContext<{ clocks: boolean } | null>(null);
