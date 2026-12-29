'use client';

import { createContext } from 'react';

/** True inside the trigger of a `Tooltip`. A button that is off then stays reachable. */
export const TooltipTriggerContext = createContext(false);
