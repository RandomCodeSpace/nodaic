'use client';

import { cx, useJoinedRef, useLayoutEffect, withRef } from '@nodaic/ui/internal';
import {
  useContext,
  useEffect,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type RefObject,
  type WheelEvent,
} from 'react';
import { RailContext, type RailValue } from './conversation-context.ts';
import { goInto, type Going } from './go-to.ts';
import { least, railMarks, type RailMarks } from './rail-marks.ts';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export interface RailMessage {
  /** The `id` of the `Message`. */
  id: string;
  /** What the user wrote, as text. The card shows its start. */
  text: string;
  /** When the user wrote it, as the application writes it. The card shows it. */
  time?: string;
}

/** More words for the card of one message. */
export interface RailPreview {
  /** The start of the message, in the place of its `text`, for example the name of a file. */
  text?: string | undefined;
  /** The start of the answer. It tells two similar questions apart. */
  reply?: string | undefined;
}

interface MessageRailBase extends Omit<NativeProps<'div'>, 'children'> {
  /** All messages of the user, in their order. With `onGo`, some of them can be not in the page. */
  messages: readonly RailMessage[];
  /**
   * Loads a message that is not in the page, and scrolls to it. In a `Conversation` with `place="own"`, it goes to each
   * message. While the promise runs, its mark waits. With `false` or an
   * error, the old mark comes back. `signal` tells that the user chose a different message.
   */
  onGo?: (id: string, options: { signal: AbortSignal }) => void | Promise<boolean>;
  /**
   * Gives more words for the card of this message, as plain text. The rail calls it one time when a card opens, and never for
   * all marks, so it can look for the answer then. Without a result, or with an error, the card has only the message.
   */
  preview?: (id: string) => RailPreview | undefined;
  /** The last message of the user above the visible part, if it is not in the page. */
  present?: string | undefined;
}

type RailPlace =
  | { view?: never; list?: never; atEnd?: never }
  | {
      /** The box that scrolls. Only a rail that is not the `rail` of a `Conversation` needs it. */
      view: RefObject<HTMLElement | null>;
      /** The element with all messages in this box. */
      list: RefObject<HTMLElement | null>;
      /** The reader is at the end of the newest message. */
      atEnd: boolean;
    };

export type MessageRailProps = MessageRailBase & RailPlace;

/** A step of the keys Page Up and Page Down. */
const page = 10;
/** The height of a line and of a page, for a mouse that does not count in pixels. */
const wheelUnits = [1, 20, 600];

function startOf(text: string, length: number): string {
  // A long answer can be very long, so only its start is read.
  const from = text.trimStart();
  const line = from
    .slice(0, length + 1)
    .replaceAll(/\s+/g, ' ')
    .trim();
  return from.length > length ? `${line.slice(0, length)}…` : line;
}

/**
 * Thin marks beside a long `Conversation`, one for each message of the user. A press goes to the message, and a card
 * shows its start. Set it as `rail` of the `Conversation`.
 *
 * It shows only if there is room beside the text, and if the conversation is long.
 */
export const MessageRail = withRef(function MessageRail(
  { view, list, atEnd, ...rest }: MessageRailProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const conversation = useContext(RailContext);
  const box: RailValue | null = view && list ? { view, list, atEnd: atEnd ?? false } : conversation;
  if (!box)
    throw new Error(
      'A MessageRail needs a box that scrolls. Set it as `rail` of a Conversation, or give it `view`, `list` and `atEnd`.',
    );
  return rest.messages.length < least ? null : <Rail {...rest} box={box} outerRef={ref} />;
});

/** An application without types can give anything. */
const read = (value: unknown): string => (typeof value === 'string' ? value : '');

/** The words of the application. A fault in its function must not take the rail away. */
function askFor(preview: MessageRailBase['preview'], id: string): { text: string; reply: string } {
  let given: RailPreview | undefined;
  try {
    given = preview?.(id);
  } catch {
    // The card has only the message.
  }
  return { text: read(given?.text), reply: read(given?.reply) };
}

interface Chosen {
  index: number;
  by: 'key' | 'pointer';
}

/** Goes to a message without a `Conversation`. */
function goAlone({ view, list }: RailValue, element: Element): Going | undefined {
  if (!view.current || !list.current) return undefined;
  const sizes = new ResizeObserver(() => going.hold());
  const going = goInto(view.current, element, {
    element,
    message: element,
    onStop: () => sizes.disconnect(),
  });
  sizes.observe(list.current);
  return going;
}

