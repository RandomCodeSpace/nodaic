'use client';

import { useJoinedRef, useLayoutEffect, withRef } from '@nodaic/ui/internal';
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type Ref,
} from 'react';
import { ConversationFrame, isThere, type ConversationLook } from './conversation-frame.tsx';
import { OwnPlace, type OwnPlaceProps } from './conversation-own.tsx';
import { goInto, type Going, type GoToOptions } from './go-to.ts';
import { readingPlace, type ReadingPlace } from './reading-place.ts';
import type { NativeProps } from '@nodaic/ui';

export type { GoToOptions } from './go-to.ts';

/** What an application can do with the list. */
export interface ConversationControl {
  /** Goes to the end and follows it again, for example after the user sent a message. */
  toEnd: () => void;
  /**
   * Goes to a message, or to a place in one, for example a heading or a found word, and lights it. With `null`, nothing
   * happens.
   */
  goTo: (target: Element | Range | null, options?: GoToOptions) => void;
}

interface FollowingProps extends NativeProps<'div'>, ConversationLook {
  place?: undefined;
  /** Gets `toEnd` and `goTo`. */
  control?: Ref<ConversationControl> | undefined;
  /** The reader came to the end of the list, or left it. */
  onAtEndChange?: ((atEnd: boolean) => void) | undefined;
}

export type ConversationProps = FollowingProps | OwnPlaceProps;

// The reader is at the end if less than this is below the window, in pixels.
const near = 32;

/**
 * The list of messages. It stays at the end while a text grows. If the reader scrolls up, it stays
 * there, and a button goes to the newest message.
 *
 * A message that is not in the window is not drawn, so a long list stays fast. Give each message a
 * component with `memo`, so that React also does no work for it. For the parts of a very high message, set
 * `data-nd-skip` on each part.
 */
export const Conversation = withRef(function Conversation(
  props: ConversationProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return props.place === 'own' ? (
    <OwnPlace {...props} outerRef={ref} />
  ) : (
    <Following {...props} outerRef={ref} />
  );
});

function Following({
  place: _place,
  label,
  size,
  scrollRef = null,
  control,
  onAtEndChange,
  start,
  end,
  dock,
  rail,
  toEndButton,
  newMessages,
  outerRef,
  children,
  ...outer
}: FollowingProps & { outerRef: ForwardedRef<HTMLDivElement> }): ReactElement {
  const view = useRef<HTMLElement>(null);
  const joinedView = useJoinedRef(view, typeof scrollRef === 'string' ? null : scrollRef);
  const list = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const lastTop = useRef(0);
  /** Where the script scrolled to. */
  const written = useRef(-1);
  const place = useRef<ReadingPlace>(undefined);
  /** The list goes to a target, or just came to it. */
  const going = useRef<Going | null>(null);
  const [away, setAway] = useState(false);

  const change = useRef(onAtEndChange);
  useEffect(() => {
    change.current = onAtEndChange;
  });
  const told = useRef(true);
  const setFollowing = (next: boolean): void => {
    following.current = next;
    setAway(!next);
    if (told.current === next) return;
    told.current = next;
    change.current?.(next);
  };

  const docked = isThere(dock);
  useEffect(() => {
    const [scroller, content, below] = [view.current, list.current, docked ? bottom.current : null];
    if (!scroller || !content) return undefined;
    const reading = readingPlace(scroller, content);
    place.current = reading;
    let height = 0;
    const follow = (): void => {
      const next = below?.offsetHeight ?? 0;
      if (next !== height) scroller.style.setProperty('--nd-conversation-dock', `${String(next)}px`);
      height = next;
      if (going.current) going.current.hold();
      else if (following.current) {
        reading.forget();
        scroller.scrollTop = scroller.scrollHeight;
        written.current = scroller.scrollTop;
      } else reading.hold();
    };
    // The content grows with each word, and the window changes when the composer grows.
    const observer = new ResizeObserver(follow);
    observer.observe(content);
    observer.observe(scroller);
    if (below) observer.observe(below);
    follow();
    return () => {
      observer.disconnect();
      going.current?.stop();
    };
  }, [docked]);

  // Older messages came in above, or a message has a new content.
  useLayoutEffect(() => {
    if (!following.current && !going.current) place.current?.changed();
  });

  const scroll = (): void => {
    const scroller = view.current;
    if (!scroller) return;
    const top = scroller.scrollTop;
    // A message can become higher between the scroll to the end and its event. That is no move of the reader.
    const up = top < lastTop.current && top !== written.current;
    lastTop.current = top;
    if (going.current) return;
    // Only a move up stops the following. New text below the window is not a move of the reader.
    if (isAtEnd(scroller)) setFollowing(true);
    else if (up) setFollowing(false);
    if (following.current) place.current?.forget();
    else place.current?.scrolled();
  };

  const toEnd = (): void => {
    const scroller = view.current;
    if (!scroller) return;
    going.current?.stop();
    setFollowing(true);
    scroller.scrollTop = scroller.scrollHeight;
  };

  const goTo = (target: Element | Range | null, options: GoToOptions = {}): void => {
    const scroller = view.current;
    const element = target instanceof Range ? parentOf(target) : target;
    if (!scroller || !target || !element || !list.current?.contains(element)) return;
    going.current?.stop();
    setFollowing(false);
    const now = goInto(scroller, target, {
      ...options,
      element,
      message: element.closest('.nd-conversation-list > *') ?? element,
      covered: () => bottom.current?.offsetHeight ?? 0,
      onStop: () => {
        if (going.current !== now) return;
        going.current = null;
        if (isAtEnd(scroller)) setFollowing(true);
        else place.current?.mark();
      },
    });
    going.current = now;
  };

  const latest = useRef({ toEnd, goTo });
  useEffect(() => {
    latest.current = { toEnd, goTo };
  });
  useImperativeHandle(
    control,
    () => ({
      toEnd: () => latest.current.toEnd(),
      goTo: (target, options) => latest.current.goTo(target, options),
    }),
    [],
  );

  const beside = useMemo(
    () => ({
      view,
      list,
      goTo: (...to: Parameters<ConversationControl['goTo']>) => latest.current.goTo(...to),
      atEnd: !away,
    }),
    [away],
  );

  /** Not each browser knows that something stands over the lower edge. */
  const show = (target: EventTarget): void => {
    requestAnimationFrame(() => {
      const [scroller, cover] = [view.current, bottom.current];
      if (!scroller || !cover || !(target instanceof Element) || cover.contains(target)) return;
      if (target === scroller || document.activeElement !== target) return;
      const box = target.getBoundingClientRect();
      const behind = box.bottom + 4 - cover.getBoundingClientRect().top;
      // The start of a high element is more important than its end.
      const free = box.top - scroller.getBoundingClientRect().top - 4;
      if (behind > 0 && free > 0) scroller.scrollTop += Math.min(behind, free);
    });
  };

  return (
    <ConversationFrame
      {...{ label, size, start, end, dock, rail, toEndButton, newMessages, view, bottom, beside, outerRef }}
      outer={outer}
      box={{ onScroll: scroll, onFocus: docked ? (event) => show(event.target) : undefined }}
      viewRef={joinedView}
      listRef={list}
      toEnd={toEnd}
      hasNews={() => true}
    >
      {children}
    </ConversationFrame>
  );
}

function isAtEnd(scroller: HTMLElement): boolean {
  return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < near;
}

function parentOf(range: Range): Element | null {
  const { startContainer: node } = range;
  return node instanceof Element ? node : node.parentElement;
}
