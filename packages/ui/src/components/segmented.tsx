'use client';

import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Valued } from './closed-types.ts';
import { ChoiceGroup, type ChoiceGroupBase, type ChoiceOption } from './radio-group.tsx';
import { withRef } from './with-ref.ts';

export interface SegmentedOption<Value extends string = string> extends ChoiceOption<Value> {
  /**
   * For a choice that permits more, for example "Allow all". An arrow key goes to it but does not take it: Enter or Space does.
   * While it is chosen, its words have the color of `attention`.
   */
  tone?: 'attention' | undefined;
}

interface SegmentedBase<Value extends string> extends Omit<ChoiceGroupBase<Value>, 'options'> {
  options: readonly SegmentedOption<Value>[];
  /** Makes all parts equally wide and fills the line. */
  wide?: boolean;
}

export type SegmentedProps<Value extends string = string> = SegmentedBase<Value> & Valued<NoInfer<Value>>;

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
      optionClass="nd-segment nd"
      data-wide={wide || undefined}
    />
  );
});
