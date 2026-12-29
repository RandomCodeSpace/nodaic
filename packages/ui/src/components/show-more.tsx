'use client';

import { useEffect, useId, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { Button } from './button.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';

export interface ShowMoreProps<Label extends string = string> extends NativeProps<'div'> {
  /** The button that shows all, for example "Show the whole message". */
  label: Name<Label>;
  /** The button that cuts the content again. Without it, the content stays open. */
  lessLabel?: string;
  /** The largest height in pixels before the content is cut. */
  height?: number;
}

/** Cuts long content with a fade, and a button shows the rest. Short content has no button. */
export const ShowMore = withRef(function ShowMore<Label extends string>(
  { label, lessLabel, height = 240, className, children, ...rest }: ShowMoreProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  // Null before the first measure. The browser does not measure content that it does not draw.
  const [long, setLong] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const cut = long === true && !open;
  useEffect(() => {
    const [outer, inner] = [box.current, content.current];
    if (!outer || !inner) return undefined;
    outer.style.setProperty('--nd-more', `${String(height)}px`);
    // A button for two lines more helps nobody.
    const observer = new ResizeObserver(() => setLong(inner.offsetHeight > height + 48));
    observer.observe(inner);
    return () => observer.disconnect();
  }, [height]);
  return (
    <div {...rest} ref={ref} className={cx('nd-more', className)}>
      <div
        ref={box}
        id={id}
        className="nd-more-box nd"
        data-cut={cut ? '' : undefined}
        data-new={long === null ? '' : undefined}
        // The Tab key can go to a link in the part that nobody sees.
        onFocus={(event) => {
          // The browser scrolls the box to show the element, so only its place in the content counts.
          const top = content.current?.getBoundingClientRect().top ?? 0;
          if (cut && event.target.getBoundingClientRect().bottom - top > height) setOpen(true);
        }}
      >
        <div ref={content} className="nd-part nd">
          {children}
        </div>
      </div>
      {cut || (long && lessLabel) ? (
        <Button
          variant="quiet"
          size="small"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {cut ? label : lessLabel}
        </Button>
      ) : null}
    </div>
  );
});
