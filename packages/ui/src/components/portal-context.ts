'use client';

import { createContext } from 'react';

/**
 * A nearer place for popups than the container of the `Theme`. A part in the top layer of the
 * browser needs one, or its popups open behind it.
 */
export const PortalContext = createContext<HTMLElement | null>(null);
