import { type ForwardedRef } from 'react';
import type { ReactElement } from 'react';
import { cx } from './cx.ts';
import { toneOrNone, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface SpinnerProps extends Omit<NativeProps<'span'>, 'children'> {
  /** What the user waits for. Leave it out only if a text beside the spinner says the same. */
  label?: string;
  /** The state that it shows, for example `info` for "it runs". Without it, it has the color of the text around it. */
  tone?: Tone;
  /** `dots` are three small points that light one after the other. They are quieter in a list or in a line of text. */
  kind?: 'ring' | 'dots';
  /** Shows after 0.3 seconds, so that a short wait shows nothing. It has its place and its label from the start. */
  late?: boolean;
}

/** A mark for a wait of an unknown length. If you know the length, use `Progress`. */
export const Spinner = withRef(function Spinner(
  { label, tone, kind = 'ring', late = false, className, ...rest }: SpinnerProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const name = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  const dots = kind === 'dots';
  return (
    <span
      {...name}
      {...rest}
      ref={ref}
      data-tone={toneOrNone(tone)}
      data-kind={dots ? 'dots' : undefined}
      data-late={late ? '' : undefined}
      className={cx('nd-spinner', className)}
    >
      {dots ? (
        <>
          <span className="nd-spinner-dot nd" />
          <span className="nd-spinner-dot nd" />
          <span className="nd-spinner-dot nd" />
        </>
      ) : null}
    </span>
  );
});
