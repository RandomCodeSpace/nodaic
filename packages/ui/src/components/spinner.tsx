'use client';

import { useEffect, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { moveSpinner } from './spinner-steps.ts';
import { toneOrNone, type Tone } from './tone.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export type SpinnerSize = 'small' | 'medium' | 'large';

const sizes: readonly SpinnerSize[] = ['small', 'medium', 'large'];

/** In milliseconds. `spinner.css` has the same number for a page without a script. */
const lateness = 300;

export interface SpinnerProps extends Omit<NativeProps<'span'>, 'children'> {
  /** What the user waits for. Leave it out only if a text beside the spinner says the same. */
  label?: string;
  /** The state that it shows, for example `info` for "it runs". Without it, it has the color of the text around it. */
  tone?: Tone;
  /** A box of 12, 16 or 24 pixels with the point in its middle. `small` stands beside a word. */
  size?: SpinnerSize;
  /** Shows after 0.3 seconds, so that a short wait shows nothing. It has its place and its label from the start. */
  late?: boolean;
}

/**
 * The one mark for work that runs: a point that blinks, with two changes each second. All of them in a page change together,
 * and only while a person can see them. If you know the length, use `Progress`.
 */
export const Spinner = withRef(function Spinner(
  { label, tone, size = 'small', late = false, className, ...rest }: SpinnerProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const own = useRef<HTMLSpanElement>(null);
  const joined = useJoinedRef(own, ref);
  useEffect(() => (own.current ? moveSpinner(own.current) : undefined), []);
  const [waits, setWaits] = useState(late);
  useEffect(() => {
    if (!waits) return undefined;
    const timer = setTimeout(() => setWaits(false), lateness);
    return () => clearTimeout(timer);
  }, [waits]);
  const name = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <span
      {...name}
      {...rest}
      ref={joined}
      data-tone={toneOrNone(tone)}
      data-size={oneOf(size, sizes, 'small')}
      data-late={waits ? '' : undefined}
      className={cx('nd-spinner', className)}
    />
  );
});
