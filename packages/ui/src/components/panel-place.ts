'use client';

import { createContext, useContext } from 'react';

/** Where the panel of a `Workspace` stands: beside the content, or as a sheet above the page. */
export type PanelStand = 'beside' | 'sheet';

export const PanelStandContext = createContext<PanelStand | null>(null);

/**
 * Says where the panel of the nearest `Workspace` with a `panel` stands in this window, also while it is closed. Use it for a button
 * that makes the panel wider, because a sheet has no other width.
 */
export function usePanelStand(): PanelStand {
  return useContext(PanelStandContext) ?? 'beside';
}
