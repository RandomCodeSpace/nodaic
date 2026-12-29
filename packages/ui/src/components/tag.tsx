import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface TagProps extends NativeProps<'span'> {
  tone?: Tone;
}

/** A state in one or two words. */
export const Tag = withRef(function Tag(
  { tone = 'neutral', className, ...rest }: TagProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  return <span {...rest} ref={ref} className={cx('nd-tag', className)} data-tone={toneOf(tone, 'neutral')} />;
});