function Rail({
  messages,
  onGo,
  preview,
  present,
  box,
  outerRef,
  className,
  ...rest
}: MessageRailBase & { box: RailValue; outerRef: ForwardedRef<HTMLDivElement> }): ReactElement {
  const words = useChatWords();
  const { view, list, atEnd } = box;
  const place = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(place, outerRef);
  const slider = useRef<HTMLDivElement>(null);
  const line = useRef<SVGLineElement>(null);
  const marks = useRef<{ view: HTMLElement; list: HTMLElement; all: RailMarks }>(undefined);
  const alone = useRef<Going>(undefined);
  const loads = useRef<AbortController>(undefined);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  /** After a press, the card would cover the message that the person went to. So it waits until the pointer comes again. */
  const isQuiet = useRef(false);
  /** Where the pointer was last */
  const rests = useRef<{ x: number; y: number }>(null);
  /** The message that the application loads. */
  const [waiting, setWaiting] = useState<string | null>(null);
  const count = messages.length;
  const chosenId = chosen ? messages[chosen.index]?.id : undefined;
  const ask = useRef(preview);
  const [asked, setAsked] = useState<{ id: string; text: string; reply: string } | null>(null);
  const more = asked && asked.id === chosenId ? asked : undefined;
  const now = (): number => chosen?.index ?? marks.current?.all.present() ?? count - 1;

  /** Writes the value without React, because it changes while the person scrolls. */
  const say = (): void => {
    const index = now();
    const message = messages[index];
    const facts = [words.placeOf(index + 1, count), message?.time];
    if (waiting !== null && message?.id === waiting) facts.push(words.loading);
    slider.current?.setAttribute('aria-valuenow', String(index + 1));
    const text = startOf(more?.text ?? '', 100) || startOf(message?.text ?? '', 100) || words.userMessage;
    const reply = startOf(more?.reply ?? '', 100);
    slider.current?.setAttribute(
      'aria-valuetext',
      `${facts.filter(Boolean).join(', ')}: ${text}${reply ? `. ${words.answerIs(reply)}` : ''}`,
    );
  };
  const latest = useRef(say);

  const update = (): void => {
    latest.current = say;
    const last = marks.current;
    if (last?.view !== view.current || last?.list !== list.current) {
      last?.all.stop();
      marks.current =
        place.current && slider.current && line.current && view.current && list.current
          ? {
              view: view.current,
              list: list.current,
              all: railMarks(
                place.current,
                slider.current,
                line.current,
                view.current,
                list.current,
                () => latest.current(),
                box.sides ?? false,
                box.inPage,
              ),
            }
          : undefined;
    }
    const all = marks.current?.all;
    all?.end(atEnd);
    all?.update(messages, present);
    all?.choose(chosen?.index ?? null);
    say();
  };
  useLayoutEffect(update);
  useLayoutEffect(() => {
    ask.current = preview;
  });
  // Only a new card asks. A new render does not, for example while an answer grows.
  useLayoutEffect(() => {
    if (chosenId !== undefined && ask.current) setAsked({ id: chosenId, ...askFor(ask.current, chosenId) });
    else setAsked(null);
  }, [chosenId]);
  const first = useRef(update);
  useEffect(() => {
    // The box can come later in the page than the rail. Then it is not there before this moment.
    first.current();
    return () => {
      marks.current?.all.stop();
      marks.current = undefined;
      alone.current?.stop();
      loads.current?.abort();
      loads.current = undefined;
    };
  }, []);

  const choose = (index: number, by: Chosen['by']): void => {
    if (chosen?.index !== index || chosen.by !== by) setChosen({ index, by });
  };
  /** The application goes to this message. If it controls the place of the reader, it goes to each message. */
  const isFar = (index: number): boolean =>
    Boolean(onGo ?? box.find) && (box.own === true || !marks.current?.all.element(index));
  const load = (index: number, id: string): void => {
    const own = new AbortController();
    const end = (found: boolean): void => {
      // A newer press is stronger.
      if (loads.current !== own) return;
      loads.current = undefined;
      setWaiting(null);
      marks.current?.all.settle(found);
    };
    loads.current = own;
    marks.current?.all.wait(index);
    try {
      const result = (onGo ?? box.find)?.(id, { signal: own.signal });
      if (typeof result !== 'object') {
        end(result !== false);
        return;
      }
      setWaiting(id);
      result.then(
        (found) => end(found),
        () => end(false),
      );
    } catch {
      end(false);
    }
  };
  const go = (index: number): void => {
    const id = messages[index]?.id;
    alone.current?.stop();
    loads.current?.abort();
    loads.current = undefined;
    if (id === undefined) return;
    if (isFar(index)) {
      load(index, id);
      return;
    }
    setWaiting(null);
    marks.current?.all.hold(index);
    const element = marks.current?.all.element(index) ?? null;
    if (box.goTo) box.goTo(element);
    else if (element) alone.current = goAlone(box, element);
  };

  const key = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const from = now();
    const to = {
      ArrowUp: from - 1,
      ArrowDown: from + 1,
      PageUp: from - page,
      PageDown: from + page,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (to !== undefined) choose(Math.max(0, Math.min(to, count - 1)), 'key');
    else if (event.key === 'Enter' || event.key === ' ') {
      // A key that stays down must not load again and again.
      if (!event.repeat) go(from);
    } else if (event.key === 'Escape' && chosen) setChosen(null);
    else return;
    event.preventDefault();
    // For example, Escape closes only the card, and not a window around the conversation.
    event.stopPropagation();
  };

  const at = (event: PointerEvent<HTMLDivElement>): number => {
    const area = event.currentTarget.getBoundingClientRect();
    const part = (event.clientY - area.top) / area.height;
    return Math.max(0, Math.min(Math.floor(part * count), count - 1));
  };
  const press = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    isQuiet.current = false;
    const index = at(event);
    choose(index, 'pointer');
    if (!isFar(index)) go(index);
  };
  const move = (event: PointerEvent<HTMLDivElement>): void => {
    // The browser also sends a move when the page changes below a mouse that rests. The choice of a key is stronger than this.
    const before = rests.current;
    rests.current = { x: event.clientX, y: event.clientY };
    if (chosen?.by === 'key' && (!before || (before.x === event.clientX && before.y === event.clientY)))
      return;
    if (isQuiet.current) return;
    const index = at(event);
    if (chosen?.by === 'pointer' && chosen.index === index) return;
    choose(index, 'pointer');
    if (event.currentTarget.hasPointerCapture(event.pointerId) && !isFar(index)) go(index);
  };
  /** A pull goes over many messages. The application loads only the one at its end. */
  const lift = (event: PointerEvent<HTMLDivElement>): void => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const index = at(event);
    if (isFar(index)) go(index);
    isQuiet.current = true;
    setChosen(null);
  };
  const leave = (): void => {
    isQuiet.current = false;
    if (chosen?.by === 'pointer') setChosen(null);
  };
  /** The rail is not in the box that scrolls. */
  const wheel = (event: WheelEvent): void => {
    if (event.ctrlKey) return;
    alone.current?.stop();
    view.current?.scrollBy({ top: event.deltaY * (wheelUnits[event.deltaMode] ?? 1), behavior: 'instant' });
  };

  const message = chosen ? messages[chosen.index] : undefined;
  const reply = startOf(more?.reply ?? '', 300);
  const fact = message && message.id === waiting ? words.loading : message?.time;
  return (
    <div {...rest} ref={joined} className={cx('nd-message-rail-place nd-chat', className)}>
      <div
        ref={slider}
        className="nd-message-rail nd"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the value changes with the scroll, and Enter goes to it
        role="slider"
        tabIndex={0}
        aria-label={words.userMessages}
        aria-orientation="vertical"
        aria-valuemin={1}
        aria-valuemax={count}
        aria-valuenow={count}
        data-waiting={waiting === null ? undefined : ''}
        onKeyDown={key}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) choose(now(), 'key');
        }}
        onBlur={() => setChosen(null)}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={lift}
        onPointerLeave={leave}
        onPointerCancel={leave}
        onWheel={wheel}
      >
        <svg className="nd-message-rail-marks nd" aria-hidden="true">
          <line ref={line} className="nd-message-rail-line nd" x1="50%" x2="50%" y1="0" y2="100%" />
        </svg>
      </div>
      {chosen && message ? (
        // The slider says the same as its value.
        <div
          className="nd-popup nd-message-rail-card nd"
          data-preview={preview ? '' : undefined}
          aria-hidden="true"
        >
          <span className="nd-message-rail-facts nd">
            <span className="nd-part nd" dir="auto">
              {words.placeOf(chosen.index + 1, count)}
            </span>
            {fact ? <span className="nd-message-rail-fact nd">{fact}</span> : null}
          </span>
          <span className="nd-message-rail-text nd" dir="auto">
            {startOf(more?.text ?? '', 300) || startOf(message.text, 300) || words.userMessage}
          </span>
          {reply ? (
            <span className="nd-message-rail-reply nd" dir="auto">
              {reply}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
