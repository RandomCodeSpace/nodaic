'use client';

import { createContext } from 'react';

/**
 * A nearer place for popups than the container of the `Theme`. A part in the top layer of the
 * browser needs one, or its popups open behind it. It is `false` while a window around the part has no element yet: a popup
 * that is open from the start then waits, so that it comes above the window.
 */
export const PortalContext = createContext<HTMLElement | null | false>(null);

/** An element at the end of the page with this attribute stays in use while a window is open. `Combobox` has it from Base UI. */
export const portalAttribute = 'data-base-ui-portal';
