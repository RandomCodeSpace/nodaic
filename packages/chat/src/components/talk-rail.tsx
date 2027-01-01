'use client';

import { shownText } from '@nodaic/ui/internal';
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type Ref,
  type RefObject,
} from 'react';
import { RailContext, type RailValue } from './conversation-context.ts';
import { MessageRail, type RailMessage, type RailPreview } from './message-rail.tsx';
import type { Entry, UserEntry } from './talk-entries.ts';
import { isCard } from './talk-plan.ts';
import { momentText } from './talk-views.tsx';
import { wordsOf } from './talk-words.ts';
import type { TextFormat } from './text-format.ts';

/** More for the marks at the side of a conversation. */
export interface ConversationRail {
  /** All messages of the person, also the ones that `entries` does not have. Without it, these are the ones of `entries`. */
  messages?: readonly RailMessage[] | undefined;
  /**
   * Loads the part of the history with this message. After `true`, the list goes to it as soon as `entries` has it. Until
   * then, its mark waits. `signal` says that the person chose a different one.
   */
  onGo?: ((id: string, options: { signal: AbortSignal }) => Promise<boolean>) | undefined;
}

export interface TalkRailProps {
  view: RefObject<HTMLElement | null>;
  list: RefObject<HTMLElement | null>;
  entries: readonly Entry[];
  rail: ConversationRail;
  format: TextFormat;
  userFormat: TextFormat;
  /** The last message of the person above the pieces in the page. */
  above: string | undefined;
  /** The reader is at the end, or not any more. It is told without a new list. */
  change: Ref<(atEnd: boolean) => void>;
  isAtEnd: () => boolean;
  goTo: (id: string) => boolean;
}

/** The card shows two lines of it. */
const mostLetters = 300;

/** The first words of a text, without the signs of its form. */
function startOf(format: TextFormat, text: string): string {
  let words = '';
  for (const block of wordsOf(format, text).cut.blocks) {
    words += `${format.words?.(block) ?? block.text} `;
    if (words.length > mostLetters) break;
  }
  return words;
}

const titleOf = ({ text, files }: UserEntry): string =>
  text.trim() === '' ? (files ?? []).map(({ name }) => name).join(', ') : text;

/** The messages of the person. A turn gives many new lists, and only a new message gives a new list here. */
function ownMessages(): (entries: readonly Entry[]) => readonly UserEntry[] {
  let last: readonly UserEntry[] = [];
  return (entries) => {
    const next = entries.filter((entry): entry is UserEntry => entry.kind === 'user');
    if (next.length !== last.length || next.some((entry, at) => entry !== last[at])) last = next;
    return last;
  };
}

function inPage(list: HTMLElement | null): ReadonlyMap<string, Element> {
  const all = new Map<string, Element>();
  for (const element of list?.children ?? [])
    if (element instanceof HTMLElement && element.dataset['id']) all.set(element.dataset['id'], element);
  return all;
}

/** The marks at the side, one for each message of the person. The page loads them after the conversation. */
export function TalkRail({
  view,
  list,
  entries,
  rail: { messages: given, onGo },
  format,
  userFormat,
  above,
  change,
  isAtEnd,
  goTo,
}: TalkRailProps): ReactElement {
  const [atEnd, setAtEnd] = useState(isAtEnd);
  useImperativeHandle(change, () => setAtEnd);
  const [ownOf] = useState(ownMessages);
  const own = useMemo(() => ownOf(entries), [ownOf, entries]);
  const messages = useMemo(
    () =>
      given ??
      own.map((entry) => ({
        id: entry.id,
        text: titleOf(entry),
        ...(entry.time !== undefined && { time: momentText(entry.time) }),
      })),
    [given, own],
  );

  /** The message that the application loaded, and that is not in the list yet. */
  const awaited = useRef<(() => void) | undefined>(undefined);
  const latest = useRef({ onGo, goTo });
  useEffect(() => {
    latest.current = { onGo, goTo };
  });
  useEffect(() => awaited.current?.());
  const come = async (
    load: NonNullable<ConversationRail['onGo']>,
    id: string,
    signal: AbortSignal,
  ): Promise<boolean> => {
    if (!(await load(id, { signal })) || signal.aborted) return false;
    return new Promise((done) => {
      const look = (): void => {
        if (!signal.aborted && !latest.current.goTo(id)) return;
        awaited.current = undefined;
        done(!signal.aborted);
      };
      awaited.current = look;
      signal.addEventListener('abort', look, { once: true });
      look();
    });
  };
  const [box] = useState<RailValue>(() => ({
    view,
    list,
    atEnd,
    sides: true,
    own: true,
    inPage: () => inPage(list.current),
    find: (id, { signal }) => {
      awaited.current = undefined;
      const now = latest.current;
      if (now.goTo(id) || !now.onGo) return true;
      return come(now.onGo, id, signal);
    },
  }));
  const value = useMemo(() => ({ ...box, atEnd }), [box, atEnd]);

  const preview = (id: string): RailPreview | undefined => {
    const at = entries.findIndex((entry) => entry.id === id);
    const entry = entries[at];
    if (entry?.kind !== 'user') return undefined;
    let reply: string | undefined;
    // The last answer before the next message has the result.
    for (const next of entries.slice(at + 1)) {
      if (isCard(next)) break;
      if (next.kind === 'answer')
        reply = typeof next.text === 'string' ? next.text : shownText(next.text).text;
    }
    return {
      text: entry.text.trim() === '' ? titleOf(entry) : startOf(userFormat, entry.text),
      ...(reply !== undefined && { reply: startOf(format, reply) }),
    };
  };
  // The answer at the start of the list can be the one of a message that is not loaded.
  const present = above ?? messages[messages.findIndex(({ id }) => id === own[0]?.id) - 1]?.id;
  return (
    <RailContext.Provider value={value}>
      <MessageRail messages={messages} preview={preview} present={present} />
    </RailContext.Provider>
  );
}
