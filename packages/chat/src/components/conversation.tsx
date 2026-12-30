'use client';

import { cx, useEdge, useJoinedRef, useLayoutEffect, withRef } from '@nodaic/ui/internal';
import { flash } from '@nodaic/ui';
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { ConversationContext, RailContext, type ConversationValue } from './conversation-context.ts';
import { ArrowDownIcon } from './icons.tsx';
import { readingPlace, type ReadingPlace } from './reading-place.ts';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export interface GoToOptions {
  /** Where the target stands in the visible part. */
  place?: 'start' | 'center';
  /** With `false`, the target does not light up. */
  light?: boolean;
}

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

export interface ConversationProps extends NativeProps<'div'> {
  /** The name of the list of messages. */
  label?: string;
  /** `large` is for texts that people read for a long time. A `Message` can have its own size. */
  size?: 'medium' | 'large';
  /** The box that scrolls. */
  scrollRef?: Ref<HTMLElement> | undefined;
  /** Gets `toEnd` and `goTo`. */
  control?: Ref<ConversationControl> | undefined;
  /** The reader came to the end of the list, or left it. */
  onAtEndChange?: ((atEnd: boolean) => void) | undefined;
  /** Before the first message, for example a button that loads older messages. */
  start?: ReactNode;
  /** After the last message. */
  end?: ReactNode;
  /** What stands over the lower edge of the list, for example a `Composer`. The last message ends above it. */
  dock?: ReactNode;
  /** Marks beside a long list, for the messages of the user: a `MessageRail`. */
  rail?: ReactNode;
  /** Shows or hides the button to the end. Without it, the button shows while the reader is not at the end. */
  toEndButton?: boolean | undefined;
  /** The button to the end shows this number. */
  newMessages?: number | undefined;
}

// The reader is at the end if less than this is below the window, in pixels.
const near = 32;
/** The space above a target, in pixels. */
const above = 12;

/**
 * The list of messages. It stays at the end while a text grows. If the reader scrolls up, it stays
 * there, and a button goes to the newest message.
 *
 * A message that is not in the window is not drawn, so a long list stays fast. Give each message a
 * component with `memo`, so that React also does no work for it. For the parts of a very high message, set
 * `data-nd-skip` on each part.
 */
export const Conversation = withRef(function Conversation(
  {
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
    newMessages = 0,
    className,
    children,
    ...rest
  }: ConversationProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useChatWords();
  const view = useRef<HTMLElement>(null);
  const joinedView = useJoinedRef(view, typeof scrollRef === 'string' ? null : scrollRef);
  const list = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLOutputElement>(null);
  const following = useRef(true);
  const lastTop = useRef(0);
  /** Where the script scrolled to. */
  const written = useRef(-1);
  const started = useRef(false);
  const newest = useRef<Element | null>(null);
  const place = useRef<ReadingPlace>(undefined);
  /** The list goes to a target, or just came to it. */
  const going = useRef<{ stop: () => void; hold: () => void } | null>(null);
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

  const docked = dock !== undefined && dock !== null && dock !== false;
  useEdge(bottom, { side: 'bottom', on: docked });
  useEffect(() => {
    const [scroller, content, below] = [view.current, list.current, bottom.current];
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
    started.current = true;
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
    const message = element.closest('.nd-conversation-list > *') ?? element;
    let frame = 0;
    let steady = 0;
    // A turn of the wheel over the rail is a move of the reader, too.
    const around = scroller.parentElement ?? scroller;
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    const stop = (): void => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      going.current = null;
      for (const name of events) around.removeEventListener(name, stop, { capture: true });
      if (isAtEnd(scroller)) setFollowing(true);
      else place.current?.mark();
    };
    const stand = (box: DOMRect): boolean => {
      const room = scroller.clientHeight - (bottom.current?.offsetHeight ?? 0) - 2 * above;
      const space = options.place === 'center' ? Math.max((room - box.height) / 2, 0) : 0;
      const before = scroller.scrollTop;
      scroller.scrollTop += box.top - scroller.getBoundingClientRect().top - above - space;
      return Math.abs(scroller.scrollTop - before) < 1;
    };
    const step = (): void => {
      steady = stand(target.getBoundingClientRect()) ? steady + 1 : 0;
      if (steady < 2) frame = requestAnimationFrame(step);
      else if (options.light !== false) flash(element);
    };
    // The messages around the target get their real heights in the next pictures. It keeps its place for this time.
    going.current = { stop, hold: () => stand(target.getBoundingClientRect()) };
    const timer = setTimeout(() => stop(), 1000);
    // The reader is stronger.
    for (const name of events) around.addEventListener(name, stop, { capture: true, passive: true });
    // A part of a message that the browser did not draw has no correct place. So the message comes first.
    stand(message.getBoundingClientRect());
    frame = requestAnimationFrame(step);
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

  const jump = (): void => {
    toEnd();
    // The button goes away, and the focus must not go to the start of the page.
    view.current?.focus({ preventScroll: true });
  };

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

  const value = useMemo<ConversationValue>(
    () => ({
      announce: (text) => {
        // A new element is news also when it has the same text as the last one.
        const line = document.createElement('span');
        line.textContent = text;
        status.current?.replaceChildren(line);
      },
      isNew: (element) => {
        const last = newest.current;
        const after =
          !last?.isConnected ||
          (last.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
        if (after) newest.current = element;
        return after && started.current;
      },
    }),
    [],
  );

  const name = newMessages > 0 ? `${words.toNewest}, ${words.newMessages(newMessages)}` : words.toNewest;
  const button =
    (toEndButton ?? away) ? (
      <button type="button" className="nd-conversation-jump nd" aria-label={name} title={name} onClick={jump}>
        {newMessages > 0 ? <span className="nd-conversation-new nd">{newMessages}</span> : null}
        <ArrowDownIcon />
      </button>
    ) : null;

  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-conversation nd-chat', className)}
      data-size={size === 'large' ? 'large' : undefined}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- it only shows what gets the focus */}
      <section
        ref={joinedView}
        className="nd-conversation-view nd"
        aria-label={label ?? words.conversation}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard must be able to scroll the list
        tabIndex={0}
        onScroll={scroll}
        onFocus={docked ? (event) => show(event.target) : undefined}
      >
        <div ref={list} className="nd-conversation-list nd">
          {start ? <div className="nd-conversation-slot nd">{start}</div> : null}
          <ConversationContext.Provider value={value}>{children}</ConversationContext.Provider>
          {end ? <div className="nd-conversation-slot nd">{end}</div> : null}
        </div>
        {docked ? (
          <div ref={bottom} className="nd-edge nd-edge-stick nd-conversation-dock nd" data-side="bottom">
            {button}
            {dock}
          </div>
        ) : null}
      </section>
      {rail ? <RailContext.Provider value={beside}>{rail}</RailContext.Provider> : null}
      {/* A message writes here when it is complete. Then a screen reader says it one time. */}
      <output ref={status} className="nd-hidden nd" />
      {docked ? null : button}
    </div>
  );
});

function isAtEnd(scroller: HTMLElement): boolean {
  return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < near;
}

function parentOf(range: Range): Element | null {
  const { startContainer: node } = range;
  return node instanceof Element ? node : node.parentElement;
}
