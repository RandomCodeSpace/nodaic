import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface NoteProps extends Omit<NativeProps<'div'>, 'title'> {
  tone?: Tone;
  title?: string;
}

/** A message in the page. For news that a screen reader must say at once, add `role="alert"`. */
export const Note = withRef(function Note(
  { tone = 'info', title, className, children, ...rest }: NoteProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div {...rest} ref={ref} className={cx('nd-note nd-flow', className)} data-tone={toneOf(tone, 'info')}>
      {title ? <strong className="nd-note-title">{title}</strong> : null}
      {children}
    </div>
  );
});
