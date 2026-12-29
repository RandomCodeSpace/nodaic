'use client';

import { createContext, useContext } from 'react';

/** Where the panel of a `Workspace` stands: beside the content, or as a sheet above the page. */
export type PanelStand = 'beside' | 'sheet';

interface PanelState {
  stand: PanelStand;
  /** `wide` makes the panel wider in this window. */
  room: boolean;
}

export const PanelContext = createContext<PanelState | null>(null);

/**
 * Says where the panel of the nearest `Workspace` with a `panel` stands in this window, also while it is closed. For a
 * button that makes the panel wider, use `usePanelRoom`.
 */
export function usePanelStand(): PanelStand {
  return useContext(PanelContext)?.stand ?? 'beside';
}

/**
 * True if `wide` makes the panel of the nearest `Workspace` with a `panel` wider. It is false for a sheet, and if the panel
 * already has its largest width. Hide the button for `wide` then.
 */
export function usePanelRoom(): boolean {
  return useContext(PanelContext)?.room ?? false;
}
