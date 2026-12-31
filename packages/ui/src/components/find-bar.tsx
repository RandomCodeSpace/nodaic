'use client';

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type Ref,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { Button, IconButton } from './button.tsx';
import type { FindWords } from './find-words.ts';
import { ArrowDownIcon, ArrowUpIcon, CloseIcon } from './icons.tsx';
import { isOff } from './off.ts';
import { onPage } from './page-events.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

// The search of the browser finds only what is in the page, and a long list has only what is near the view there. So such a list
// has its own search, which can open with the same keys. With the keys in its field, the one of the browser opens.

/** What "Find" found. */
export interface Found {
  count: number;
  /** The one in view, from 1. It is 0 without a hit. */
  at: number;
}

export interface FindControl {
  open: () => void;
  /** The list has other hits now. */
  show: (found: Found) => void;
}

const isFindKey = ({ key, ctrlKey, metaKey, altKey, shiftKey }: globalThis.KeyboardEvent): boolean =>
  (ctrlKey || metaKey) && !altKey && !shiftKey && key.toLowerCase() === 'f';
const isNextKey = ({ key, ctrlKey, metaKey, altKey }: globalThis.KeyboardEvent): boolean =>
  key === 'F3' || ((ctrlKey || metaKey) && !altKey && key.toLowerCase() === 'g');

/** The key is for this part of the page: the focus is in it. With `alone`, also if the focus is nowhere. */
function isFor(root: Element | null | undefined, target: EventTarget | null, alone: boolean): boolean {
  if (!root || isOff(root) || root.closest('[hidden]') || !(target instanceof Element)) return false;
  const isNowhere = target === document.body || target === document.documentElement;
  return root.contains(target) || (alone && isNowhere);
}

const roomAttribute = 'data-nd-find-room';
/** Something above the list comes or goes, and the text stays where it is if the list can scroll so far. */
function keepText(view: HTMLElement | null, change: () => void): void {
  const [before, top] = [view?.scrollHeight ?? 0, view?.scrollTop ?? 0];
  change();
  if (view && view.scrollHeight !== before) view.scrollTop = top + view.scrollHeight - before;
}

