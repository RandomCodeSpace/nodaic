'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Button } from './button.tsx';
import type { Name, Openable } from './closed-types.ts';
import { cx } from './cx.ts';
import { isBelowLines, useLineCut } from './line-cut.ts';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';

interface ShowMoreBase<Label extends string = string> extends NativeProps<'div'> {
  /** The button that shows all, for example "Show the whole message". */
  label: Name<Label>;
  /** The button that cuts the content again. Without it, the content stays open. */
  lessLabel?: string;
  /**
   * A few words after the text, for example its time. They stand at the end of a single paragraph, and are no line of it. With a
   * button, they stand beside it.
   */
  end?: ReactNode;
  /** The content is only a start, for example because the rest loads when it opens. So there is a button also if it is short. */
  hasMore?: boolean;
}

type Limit =
  | {
      /** The largest height in pixels before the content is cut. */
      height?: number | undefined;
      lines?: never;
    }
  | {
      /** Shows exactly so many lines of a text, without a fade. All paragraphs and lists in it count as one text. */
      lines: number | undefined;
      height?: never;
    };

export type ShowMoreProps<Label extends string = string> = ShowMoreBase<Label> & Limit & Openable;

/** Cuts long content, and a button shows the rest. Short content has no button. */
export const ShowMore = withRef(function ShowMore<Label extends string>(
  {
    label,
    lessLabel,
    height = 240,
    lines: given,
    open: shown,
    defaultOpen = false,
    onOpenChange,
    end,
    hasMore = false,
    className,
    children,
    ...rest
  }: ShowMoreProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const lines = given === undefined ? undefined : Math.max(Math.floor(given) || 1, 1);
  const hasLines = lines !== undefined;
  // Undefined before the first measure. The browser does not measure content that it does not draw.
  const [isHigh, setHigh] = useState<boolean>();
  const isCutText = useLineCut(box, lines, children);
  const measured = hasLines ? isCutText : isHigh;
  const long = hasMore || measured === true;
  const [own, setOwn] = useState(defaultOpen);
  const open = shown ?? own;
  const setOpen = (next: boolean): void => {
    if (shown === undefined) setOwn(next);
    onOpenChange?.(next);
  };
  const cut = long && !open;
  useEffect(() => {
    const [outer, inner] = [box.current, content.current];
    if (!outer || !inner || hasLines) return undefined;
    outer.style.setProperty('--nd-more', `${String(height)}px`);
    // A button for two lines more helps nobody.
    const observer = new ResizeObserver(() => setHigh(inner.offsetHeight > height + 48));
    observer.observe(inner);
    return () => observer.disconnect();
  }, [height, hasLines]);
  const button =
    cut || (long && lessLabel) ? (
      <Button
        variant={hasLines ? 'link' : 'quiet'}
        size={hasLines ? 'medium' : 'small'}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {cut ? label : lessLabel}
      </Button>
    ) : null;
  const hasEnd = end !== undefined && end !== null && end !== false;
  return (
    <div {...rest} ref={ref} className={cx('nd-more', className)} data-cut={cut ? '' : undefined}>
      <div
        ref={box}
        id={id}
        className="nd-more-box nd"
        data-form={hasLines ? 'lines' : undefined}
        data-cut={cut ? '' : undefined}
        data-new={measured === undefined && !open ? '' : undefined}
        // The Tab key can go to a link in the part that nobody sees.
        onFocus={({ target, currentTarget }) => {
          if (!cut) return;
          // The browser scrolls a high box to show the element, so only its place in the content counts.
          const top = content.current?.getBoundingClientRect().top ?? 0;
          if (
            lines !== undefined
              ? isBelowLines(currentTarget, lines, target)
              : target.getBoundingClientRect().bottom - top > height
          )
            setOpen(true);
        }}
      >
        <div
          ref={content}
          className={hasLines ? 'nd-more-text nd-flow nd' : 'nd-more-text nd'}
          data-end={hasEnd && !button ? '' : undefined}
        >
          {children}
          {hasEnd && !button ? <span className="nd-more-end nd"> {end}</span> : null}
        </div>
      </div>
      {hasEnd && button ? (
        <div className="nd-more-foot nd">
          {button} <span className="nd-part nd">{end}</span>
        </div>
      ) : (
        button
      )}
    </div>
  );
});
