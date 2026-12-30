import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';

const controls = 'a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]';

/**
 * The part of a window that scrolls. A fade at its edge shows that there is more. Without a control in it, it gets a
 * place in the order of the Tab key, so that the arrow keys scroll it.
 */
export function ScrollBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}): ReactElement {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const part = outer.current;
    const room = part?.parentElement;
    if (!part || !inner.current || !room) return undefined;
    const update = (): void => {
      const more = part.scrollHeight - part.clientHeight;
      // The area of a small button for a finger is larger than the button. At the end, it is not more content.
      room.toggleAttribute('data-above', part.scrollTop > 1);
      room.toggleAttribute('data-below', part.scrollTop < more - 12);
      if (more > 0 && !part.querySelector(controls)) part.tabIndex = 0;
      else part.removeAttribute('tabindex');
    };
    const observer = new ResizeObserver(update);
    observer.observe(part);
    observer.observe(inner.current);
    part.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      part.removeEventListener('scroll', update);
    };
  }, []);
  return (
    <div className={cx('nd-body-room', className)}>
      <div ref={outer} className="nd-body nd">
        <div ref={inner} className="nd-body-content nd">
          {children}
        </div>
      </div>
    </div>
  );
}
