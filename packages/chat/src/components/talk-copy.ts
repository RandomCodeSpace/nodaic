// "Select all" in a list that has only a part of its entries in the page: the selection is the complete list, and a copy
// gets the words of all entries.
import { useLayoutEffect, type NearRange } from '@nodaic/ui/internal';
import { useMemo, useRef, type ClipboardEvent, type KeyboardEvent, type RefObject } from 'react';
import type { Entry } from './talk-entries.ts';
import { saidOf, type Voice } from './talk-said.ts';

/** The words with their signs, for example the ones of Markdown, so that a person can use them somewhere else. */
function wordsOf(entry: Entry, voice: Voice): string {
  if (entry.kind === 'answer') return typeof entry.text === 'string' ? entry.text : entry.text.read();
  if (entry.kind === 'user' || entry.kind === 'incoming') {
    const text = entry.kind === 'user' ? entry.text : `${entry.sender.name}\n${entry.text}`;
    const files = entry.files?.map(({ name }) => name) ?? [];
    return (voice.filesAt === 'start' ? [...files, text] : [text, ...files]).join('\n');
  }
  return saidOf(entry, true, voice);
}

/**
 * All words of a conversation: an empty line between two entries, but not between two steps. The steps of a turn that is open
 * are in it, one step deeper than their line.
 */
export function textOfAll(
  entries: readonly Entry[],
  voice: Voice,
  isOpen: (entry: Entry) => boolean = () => false,
): string {
  let text = '';
  let last: Entry | undefined;
  const add = (all: readonly Entry[], depth: number): void => {
    for (const entry of all) {
      const words = wordsOf(entry, voice).trim();
      if (words !== '') {
        const isNext = depth > 0 || (last?.kind === 'step' && entry.kind === 'step');
        if (last) text += isNext ? '\n' : '\n\n';
        text += depth > 0 ? words.replaceAll(/^/gm, '  '.repeat(depth)) : words;
        last = entry;
      }
      if ('steps' in entry && entry.steps && isOpen(entry)) add(entry.steps, depth + 1);
    }
  };
  add(entries, 0);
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
  text: () => string,
  range: NearRange,
): CopyAll {
  const latest = useRef(text);
  useLayoutEffect(() => {
    latest.current = text;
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
          event.clipboardData.setData('text/plain', latest.current());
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
