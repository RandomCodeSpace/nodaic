'use client';

import { cx, useJoinedRef, useLayoutEffect, withRef } from '@nodaic/ui/internal';
import {
  useContext,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type WheelEvent,
} from 'react';
import { RailContext, type RailValue } from './conversation-context.ts';
import { least, railMarks, type RailMarks } from './rail-marks.ts';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export interface RailMessage {
  /** The `id` of the `Message`. */
  id: string;
  /** What the user wrote, as text. The card shows its start. */
  text: string;
}

export interface MessageRailProps extends Omit<NativeProps<'div'>, 'children'> {
  /** The messages of the user that are in the list, in the same order. */
  messages: readonly RailMessage[];
}

/** A step of the keys Page Up and Page Down. */
const page = 10;
/** The height of a line and of a page, for a mouse that does not count in pixels. */
const wheelUnits = [1, 20, 600];

function startOf(text: string, length: number): string {
  const line = text
    .slice(0, length + 1)
    .replaceAll(/\s+/g, ' ')
    .trim();
  return text.length > length ? `${line.slice(0, length)}…` : line;
}

/**
 * Thin marks beside a long `Conversation`, one for each message of the user. A press goes to the message, and a card
 * shows its start. Set it as `rail` of the `Conversation`.
 *
 * It shows only if there is room beside the text, and if the conversation is long.
 */
export const MessageRail = withRef(function MessageRail(
  props: MessageRailProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const conversation = useContext(RailContext);
  if (!conversation || props.messages.length < least) return null;
  return <Rail {...props} conversation={conversation} outerRef={ref} />;
});

interface Chosen {
  index: number;
  by: 'key' | 'pointer';
}

function Rail({
  messages,
  conversation,
  outerRef,
  className,
  ...rest
}: MessageRailProps & { conversation: RailValue; outerRef: ForwardedRef<HTMLDivElement> }): ReactElement {
  const words = useChatWords();
  const { view, list, goTo, atEnd } = conversation;
  const place = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(place, outerRef);
  const slider = useRef<HTMLDivElement>(null);
  const line = useRef<SVGLineElement>(null);
  const marks = useRef<RailMarks>(undefined);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const count = messages.length;

  /** Writes the value without React, because it changes while the person scrolls. */
  const say = (): void => {
    const index = chosen?.index ?? marks.current?.present() ?? count - 1;
    const text = messages[index]?.text ?? '';
    slider.current?.setAttribute('aria-valuenow', String(index + 1));
    slider.current?.setAttribute(
      'aria-valuetext',
      `${words.placeOf(index + 1, count)}: ${startOf(text, 100) || words.userMessage}`,
    );
  };
  const latest = useRef(say);

  useLayoutEffect(() => {
    if (!place.current || !slider.current || !line.current || !view.current || !list.current)
      return undefined;
    const next = railMarks(place.current, slider.current, line.current, view.current, list.current, () =>
      latest.current(),
    );
    marks.current = next;
    return () => next.stop();
  }, [view, list]);

  useLayoutEffect(() => {
    latest.current = say;
    marks.current?.end(atEnd);
    marks.current?.update(messages.map(({ id }) => id));
    marks.current?.choose(chosen?.index ?? null);
    say();
  });

  const choose = (index: number, by: Chosen['by']): void => {
    if (chosen?.index !== index || chosen.by !== by) setChosen({ index, by });
  };
  const go = (index: number): void => {
    marks.current?.hold(index);
    goTo(marks.current?.element(index) ?? null);
  };

  const key = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const now = chosen?.index ?? marks.current?.present() ?? 0;
    const to = {
      ArrowUp: now - 1,
      ArrowDown: now + 1,
      PageUp: now - page,
      PageDown: now + page,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (to !== undefined) choose(Math.max(0, Math.min(to, count - 1)), 'key');
    else if (event.key === 'Enter' || event.key === ' ') go(now);
    else if (event.key === 'Escape' && chosen) setChosen(null);
    else return;
    event.preventDefault();
    // For example, Escape closes only the card, and not a window around the conversation.
    event.stopPropagation();
  };

  const at = (event: PointerEvent<HTMLDivElement>): number => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = (event.clientY - box.top) / box.height;
    return Math.max(0, Math.min(Math.floor(part * count), count - 1));
  };
  const press = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const index = at(event);
    choose(index, 'pointer');
    go(index);
  };
  const move = (event: PointerEvent<HTMLDivElement>): void => {
    const index = at(event);
    if (chosen?.by === 'pointer' && chosen.index === index) return;
    choose(index, 'pointer');
    if (event.currentTarget.hasPointerCapture(event.pointerId)) go(index);
  };
  const leave = (): void => {
    if (chosen?.by === 'pointer') setChosen(null);
  };
  /** The rail is not in the box that scrolls. */
  const wheel = (event: WheelEvent): void => {
    if (event.ctrlKey) return;
    view.current?.scrollBy({ top: event.deltaY * (wheelUnits[event.deltaMode] ?? 1), behavior: 'instant' });
  };

  const message = chosen ? messages[chosen.index] : undefined;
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
        onKeyDown={key}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) choose(marks.current?.present() ?? 0, 'key');
        }}
        onBlur={() => setChosen(null)}
        onPointerDown={press}
        onPointerMove={move}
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
        <div className="nd-popup nd-message-rail-card nd" aria-hidden="true">
          <span className="nd-message-rail-count nd">{words.placeOf(chosen.index + 1, count)}</span>
          <span className="nd-message-rail-text nd">{startOf(message.text, 300) || words.userMessage}</span>
        </div>
      ) : null}
    </div>
  );
}
