'use client';

import { cx, focusCameByKey, useEdge, useLayoutEffect, watchInput, useScrollMark } from '@nodaic/ui/internal';
import type { NativeProps } from '@nodaic/ui';
import {
  useEffect,
  useMemo,
  useRef,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import {
  ConversationContext,
  RailContext,
  type ConversationValue,
  type RailValue,
} from './conversation-context.ts';
import { Over } from './conversation-over.tsx';
import { ArrowDownIcon } from './icons.tsx';
import { showTurnTools } from './turn-tools.ts';
import { useChatWords } from './words.tsx';

/** What each `Conversation` shows, with its own place or with one of the application. */
export interface ConversationLook {
  /** The name of the list of messages. */
  label?: string;
  /** `large` is for texts that people read for a long time. A `Message` can have its own size. */
  size?: 'medium' | 'large';
  /**
   * `full` takes the complete width of its place, for example for code and wide tables. The space at the sides does not
   * change.
   */
  width?: 'full' | undefined;
  /** The box that scrolls. */
  scrollRef?: Ref<HTMLElement> | undefined;
  /** Before the first message, for example a button that loads older messages. */
  start?: ReactNode;
  /** After the last message. */
  end?: ReactNode;
  /** What stands below the box that scrolls, for example a `Composer`. A key or a press in it is not one in the list. */
  dock?: ReactNode;
  /**
   * A different view over the messages, for example the files of a conversation. The `dock` below it stays in use. The list
   * keeps its place, and it gets the focus back.
   */
  over?: ReactNode;
  /** Marks beside a long list, for the messages of the user: a `MessageRail`. */
  rail?: ReactNode;
  /** Shows or hides the button to the end. Without it, the button shows while the reader is not at the end. */
  toEndButton?: boolean | undefined;
  /** The button to the end shows this number. */
  newMessages?: number | undefined;
}

function isThere(part: ReactNode): boolean {
  return part !== undefined && part !== null && part !== false;
}

interface FrameProps extends Omit<ConversationLook, 'scrollRef'> {
  /** The attributes of the outer element and of the box that scrolls. */
  outer?: NativeProps<'div'>;
  box: NativeProps<'section'>;
  outerRef: ForwardedRef<HTMLDivElement>;
  view: RefObject<HTMLElement | null>;
  viewRef: Ref<HTMLElement>;
  listRef: Ref<HTMLDivElement>;
  beside: RailValue;
  toEnd: () => void;
  /** With `false`, a message that comes in is not news, for example a page of a long history. */
  hasNews: () => boolean;
  /** For a list that reads pages: the empty rooms of the pages that went out. */
  pages?: { above: Ref<HTMLDivElement>; below: Ref<HTMLDivElement>; waits: boolean };
  /** A line over the start of the box, for example while the list reads for a jump. */
  note?: ReactNode;
  children: ReactNode;
}

export function ConversationFrame({
  label,
  size,
  width,
  start,
  end,
  dock,
  over,
  rail,
  toEndButton,
  newMessages = 0,
  outer,
  box,
  outerRef,
  view,
  viewRef,
  listRef,
  beside,
  toEnd,
  hasNews,
  pages,
  note,
  children,
}: FrameProps): ReactElement {
  useScrollMark();
  const words = useChatWords();
  const status = useRef<HTMLOutputElement>(null);
  const newest = useRef<Element | null>(null);
  const started = useRef(false);
  const { list } = beside;
  useEffect(() => {
    started.current = true;
    watchInput();
    return view.current && list.current ? showTurnTools(view.current, list.current) : undefined;
  }, [view, list]);

  useLayoutEffect(() => {
    const { current } = view;
    // Both sides have the room of the scroll bar. It is 0 where the bar lies over the content. A later change would move the
    // text of the reader, so this is the only look.
    const bar = current ? current.offsetWidth - current.clientWidth : 0;
    if (bar > 0) current?.parentElement?.style.setProperty('--nd-own-bar', `${String(bar)}px`);
  }, [view]);

  const news = useRef(hasNews);
  useEffect(() => {
    news.current = hasNews;
  });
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
        return after && started.current && news.current();
      },
    }),
    [],
  );

  const jump = (): void => {
    toEnd();
    // The button goes away, and the focus must not go to the start of the page.
    view.current?.focus({ preventScroll: true });
  };
  const name = newMessages > 0 ? `${words.toNewest}, ${words.newMessages(newMessages)}` : words.toNewest;
  const covered = isThere(over);
  const button =
    !covered && (toEndButton ?? !beside.atEnd) ? (
      <button type="button" className="nd-conversation-jump nd" aria-label={name} title={name} onClick={jump}>
        {newMessages > 0 ? <span className="nd-conversation-new nd">{newMessages}</span> : null}
        <ArrowDownIcon />
      </button>
    ) : null;
  const docked = isThere(dock);
  const bottom = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLDivElement>(null);
  useEdge(bottom, { side: 'bottom', mark: last, on: docked });

  return (
    <div
      {...outer}
      ref={outerRef}
      className={cx('nd-conversation nd-chat', outer?.className)}
      data-size={size === 'large' ? 'large' : undefined}
      data-width={width === 'full' ? 'full' : undefined}
      data-pages={pages ? (pages.waits ? 'waits' : 'ready') : undefined}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- it only looks at how the focus came */}
      <section
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard must be able to scroll the list
        tabIndex={0}
        {...box}
        ref={viewRef}
        className="nd-conversation-view nd"
        aria-label={label ?? words.conversation}
        // After a press, a key such as Page Up makes the browser show its line for the focus. So the list has its own.
        onFocus={(event) => {
          box.onFocus?.(event);
          if (event.target === event.currentTarget && focusCameByKey())
            event.currentTarget.setAttribute('data-by-key', '');
        }}
        onBlur={(event) => {
          box.onBlur?.(event);
          // It is still the active element if the window lost the focus.
          if (document.activeElement !== event.currentTarget)
            event.currentTarget.removeAttribute('data-by-key');
        }}
      >
        {pages ? <div ref={pages.above} className="nd-conversation-room nd" /> : null}
        <div ref={listRef} className="nd-conversation-list nd">
          {start ? <div className="nd-conversation-slot nd">{start}</div> : null}
          <ConversationContext.Provider value={value}>{children}</ConversationContext.Provider>
          {end ? <div className="nd-conversation-slot nd">{end}</div> : null}
        </div>
        {pages ? <div ref={pages.below} className="nd-conversation-room nd" /> : null}
        {docked ? <div ref={last} className="nd-conversation-last nd" /> : null}
      </section>
      {note ? (
        <div className="nd-conversation-note nd" data-nd-jump="">
          {note}
        </div>
      ) : null}
      {covered ? <Over view={view}>{over}</Over> : null}
      {docked ? (
        <div ref={bottom} className="nd-edge nd-conversation-dock nd" data-side="bottom" data-nd-dock="">
          {button}
          {dock}
        </div>
      ) : null}
      {rail ? <RailContext.Provider value={beside}>{rail}</RailContext.Provider> : null}
      {/* A message writes here when it is complete. Then a screen reader says it one time. */}
      <output ref={status} className="nd-hidden nd" />
      {docked ? null : button}
    </div>
  );
}
