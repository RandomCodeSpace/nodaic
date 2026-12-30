'use client';
import type { ForwardedRef, ReactElement } from 'react';
import type { LaunchProps } from './action-dialog.tsx';
import type { Name, Valued } from './closed-types.ts';
import { LightboxDialog } from './lightbox-dialog.tsx';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';

/** One picture. The last three say how the browser gets it, for example from a foreign address. */
export interface LightboxImage<Alt extends string = string> {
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
