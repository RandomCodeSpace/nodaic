import { useEffect, useRef, type ReactElement, type ReactNode, type Ref } from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { ScrollMore, type MoreBelow } from './scroll-more.tsx';
import { useJoinedRef } from './use-joined-ref.ts';

const controls = 'a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]';

/** The attributes and the handlers of a box that scrolls. */
export interface BoxProps extends Omit<NativeProps<'div'>, 'children' | 'ref'> {
  ref?: Ref<HTMLDivElement>;
}

/**
 * The part of a window that scrolls. A fade at its edge shows that there is more. Without a control in it, it gets a
 * place in the order of the Tab key, so that the arrow keys scroll it.
 */
export function ScrollBody({
  className,
  box,
  more = false,
  children,
}: {
  className?: string;
  /** Words at the lower edge while there is more. */
  more?: MoreBelow | undefined;
  /** For the element that scrolls. */
  box?: BoxProps | undefined;
  children: ReactNode;
}): ReactElement {
  useScrollMark();
  const outer = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(outer, box?.ref ?? null);
  // The application gives it a place in the order of the Tab key.
  const placed = box?.tabIndex !== undefined;
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const part = outer.current;
    const room = part?.parentElement;
    if (!part || !inner.current || !room) return undefined;
    const update = (): void => {
      const rest = part.scrollHeight - part.clientHeight;
      // The area of a small button for a finger is larger than the button. At the end, it is not more content.
      room.toggleAttribute('data-above', part.scrollTop > 1);
      room.toggleAttribute('data-below', part.scrollTop < rest - 12);
      if (placed) return;
      if (rest > 0 && !inner.current?.querySelector(controls)) part.tabIndex = 0;
      // It can have the focus.
      else if (part.tabIndex === 0) part.tabIndex = -1;
    };
    const observer = new ResizeObserver(update);
    observer.observe(part);
    observer.observe(inner.current);
    part.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      part.removeEventListener('scroll', update);
    };
  }, [placed]);
  return (
    <div className={cx('nd-body-room', className)}>
      <div {...box} ref={joined} className={cx('nd-body', box?.className)}>
        <div ref={inner} className="nd-body-content nd">
          {children}
        </div>
        {more ? <ScrollMore text={more} /> : null}
      </div>
    </div>
  );
}
