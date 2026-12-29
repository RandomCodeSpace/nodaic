'use client';

import { createContext, type RefObject } from 'react';

interface OuterWorkspace {
  /** The element of the outermost `Workspace`. */
  root: RefObject<HTMLElement | null>;
  /** The room that the sidebars around the content take, in pixels. */
  taken: number;
}

/** The `Workspace` around this part of the page. */
export const WorkspaceContext = createContext<OuterWorkspace | null>(null);
