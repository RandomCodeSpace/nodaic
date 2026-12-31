'use client';

import { createContext, type ComponentType, type RefObject } from 'react';
import type { Layer } from './menu-start.ts';

/** The list of the menu around an item. It is null outside of a menu. */
export const LayerContext = createContext<RefObject<Layer | null> | null>(null);

/** The buttons of a sheet and the place of a menu. The code that loads later cannot import them: `late-parts.test.ts`. */
export interface MenuHost {
  container: HTMLElement | undefined;
  Back: ComponentType<{ onClick: () => void }>;
  Close: ComponentType<{ onClick: () => void }>;
}

export const HostContext = createContext<MenuHost | null>(null);
