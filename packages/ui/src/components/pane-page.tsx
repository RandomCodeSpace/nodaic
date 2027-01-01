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
import { focusIsNowhere, isShown, isUsable, openersOf, popupIsOpen } from './alone.ts';
import { IconButton } from './button.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { holdsText } from './holds-text.ts';
import { ArrowLeftIcon } from './icons.tsx';
import { InfoMark } from './info-tip.tsx';
import { useNativePopups } from './native-popup.ts';
import type { NativeProps } from './native-props.ts';
import { isOff } from './off.ts';
import { onPage, onPageAll } from './page-events.ts';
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
  /** What the title means, in the tip of a small "i" after it. */
  info?: ReactNode;
  /** One small line above the title, for example what the page belongs to when it fills the window of a phone. */
  above?: ReactNode;
  /** The person goes back, with the button or with Escape. Take the page away then. */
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
 * Escape goes back. The result is for a key in the page: after its content, and before the panel around it, which also closes
 * with Escape. A menu, a dialog or a field with a text has the key first.
 */
function useEscape(back: RefObject<HTMLElement | null>, onBack: () => void): (event: KeyboardEvent) => void {
  useNativePopups();
  const latest = useRef(onBack);
  useLayoutEffect(() => {
    latest.current = onBack;
  });
  /** Something else has the key. The key itself can end that, so only its start is the time to look. */
  const waits = useRef(false);
  const [run] = useState(() => (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || waits.current) return;
    event.preventDefault();
    latest.current();
  });
  useEffect(() => {
    const page = back.current?.closest<HTMLElement>('.nd-pane-page');
    if (!page) return undefined;
    /** The last focus or press was in the page. */
    let isHere = page.contains(document.activeElement);
    const ends = [
      onPageAll(
        ['focusin', 'pointerdown'],
        ({ target }) => {
          if (!(target instanceof Element)) return;
          isHere = page.contains(target) || (isHere && target.closest('[data-base-ui-portal]') !== null);
        },
        'first',
      ),
      onPage(
        'keydown',
        (event) => {
          if (event.key !== 'Escape') return;
          waits.current = holdsText(event.target) || !isShown(page) || isOff(page) || popupIsOpen(page);
          // Its control went away, or the press was on words. WebKit takes the focus away only some pictures later.
          if (isHere && (focusIsNowhere() || !isUsable(document.activeElement))) run(event);
        },
        'first',
      ),
    ];
    return () => {
      for (const end of ends) end();
    };
  }, [back, run]);
  return run;
}

/**
 * A page in a narrow column, for example in a `Pane` or in the panel of a `Workspace`: its head stays at the top, and its
 * content scrolls below it. A page in place of a window keeps what is beside the column in view.
 */
export const PanePage = withRef(function PanePage<Heading extends string>(
  {
    title,
    info,
    above,
    onBack,
    tools,
    opener,
    className,
    children,
    onKeyDown,
    ...rest
  }: PanePageProps<Heading>,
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

  const closes = useEscape(back, onBack);
  const isHigh = above !== undefined && above !== null && above !== false && above !== '';
  const name = (
    <h2 id={id} className="nd-pane-title nd">
      {title}
    </h2>
  );
  const heading = given(info) ? (
    <div className="nd-pane-name nd">
      {name}
      <InfoMark nameId={id}>{info}</InfoMark>
    </div>
  ) : (
    name
  );
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape does the same as the button "Back"
    <section
      {...rest}
      ref={ref}
      aria-labelledby={id}
      className={cx('nd-pane-page', className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        closes(event.nativeEvent);
      }}
    >
      <div ref={head} className="nd-edge nd-pane-head nd" data-high={isHigh ? '' : undefined}>
        <IconButton ref={back} label={words.back} size="small" tone="neutral" onClick={onBack}>
          <ArrowLeftIcon />
        </IconButton>
        {isHigh ? (
          <div className="nd-pane-words nd">
            <div className="nd-pane-above nd">{above}</div>
            {heading}
          </div>
        ) : (
          heading
        )}
        {tools}
      </div>
      <div ref={body} className="nd-pane-body nd">
        {children}
      </div>
    </section>
  );
});
