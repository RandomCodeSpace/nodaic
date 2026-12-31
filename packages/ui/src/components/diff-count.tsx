'use client';

import type { ForwardedRef, ReactElement } from 'react';
import { countText } from './count-text.ts';
import { cx } from './cx.ts';
import { useCodeFilesWords } from './code-files-words.ts';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';

export interface DiffCountProps extends Omit<NativeProps<'span'>, 'children'> {
  /** The number of added lines. At 0, this side does not show. */
  added: number;
  /** The number of removed lines. At 0, this side does not show. */
  removed: number;
}

/** How many lines a change added and removed, for example "+12 −3". */
export const DiffCount = withRef(function DiffCount(
  { added, removed, className, ...rest }: DiffCountProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const words = useCodeFilesWords();
  const [plus, minus] = [added > 0, removed > 0];
  return (
    <span {...rest} ref={ref} className={cx('nd-diff-count', className)}>
      {plus || minus ? (
        <span className="nd-hidden nd">
          {[plus && words.diffLinesAdded(added), minus && words.diffLinesRemoved(removed)]
            .filter(Boolean)
            .join(', ')}
        </span>
      ) : null}
      {plus ? (
        <span className="nd-diff-plus nd" dir="ltr" aria-hidden="true">
          +{countText(added, words.locale)}
        </span>
      ) : null}
      {minus ? (
        <span className="nd-diff-minus nd" dir="ltr" aria-hidden="true">
          −{countText(removed, words.locale)}
        </span>
      ) : null}
    </span>
  );
});
