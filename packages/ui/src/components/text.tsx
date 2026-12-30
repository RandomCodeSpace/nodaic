import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface TextBase extends NativeProps<'p'> {
  as?: 'p' | 'span' | 'div';
  /** Digits of one width, for numbers in a column or numbers that change. */
  numeric?: boolean;
  /** The most lines to show. The text that has no room ends with an ellipsis. */
  lines?: 1 | 2 | 3 | 4 | 5;
}

type TextForm =
  | {
      /** Without it, the size is the size of the text around it. */
      size?: 'xs' | 's' | 'm' | 'l';
      /** The meaning. `neutral` is the quiet text, for something that has no meaning as a state. */
      tone?: Tone;
      /** `medium` is one step below `strong`, for example for a name in a row. */
      strong?: boolean | 'medium';
      caption?: false;
    }
  | {
      /** The small name of something: of a part of a page, of a fact, or of the words after it. */
      caption: true;
      size?: never;
      tone?: Tone;
      strong?: never;
    };

export type TextProps = TextBase & TextForm;

export const Text = withRef(function Text(
  {
    as = 'p',
    size,
    tone,
    strong = false,
    caption = false,
    numeric = false,
    lines,
    className,
    ...rest
  }: TextProps,
  ref: ForwardedRef<HTMLParagraphElement>,
): ReactElement {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the three elements have the same attributes
  const Element = as as 'p';
  return (
    <Element
      {...rest}
      ref={ref}
      className={cx('nd-text', className)}
      data-size={size}
      data-tone={tone}
      data-strong={strong === 'medium' ? 'medium' : strong || undefined}
      data-numeric={numeric || undefined}
      data-lines={lines}
      data-caption={caption ? '' : undefined}
    />
  );
});
