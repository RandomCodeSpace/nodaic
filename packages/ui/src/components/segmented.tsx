'use client';

import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { ChoiceGroup, type ChoiceGroupProps } from './radio-group.tsx';
import { withRef } from './with-ref.ts';

export interface SegmentedProps<Value extends string = string> extends ChoiceGroupProps<Value> {
  /** Makes all parts equally wide and fills the line. */
  wide?: boolean;
}

/** One choice from two to five short words that are all visible. */
export const Segmented = withRef(function Segmented<Value extends string>(
  { wide = false, className, ...rest }: SegmentedProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <ChoiceGroup
      {...rest}
      ref={ref}
      className={cx('nd-segmented', className)}
      optionClass="nd-segment"
      data-wide={wide || undefined}
    />
  );
});
