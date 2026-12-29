import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface ButtonGroupProps extends NativeProps<'div'> {
  /** The name of the group, for a screen reader. */
  label: string;
}

/** Buttons that belong together and touch. */
export const ButtonGroup = withRef(function ButtonGroup(
  { label, className, ...rest }: ButtonGroupProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
    <div role="group" aria-label={label} {...rest} ref={ref} className={cx('nd-button-group', className)} />
  );
});
