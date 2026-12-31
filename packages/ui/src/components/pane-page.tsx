'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { focusIsNowhere, isUsable, openersOf } from './alone.ts';
import { IconButton } from './button.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { ArrowLeftIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { useEdge } from './use-edge.ts';
import { useFirst } from './use-first.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface PanePageProps<Heading extends string = string> extends Omit<
  NativeProps<'section'>,
  'title' | 'aria-label' | 'aria-labelledby'
> {
  /** What the page is, for example "Agents". */
  title: Name<Heading>;
  /** The person goes back. Take the page away then. */
  onBack: () => void;
  /** Buttons at the end of the head, for example an `IconButton` for a search. */
  tools?: ReactNode;
  /**
   * The control that opens the page. It gets the focus back. You need it only if the page takes the place of this control,
   * because then the control comes back as a new element.
   */
  opener?: RefObject<HTMLElement | null> | undefined;
}

/**
 * A page in a narrow column, for example in a `Pane` or in the panel of a `Workspace`: its head stays at the top, and its
 * content scrolls below it. A page in place of a window keeps what is beside the column in view.
 */
export const PanePage = withRef(function PanePage<Heading extends string>(
  { title, onBack, tools, opener, className, children, ...rest }: PanePageProps<Heading>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  useScrollMark();
  const words = useWords();
  const id = useId();
  const head = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  useEdge(head, { side: 'top', of: body });

  // The control can go away with the same change that brings the page.
  const [openers] = useState(() =>
    typeof document === 'undefined' ? [] : openersOf(document.activeElement),
  );
  const isFirst = useFirst();
  const last = useRef(opener);
  useLayoutEffect(() => {
    last.current = opener;
  });
  useLayoutEffect(() => {
    const button = back.current;
    // The page that an application starts with takes no focus.
    if (isFirst() && navigator.userActivation.hasBeenActive) button?.focus({ preventScroll: true });
    const page = button?.closest('.nd-pane-page');
    return () => {
      if (!focusIsNowhere() && !page?.contains(document.activeElement)) return;
      // Now the page is still there, and what comes in its place is not.
      queueMicrotask(() => {
        if (button?.isConnected || !focusIsNowhere()) return;
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- the control of now, and not the one of the start
        [...openers, last.current?.current].find(isUsable)?.focus({ preventScroll: true });
      });
    };
  }, [openers, isFirst]);

  // The arrow keys scroll a text without a control only if it is a stop of the Tab key.
  useEffect(() => {
    const box = body.current;
    if (!box) return undefined;
    const sizes = new ResizeObserver(() => {
      if (box.scrollHeight > box.clientHeight) box.tabIndex = 0;
      else box.removeAttribute('tabindex');
    });
    for (const part of [box, ...box.children]) sizes.observe(part);
    return () => sizes.disconnect();
  }, [children]);

  return (
    <section {...rest} ref={ref} aria-labelledby={id} className={cx('nd-pane-page', className)}>
      <div ref={head} className="nd-edge nd-pane-head nd">
        <IconButton ref={back} label={words.back} size="small" tone="neutral" onClick={onBack}>
          <ArrowLeftIcon />
        </IconButton>
        <h2 id={id} className="nd-pane-title nd">
          {title}
        </h2>
        {tools}
      </div>
      <div ref={body} className="nd-pane-body nd">
        {children}
      </div>
    </section>
  );
});
