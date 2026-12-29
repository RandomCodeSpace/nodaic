'use client';

import { createContext, type RefObject } from 'react';
import type { Layer } from './menu-control.ts';

/** The list of the menu around an item. It is null outside of a menu. */
export const LayerContext = createContext<RefObject<Layer | null> | null>(null);
