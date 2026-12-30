'use client';

import { useJoinedRef } from '@nodaic/ui/internal';
import type { NativeProps } from '@nodaic/ui';
import { useEffect, useMemo, useRef, type ForwardedRef, type ReactElement, type Ref } from 'react';
import type { RailValue } from './conversation-context.ts';
import { ConversationFrame, isThere, type ConversationLook } from './conversation-frame.tsx';

export interface OwnPlaceProps extends NativeProps<'section'>, ConversationLook {
  /**
   * The application controls the place of the reader: it scrolls, it follows the end, and it holds the text while messages
   * come in. The `Conversation` shows all parts, and it never scrolls. `className` is for the outer element, and all other
   * attributes are on the box that scrolls, for example `onScroll` or `onWheel`.
   */
  place: 'own';
  /** The reader is at the end of the newest message. */
  atEnd: boolean;
  /** A press on the button to the end. After it, the box has the focus. */
  onToEnd: () => void;
  /** The element with all messages. */
  listRef?: Ref<HTMLElement> | undefined;
}

/** The parts of a `Conversation` without a script for the scroll position. */
export function OwnPlace({
  place: _place,
  atEnd,
  onToEnd,
  scrollRef = null,
  listRef = null,
  className,
  outerRef,
  children,
  label,
  size,
  start,
  end,
  dock,
  rail,
  toEndButton,
  newMessages,
  ...box
}: OwnPlaceProps & { outerRef: ForwardedRef<HTMLDivElement> }): ReactElement {
  const view = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const joinedView = useJoinedRef(view, typeof scrollRef === 'string' ? null : scrollRef);
  const joinedList = useJoinedRef(list, typeof listRef === 'string' ? null : listRef);

  const docked = isThere(dock);
  useEffect(() => {
    const [scroller, below] = [view.current, bottom.current];
    if (!docked || !scroller || !below) return undefined;
    // The CSS keeps this room free.
    const observer = new ResizeObserver(() =>
      scroller.style.setProperty('--nd-conversation-dock', `${String(below.offsetHeight)}px`),
    );
    observer.observe(below);
    return () => {
      observer.disconnect();
      scroller.style.removeProperty('--nd-conversation-dock');
    };
  }, [docked]);

  const beside = useMemo<RailValue>(() => ({ view, list, atEnd, own: true }), [atEnd]);
  return (
    <ConversationFrame
      {...{ label, size, start, end, dock, rail, toEndButton, newMessages, view, bottom, beside, outerRef }}
      outer={{ className }}
      box={box}
      viewRef={joinedView}
      listRef={joinedList}
      toEnd={onToEnd}
      // Below the end, an older page can come in after the messages that are there.
      hasNews={() => atEnd}
    >
      {children}
    </ConversationFrame>
  );
}
