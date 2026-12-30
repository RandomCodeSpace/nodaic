'use client';

import { useJoinedRef, useLayoutEffect, withRef } from '@nodaic/ui/internal';
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type Ref,
  type WheelEvent,
} from 'react';
import { ConversationFrame, type ConversationLook } from './conversation-frame.tsx';
import { OwnPlace, type OwnPlaceProps } from './conversation-own.tsx';
import { exact, followsAfter, goesUp, near, pause, toGo } from './follow-end.ts';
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
  width,
  scrollRef = null,
  control,
  onAtEndChange,
  start,
  end,
  dock,
  over,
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
  const following = useRef(true);
  const lastTop = useRef(0);
  /** Where the script scrolled to. */
  const written = useRef(-1);
  /** The height of the box when the list last followed. */
  const height = useRef(0);
  /** The last moment of a wheel, a finger, a key or a press in the list. */
  const input = useRef(-Infinity);
  /** The reader wants to go up, and the list waits for the first complete step. */
  const rising = useRef<ReturnType<typeof setTimeout>>(undefined);
  const place = useRef<ReadingPlace>(undefined);
  /** The list goes to a target, or just came to it. */
  const going = useRef<Going | null>(null);
  const [away, setAway] = useState(false);

  const change = useRef(onAtEndChange);
  useEffect(() => {
    change.current = onAtEndChange;
  });
  const told = useRef(true);
  /** Following ends with the first pixels of a scroll up. The button and the application hear it a little later. */
  const tell = (atEnd: boolean): void => {
    setAway(!atEnd);
    if (told.current === atEnd) return;
    told.current = atEnd;
    change.current?.(atEnd);
  };
  const setFollowing = (next: boolean, atEnd = next): void => {
    following.current = next;
    tell(atEnd);
  };
  const toBottom = (scroller: HTMLElement): void => {
    scroller.scrollTop = scroller.scrollHeight;
    written.current = scroller.scrollTop;
    // A scroll of the reader can come before the event of this one.
    lastTop.current = written.current;
  };
  const still = (): void => {
    clearTimeout(rising.current);
    rising.current = undefined;
  };
  /** Is this the first complete step of a reader who wants to go up? The browser can make it before its event. */
  const rose = (scroller: HTMLElement): boolean => {
    if (rising.current === undefined || scroller.scrollTop >= lastTop.current || toGo(scroller) < exact)
      return false;
    still();
    return true;
  };
  const own = useRef({ tell, toBottom, rose });
  useEffect(() => {
    own.current = { tell, toBottom, rose };
  });

  useEffect(() => {
    const [scroller, content] = [view.current, list.current];
    if (!scroller || !content) return undefined;
    const reading = readingPlace(scroller, content);
    place.current = reading;
    const follow = (): void => {
      height.current = scroller.clientHeight;
      own.current.rose(scroller);
      if (going.current) going.current.hold();
      else if (following.current) {
        reading.forget();
        own.current.toBottom(scroller);
      } else if (rising.current !== undefined) {
        reading.hold();
        lastTop.current = scroller.scrollTop;
      } else {
        reading.hold();
        // An answer grows below the reader, and nothing scrolls.
        own.current.tell(toGo(scroller) < near);
      }
    };
    // The content grows with each word, and the box changes when the composer below it grows.
    const observer = new ResizeObserver(follow);
    observer.observe(content);
    observer.observe(scroller);
    follow();
    return () => {
      observer.disconnect();
      going.current?.stop();
      clearTimeout(rising.current);
      reading.end();
    };
  }, []);

  // Older messages came in above, or a message has a new content.
  useLayoutEffect(() => {
    if (!following.current && !going.current && rising.current === undefined) place.current?.changed();
  });

  const scroll = (): void => {
    const scroller = view.current;
    if (!scroller) return;
    rose(scroller);
    const top = scroller.scrollTop;
    // A message can become higher between the scroll to the end and its event. That is no move of the reader.
    const up = top < lastTop.current && top !== written.current;
    lastTop.current = top;
    if (going.current) return;
    if (rising.current !== undefined) return;
    // A row above can get lower, and then the browser stops at the end for a moment.
    if (!following.current) place.current?.scrolled(toGo(scroller) >= near);
    const left = toGo(scroller);
    const followed = following.current;
    following.current = followsAfter(scroller, followed, up, height.current, input.current);
    if (followed && !following.current) place.current?.scrolled(left >= near);
    tell(following.current || left < near);
    if (following.current) place.current?.forget();
  };

  const moves = (): void => {
    input.current = performance.now();
  };
  const rises = (event: WheelEvent<HTMLElement> | KeyboardEvent<HTMLElement>): void => {
    moves();
    if (!goesUp(event) || going.current || !(following.current || rising.current !== undefined)) return;
    if (following.current) {
      following.current = false;
      place.current?.mark();
    }
    clearTimeout(rising.current);
    rising.current = setTimeout(() => {
      const scroller = view.current;
      if (!scroller || rose(scroller)) return;
      rising.current = undefined;
      following.current = true;
      place.current?.forget();
      toBottom(scroller);
    }, pause);
  };

  const toEnd = (): void => {
    const scroller = view.current;
    if (!scroller) return;
    going.current?.stop();
    still();
    setFollowing(true);
    toBottom(scroller);
  };

  const goTo = (target: Element | Range | null, options: GoToOptions = {}): void => {
    const scroller = view.current;
    const element = target instanceof Range ? parentOf(target) : target;
    if (!scroller || !target || !element || !list.current?.contains(element)) return;
    going.current?.stop();
    still();
    setFollowing(false);
    const now = goInto(scroller, target, {
      ...options,
      element,
      message: element.closest('.nd-conversation-list > *') ?? element,
      onStop: () => {
        if (going.current !== now) return;
        going.current = null;
        setFollowing(toGo(scroller) < exact, toGo(scroller) < near);
        if (!following.current) place.current?.mark();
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
      sides: true as const,
    }),
    [away],
  );

  return (
    <ConversationFrame
      {...{
        label,
        size,
        width,
        start,
        end,
        dock,
        over,
        rail,
        toEndButton,
        newMessages,
        view,
        beside,
        outerRef,
      }}
      outer={outer}
      box={{ onScroll: scroll, onWheel: rises, onTouchMove: moves, onKeyDown: rises, onPointerDown: moves }}
      viewRef={joinedView}
      listRef={list}
      toEnd={toEnd}
      hasNews={() => true}
    >
      {children}
    </ConversationFrame>
  );
}

function parentOf(range: Range): Element | null {
  const { startContainer: node } = range;
  return node instanceof Element ? node : node.parentElement;
}
