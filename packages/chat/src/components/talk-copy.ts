// "Select all" in a list that has only a part of its entries in the page: the selection is the complete list, and a copy
// gets the words of all entries.
import { useLayoutEffect, type NearRange } from '@nodaic/ui/internal';
import { useMemo, useRef, type ClipboardEvent, type KeyboardEvent, type RefObject } from 'react';
import type { Entry } from './talk-entries.ts';

const lineOf = (...parts: (string | undefined)[]): string => parts.filter(Boolean).join(' ');

function wordsOf(entry: Entry): string {
  switch (entry.kind) {
    case 'user':
    case 'line':
      return entry.text;
    case 'answer':
      return typeof entry.text === 'string' ? entry.text : entry.text.read();
    case 'step':
      return lineOf(entry.action, entry.subject, entry.result);
    case 'turn':
      return lineOf(entry.text, ...(entry.parts ?? []).map(({ text }) => text));
    case 'asked':
      return `${entry.question}\n${entry.answer}`;
    default:
      return '';
  }
}

/** All words of a conversation, with an empty line between two entries, but not between two steps. */
export function textOfAll(entries: readonly Entry[]): string {
  let text = '';
  let last: Entry | undefined;
  for (const entry of entries) {
    const words = wordsOf(entry).trim();
    if (words === '') continue;
    if (last) text += last.kind === 'step' && entry.kind === 'step' ? '\n' : '\n\n';
    text += words;
    last = entry;
  }
  return text;
}

export interface CopyAll {
  onKeyDown: (event: KeyboardEvent) => void;
  onCopy: (event: ClipboardEvent) => void;
}

const inText = (target: EventTarget): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'));

export function useCopyAll(
  body: RefObject<HTMLElement | null>,
  entries: readonly Entry[],
  range: NearRange,
): CopyAll {
  const latest = useRef(entries);
  useLayoutEffect(() => {
    latest.current = entries;
  });
  const { events, update } = useMemo(() => {
    let isChosen = false;
    /** The person chose something else since then. */
    const stays = (): boolean => isChosen && getSelection()?.anchorNode === body.current;
    const select = (): void => {
      if (body.current) getSelection()?.selectAllChildren(body.current);
    };
    return {
      events: {
        onKeyDown: (event: KeyboardEvent): void => {
          if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
          if (event.key.toLowerCase() !== 'a' || event.defaultPrevented || inText(event.target)) return;
          event.preventDefault();
          isChosen = true;
          select();
        },
        onCopy: (event: ClipboardEvent): void => {
          if (event.defaultPrevented || !stays()) return;
          event.preventDefault();
          event.clipboardData.setData('text/plain', textOfAll(latest.current));
        },
      },
      update: (): void => {
        if (stays()) select();
      },
    };
  }, [body]);
  // The entries that come into the page are a part of it too.
  useLayoutEffect(update, [update, range]);
  return events;
}
