'use client';

import { createContext, type RefObject } from 'react';

export interface OuterWorkspace {
  /** The element of the outermost `Workspace`. */
  root: RefObject<HTMLElement | null>;
  /** The room that the sidebars around the content take, in pixels. */
  taken: number;
  /**
   * Says that a panel in the content is open, until the end of what it returns. It is there only while a sidebar around the
   * content gives way to a panel.
   */
  join: ((inner: object) => () => void) | undefined;
}

/** The `Workspace` around this part of the page. */
export const WorkspaceContext = createContext<OuterWorkspace | null>(null);
