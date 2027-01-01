import { createContext, type ComponentType, type ReactNode, type Ref, type RefObject } from 'react';
import type { LightboxProps } from './lightbox.tsx';
import type { FinalFocusTarget, OpenReason } from './popup.ts';
import type { WindowState } from './window.tsx';

/** What the person sees large. A picture says its own size, and a drawing needs one. */
export interface Viewed {
  title: string;
  /** What is known about it, after its size in pixels. */
  facts?: string | undefined;
  /** What a screen reader says for the drawing. */
  label: string;
  /** The size of a drawing. */
  size?: { width: number; height: number } | undefined;
  /** The drawing. */
  children?: ReactNode;
}

export interface OpeningProps extends Viewed {
  state: WindowState;
  /** The control that opened it. It says if the code did not load, and it gets the focus back. */
  opener: RefObject<HTMLElement | null>;
  finalFocus?: FinalFocusTarget | undefined;
  /** False while the drawing is not there yet. */
  ready?: boolean;
  /** The pictures, of which `index` is in view. */
  pictures?: LightboxProps['images'];
  index?: number;
  onMove?: (delta: number) => void;
}

/** A viewer that is open in the place. */
export interface OpenViewer {
  /** Gets the element for the viewer when it is in the page. */
  show: (host: HTMLElement | null) => void;
  leave: (reason: OpenReason) => boolean;
}

export interface ViewerHost {
  join: (viewer: OpenViewer) => () => void;
  /** Gives the focus to the content, if what opened a viewer is gone. */
  focus: () => void;
  /** These come with the place, so a page without one does not load them. */
  Opening: ComponentType<OpeningProps>;
  Lightbox: ComponentType<LightboxProps & { noButton?: boolean; ref?: Ref<HTMLButtonElement> }>;
}

/** The `ViewerPlace` around this part of the page. */
export const ViewerContext = createContext<ViewerHost | null>(null);
