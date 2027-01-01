'use client';
import type { ForwardedRef, ReactElement } from 'react';
import type { LaunchProps } from './action-dialog.tsx';
import type { Name, Valued } from './closed-types.ts';
import { LightboxDialog } from './lightbox-dialog.tsx';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';

/** What is known about a picture. The view in a `ViewerPlace` shows it in its head. */
export interface PictureFile {
  /** The name of the file, as the title of the view and of a download. Without it, the title is `alt`. */
  fileName?: string | undefined;
  /** More about it, for example "47 KB". The size in pixels stands before it. */
  facts?: string | undefined;
  /** The address of the complete picture, for "Open original". */
  original?: string | undefined;
  /** The address of the file that "Download" saves. A browser saves only a file of the same site. */
  download?: string | undefined;
}

/** One picture. `referrerPolicy`, `crossOrigin` and `srcSet` say how the browser gets it, for example from a foreign address. */
export interface LightboxImage<Alt extends string = string> extends PictureFile {
  src: string;
  /** What the picture shows. */
  alt: Name<Alt>;
  referrerPolicy?: NativeProps<'img'>['referrerPolicy'];
  crossOrigin?: NativeProps<'img'>['crossOrigin'];
  srcSet?: NativeProps<'img'>['srcSet'];
}

interface LightboxImages<Alt extends string> {
  /** The pictures, each with a text for a screen reader. */
  images: readonly LightboxImage<Alt>[];
  /** Image numbers start at zero. */
  value?: number;
}

export type LightboxProps<Label extends string = string, Alt extends string = string> = LaunchProps<Label> &
  LightboxImages<Alt> &
  Valued<number>;

export const Lightbox = withRef(function Lightbox<Label extends string, Alt extends string>(
  props: LightboxProps<Label, Alt>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  return <LightboxDialog {...props} ref={ref} />;
});
