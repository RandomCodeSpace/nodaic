'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { ConversationContext, type ConversationValue } from './conversation-context.ts';
import { cx } from './cx.ts';
import { ArrowDownIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';

export interface ConversationProps extends ComponentProps<'div'> {
  /** The name of the list of messages. */
  label?: string;
  /** The name of the button that shows when the reader scrolled up. */
  jumpLabel?: string;
}

// The reader is at the end if less than this is below the window, in pixels.
const near = 32;

/**
 * The list of messages. It stays at the end while a text grows. If the reader scrolls up, it stays
 * there, and a button goes to the newest message.
 *
 * A message that is not in the window is not drawn, so a long list stays fast. Give each message a
 * component with `memo`, so that React also does no work for it.
 */
export const Conversation = withRef(function Conversation(
  {
    label = 'Conversation',
    jumpLabel = 'Go to the newest message',
    className,
    children,
    ...rest
  }: ConversationProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const view = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLOutputElement>(null);
  const following = useRef(true);
  const lastTop = useRef(0);
  const started = useRef(false);
  const [away, setAway] = useState(false);

  useEffect(() => {
    const scroller = view.current;
    const content = list.current;
    if (!scroller || !content) return undefined;
    const follow = (): void => {
      if (following.current) scroller.scrollTop = scroller.scrollHeight;
    };
    // The content grows with each word, and the window changes when the composer grows.
    const observer = new ResizeObserver(follow);
    observer.observe(content);
    observer.observe(scroller);
    follow();
    started.current = true;
    return () => {
      observer.disconnect();
    };
  }, []);

  const scroll = (): void => {
    const scroller = view.current;
    if (!scroller) return;
    const top = scroller.scrollTop;
    // Only a move up stops the following. New text below the window is not a move of the reader.
    if (scroller.scrollHeight - top - scroller.clientHeight < near) following.current = true;
    else if (top < lastTop.current) following.current = false;
    lastTop.current = top;
    setAway(!following.current);
  };

  const jump = (): void => {
    const scroller = view.current;
    if (!scroller) return;
    following.current = true;
    setAway(false);
    scroller.scrollTop = scroller.scrollHeight;
    // The button goes away, and the focus must not go to the start of the page.
    scroller.focus({ preventScroll: true });
  };

  const value = useMemo<ConversationValue>(
    () => ({
      announce: (text) => {
        if (status.current) status.current.textContent = text;
      },
      isNew: (element) => started.current && Boolean(list.current?.lastElementChild?.contains(element)),
    }),
    [],
  );

  return (
    <div {...rest} ref={ref} className={cx('nd-conversation', className)}>
      <section
        ref={view}
        className="nd-conversation-view"
        aria-label={label}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard must be able to scroll the list
        tabIndex={0}
        onScroll={scroll}
      >
        <div ref={list} className="nd-conversation-list">
          <ConversationContext.Provider value={value}>{children}</ConversationContext.Provider>
        </div>
      </section>
      {/* A message writes here when it is complete. Then a screen reader says it one time. */}
      <output ref={status} className="nd-hidden" />
      {away ? (
        <button
          type="button"
          className="nd-conversation-jump"
          aria-label={jumpLabel}
          title={jumpLabel}
          onClick={jump}
        >
          <ArrowDownIcon />
        </button>
      ) : null}
    </div>
  );
});
