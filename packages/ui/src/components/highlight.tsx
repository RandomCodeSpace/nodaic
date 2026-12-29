import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface HighlightProps extends Omit<NativeProps<'span'>, 'children'> {
  children: string;
  /** What the user searches for. Each word of it gets a mark. Upper and lower case are equal. */
  query: string;
}

export const Highlight = withRef(function Highlight(
  { query, className, children, ...rest }: HighlightProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const words = query
    .split(/\s+/)
    .filter(Boolean)
    // A long word goes first, so that a short one does not cut it.
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.replaceAll(/[$()*+.?[\\\]^{|}]/g, '\\$&'));
  // With one group in the expression, each second part is a match.
  const parts = words.length > 0 ? children.split(new RegExp(`(${words.join('|')})`, 'giu')) : [children];
  return (
    <span {...rest} ref={ref} className={cx('nd-highlight', className)}>
      {parts.map((part, index) =>
        index % 2 === 0 ? (
          part
        ) : (
          <mark className="nd-part nd" key={`${String(index)}-${part}`}>
            {part}
          </mark>
        ),
      )}
    </span>
  );
});
