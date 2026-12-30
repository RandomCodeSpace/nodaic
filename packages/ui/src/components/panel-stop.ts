import { useEffect, type RefObject } from 'react';
import { tabStops } from './tab-stops.ts';

const panels = new Set<RefObject<HTMLElement | null>>();

/**
 * A panel without a control is a stop of the Tab key, or nobody could read it with the keyboard. With a control in it, the
 * stop would be one press for nothing. The key asks before the browser moves the focus, so a page that changes costs nothing.
 */
function look(event: KeyboardEvent): void {
  if (event.key !== 'Tab') return;
  for (const { current: panel } of panels)
    if (panel && panel.getClientRects().length > 0)
      panel.tabIndex = tabStops(panel, () => true).length > 0 ? -1 : 0;
}

export function usePanelStop(panel: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (panels.size === 0) window.addEventListener('keydown', look, true);
    panels.add(panel);
    return () => {
      panels.delete(panel);
      if (panels.size === 0) window.removeEventListener('keydown', look, true);
    };
  }, [panel]);
}
