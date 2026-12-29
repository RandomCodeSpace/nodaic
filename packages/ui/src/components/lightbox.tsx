'use client';
import type { ForwardedRef, ReactElement } from 'react';
import type { LaunchProps } from './action-dialog.tsx';
import type { Name, Valued } from './closed-types.ts';
import { LightboxDialog } from './lightbox-dialog.tsx';
import { withRef } from './with-ref.ts';

interface LightboxImages<Alt extends string> {
  /** The pictures, each with a text for a screen reader. */
  images: readonly { src: string; alt: Name<Alt> }[];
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
