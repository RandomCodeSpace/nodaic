import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { edgeBefore, leftward } from './file-name.tsx';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';

export interface CutTextProps extends Omit<NativeProps<'span'>, 'children'> {
  children: string;
  /** How many characters at the end always stay. */
  end?: number;
}

/**
 * One line that is cut in the middle if there is no room, for example the name of a branch: "feature/…-of-a-queue". The
 * browser cuts it, so it needs no script. A copy, a search in the page and a screen reader have the complete text.
 */
export const CutText = withRef(function CutText(
  { children: text, end = 11, className, ...rest }: CutTextProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const keep = Number.isFinite(end) ? Math.max(1, Math.round(end)) : 11;
  let cut = text.length - keep;
  // The two parts of a text from right to left would change their places, so it is cut at its end. So is a short one.
  if (cut < 6 || leftward.test(text)) cut = text.length;
  else if (/[^ -~]/.test(text)) cut = edgeBefore(text, cut);
  if (cut >= text.length || cut === 0)
    return (
      <span {...rest} ref={ref} className={cx('nd-cut-text', className)}>
        {text}
      </span>
    );
  return (
    <span {...rest} ref={ref} className={cx('nd-cut-text', className)} data-parts="">
      {/* Nobody sees it, but a search in the page and a selected text have their ground at its place. */}
      <span className="nd-cut-text-all nd">{text}</span>
      <span
        className="nd-cut-text-parts nd"
        aria-hidden="true"
        data-start={text.slice(0, cut)}
        data-end={text.slice(cut)}
      />
    </span>
  );
});
