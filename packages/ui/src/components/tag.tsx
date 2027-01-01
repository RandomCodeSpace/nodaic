import { Children, isValidElement, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface TagProps extends NativeProps<'span'> {
  tone?: Tone;
  /** `plain` has no fill, for a list with a state in each row. Put an icon before the word. */
  variant?: 'fill' | 'plain';
}

/** Such words always have room, so the browser needs no clip for them: a list can have a tag in each row. An icon is short. */
const isShort = (words: ReactNode): boolean =>
  Children.toArray(words).every((part) => {
    if (isValidElement<{ children?: ReactNode }>(part)) return isShort(part.props.children);
    return typeof part !== 'string' || part.split(/\s/).every((word) => word.length <= 10);
  });

/** A state in one or two words. */
export const Tag = withRef(function Tag(
  { tone = 'neutral', variant = 'fill', className, ...rest }: TagProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  return (
    <span
      {...rest}
      ref={ref}
      className={cx('nd-tag', className)}
      data-tone={toneOf(tone, 'neutral')}
      data-variant={variant === 'plain' ? 'plain' : undefined}
      data-short={isShort(rest.children) ? '' : undefined}
    />
  );
});
