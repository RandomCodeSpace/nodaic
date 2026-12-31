import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import { toneOrNone, type Tone } from './tone.ts';
import type { NativeProps } from './native-props.ts';

export interface SeparatorProps extends NativeProps<'hr'> {
  /** `vertical` is for a row. */
  orientation?: 'horizontal' | 'vertical';
  /** A clear limit, for example above the foot of a list that scrolls. */
  strong?: boolean;
  /** The line and its text have a meaning, for example `danger` above a part that goes away. The text must say it too. */
  tone?: Tone | undefined;
  /** Where the text stands on the line. */
  align?: 'center' | 'start' | undefined;
}

/** A line between two parts. It can have a short text in the middle or at the start. */
export const Separator = withRef(function Separator(
  {
    orientation = 'horizontal',
    strong = false,
    tone,
    align = 'center',
    className,
    children,
    ...rest
  }: SeparatorProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const props = {
    ...rest,
    className: cx('nd-separator', className),
    'data-orientation': orientation,
    'data-strong': strong ? '' : undefined,
    'data-tone': toneOrNone(tone),
    'data-align': align === 'start' ? align : undefined,
  };
  // The content of a separator has no meaning for a screen reader, so a text needs a plain element.
  if (children) {
    return (
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the element of this branch is a `div`
      <div {...props} ref={ref as ForwardedRef<HTMLDivElement>}>
        <span className="nd-part nd">{children}</span>
      </div>
    );
  }
  return (
    <hr
      aria-orientation={orientation === 'vertical' ? orientation : undefined}
      {...props}
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the element of this branch is an `hr`
      ref={ref as ForwardedRef<HTMLHRElement>}
    />
  );
});