/** The bar of a search. `find` marks the hits and goes to one of them, and the bar shows its place and the count. */
export function FindBar({
  view,
  label,
  words,
  className,
  line = false,
  alone = false,
  control,
  keys,
  find,
  findNext,
  place,
  missing,
  onRetry,
}: {
  /** The box that scrolls. The keys count in it and in the parts beside it. */
  view: RefObject<HTMLElement | null>;
  /** The name of the field. */
  label: string;
  words: FindWords & { close: string; tryAgain: string };
  /** The class of the box around the bar. It says where the bar stands. */
  className: string;
  /** It is a line of the list above all entries, and not a card over them. */
  line?: boolean;
  /** The only search of the page: its keys also count while nothing has the focus. */
  alone?: boolean;
  control: Ref<FindControl>;
  /** The keys of the browser open it. */
  keys: boolean;
  find: (text: string) => Found;
  /** With 0, it goes to the same hit again. */
  findNext: (by: 1 | -1 | 0) => Found;
  /** Where the hit in view is, if the bar can cover it. */
  place?: (() => DOMRect | undefined) | undefined;
  /** The list has only a part of the entries. `loads`: the others come. */
  missing?: 'loads' | 'failed' | undefined;
  /** Loads the part that failed again. */
  onRetry?: (() => void) | undefined;
}): ReactElement | null {
  const [shown, setShown] = useState(false);
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found>({ count: 0, at: 0 });
  const field = useRef<HTMLInputElement>(null);
  const bar = useRef<HTMLElement>(null);
  const before = useRef<Element | null>(null);

  const open = (): void => {
    if (!shown) {
      before.current = document.activeElement;
      // `find` can go to a hit, and it must know the room that is left.
      keepText(view.current, () => flushSync(() => setShown(true)));
      setFound(find(text));
    }
    field.current?.focus({ preventScroll: true });
    field.current?.select();
  };
  const close = (): void => {
    const hadFocus = bar.current?.contains(document.activeElement) === true;
    find('');
    keepText(view.current, () => {
      flushSync(() => setShown(false));
      view.current?.removeAttribute(roomAttribute);
    });
    if (!hadFocus) return;
    const { current: last } = before;
    const back =
      last instanceof HTMLElement && last !== document.body && last.isConnected ? last : view.current;
    back?.focus({ preventScroll: true });
  };
  const move = (by: 1 | -1): void => setFound(findNext(by));
  useImperativeHandle(control, () => ({ open, show: setFound }));

  const latest = useRef({ open, move, shown, findNext });
  useLayoutEffect(() => {
    latest.current = { open, move, shown, findNext };
  });
  // The bar stays in one place. At its start, a list cannot scroll more, so it gets some room there for the time of the search.
  useLayoutEffect(() => {
    const [own, hit] = [bar.current?.getBoundingClientRect(), place?.()];
    if (!own || !hit || view.current?.hasAttribute(roomAttribute)) return;
    if (hit.top >= own.bottom || hit.bottom <= own.top || hit.left >= own.right || hit.right <= own.left)
      return;
    view.current?.setAttribute(roomAttribute, '');
    latest.current.findNext(0);
  }, [found, place, view]);
  // What stays at the start of the list stands below the line.
  useLayoutEffect(() => {
    if (line) view.current?.toggleAttribute('data-nd-finds', shown);
  }, [line, shown, view]);
  useEffect(() => {
    if (!keys) return undefined;
    return onPage('keydown', (event) => {
      const now = latest.current;
      if (
        event.defaultPrevented ||
        !isFor(alone ? view.current?.parentElement : view.current, event.target, alone)
      )
        return;
      // A second press gives the search of the browser.
      if (isFindKey(event) && event.target !== field.current) now.open();
      else if (now.shown && isNextKey(event)) now.move(event.shiftKey ? -1 : 1);
      else return;
      event.preventDefault();
    });
  }, [keys, view, alone]);

  if (!shown) return null;
  const press = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') close();
    else if (event.key === 'Enter' && event.target === field.current) move(event.shiftKey ? -1 : 1);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const isNothing = text.trim() !== '' && found.count === 0;
  const count =
    found.count > 0
      ? missing
        ? words.placeOfMore(found.at, found.count)
        : words.placeOf(found.at, found.count)
      : isNothing
        ? missing === 'loads'
          ? words.searching
          : missing && line
            ? words.notAllLoaded
            : words.noResult
        : null;
  return (
    <div className={className}>
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys of the field and of its buttons */}
      <search
        ref={bar}
        className="nd-find-bar nd"
        aria-label={label}
        data-nd-line={line ? '' : undefined}
        onKeyDown={press}
      >
        <input
          ref={field}
          type="text"
          className="nd-find-bar-field nd"
          aria-label={label}
          placeholder={label}
          value={text}
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          onChange={({ target }) => {
            setText(target.value);
            setFound(find(target.value));
          }}
        />
        <output
          className="nd-find-bar-count nd"
          data-tone={isNothing && missing !== 'loads' ? 'danger' : undefined}
        >
          {count}
        </output>
        <IconButton
          size="small"
          label={words.previousHit}
          disabled={found.count === 0}
          onClick={() => move(-1)}
        >
          <ArrowUpIcon />
        </IconButton>
        <IconButton size="small" label={words.nextHit} disabled={found.count === 0} onClick={() => move(1)}>
          <ArrowDownIcon />
        </IconButton>
        <IconButton size="small" label={words.close} onClick={close}>
          <CloseIcon />
        </IconButton>
        {/* A line has no room for it, and there each file says it itself. */}
        {missing === 'failed' && !line && text.trim() !== '' ? (
          <div className="nd-find-bar-lost nd" data-tone="danger">
            <output>{words.notAllLoaded}</output>
            {onRetry ? (
              <Button variant="link" size="small" onClick={onRetry}>
                {words.tryAgain}
              </Button>
            ) : null}
          </div>
        ) : null}
      </search>
    </div>
  );
}
