'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { SparkIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface RecommendedProps extends NativeProps<'span'> {
  /** Other words than "Recommended". */
  children?: ReactNode;
}

/** The mark on the choice that is best for most people, for example in the `label` of a radio button. It chooses nothing. */
export const Recommended = withRef(function Recommended(
  { className, children, ...rest }: RecommendedProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const { recommended } = useWords();
  return (
    <span {...rest} ref={ref} className={cx('nd-recommended', className)}>
      <SparkIcon />
      <span className="nd-recommended-text nd">{given(children) ? children : recommended}</span>
    </span>
  );
});
