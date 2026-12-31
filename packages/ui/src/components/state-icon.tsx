import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface StateIconProps extends Omit<NativeProps<'span'>, 'children'> {
  /** An icon or a small picture, from 14 to 24 px. */
  icon: ReactElement;
  /** The state. Its color is in a point at the lower corner of the icon. */
  tone?: Tone;
  /** The state in words. Leave it out only if a text beside the icon says the same. */
  label?: string;
}

/** Whose thing it is, and its state: an icon with a point at its corner. It always stands still, also for work that runs. */
export const StateIcon = withRef(function StateIcon(
  { icon, tone = 'neutral', label, className, ...rest }: StateIconProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const name = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <span
      {...name}
      {...rest}
      ref={ref}
      className={cx('nd-state-icon', className)}
      data-tone={toneOf(tone, 'neutral')}
    >
      {icon}
    </span>
  );
});
