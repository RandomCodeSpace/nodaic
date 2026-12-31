'use client';

import { ArrowDownIcon, ArrowUpIcon, CloseIcon, IconButton } from '@nodaic/ui';
import { isOff, onPage, useLayoutEffect } from '@nodaic/ui/internal';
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
import type { Found } from './use-talk-marks.ts';
import { useChatWords } from './words.tsx';

// The search of the browser finds only what is in the page, and a long list has only what is near the view there. So the
// conversation has its own search, which opens with the same keys. With the keys in its field, the one of the browser opens.

export interface FindControl {
  open: () => void;
  /** The list has other hits now. */
  show: (found: Found) => void;
}

const isFindKey = ({ key, ctrlKey, metaKey, altKey, shiftKey }: globalThis.KeyboardEvent): boolean =>
  (ctrlKey || metaKey) && !altKey && !shiftKey && key.toLowerCase() === 'f';
const isNextKey = ({ key, ctrlKey, metaKey, altKey }: globalThis.KeyboardEvent): boolean =>
  key === 'F3' || ((ctrlKey || metaKey) && !altKey && key.toLowerCase() === 'g');

/** The key is for this part of the page: the focus is in it, or nowhere. */
function isFor(root: Element | null | undefined, target: EventTarget | null): root is Element {
  if (!root || isOff(root) || root.closest('[hidden]') || !(target instanceof Element)) return false;
  return target === document.body || target === document.documentElement || root.contains(target);
}

const roomAttribute = 'data-nd-find-room';
/** The room at the start of the list goes away, and the text stays where it is if the list can scroll so far. */
function leaveRoom(view: HTMLElement | null): void {
  if (!view?.hasAttribute(roomAttribute)) return;
  const before = view.scrollHeight;
  const { scrollTop } = view;
  view.removeAttribute(roomAttribute);
  view.scrollTop = scrollTop - (before - view.scrollHeight);
}

export function TalkFind({
  view,
  control,
  keys,
  find,
  findNext,
  place,
  missing,
}: {
  view: RefObject<HTMLElement | null>;
  control: Ref<FindControl>;
  /** The keys of the browser open it. */
  keys: boolean;
  find: (text: string) => Found;
  /** With 0, it goes to the same hit again. */
  findNext: (by: 1 | -1 | 0) => Found;
  /** Where the hit in view is. */
  place: () => DOMRect | undefined;
  /** The list has only a part of the entries. `loads`: the others come. */
  missing: 'loads' | 'failed' | undefined;
}): ReactElement | null {
  const words = useChatWords();
  const [shown, setShown] = useState(false);
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found>({ count: 0, at: 0 });
  const field = useRef<HTMLInputElement>(null);
  const bar = useRef<HTMLElement>(null);
  const before = useRef<Element | null>(null);

  const open = (): void => {
    if (!shown) {
      before.current = document.activeElement;
      flushSync(() => {
        setShown(true);
        setFound(find(text));
      });
    }
    field.current?.focus({ preventScroll: true });
    field.current?.select();
  };
  const close = (): void => {
    const hadFocus = bar.current?.contains(document.activeElement) === true;
    find('');
    setShown(false);
    leaveRoom(view.current);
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
    const [own, hit] = [bar.current?.getBoundingClientRect(), place()];
    if (!own || !hit || view.current?.hasAttribute(roomAttribute)) return;
    if (hit.top >= own.bottom || hit.bottom <= own.top || hit.left >= own.right || hit.right <= own.left)
      return;
    view.current?.setAttribute(roomAttribute, '');
    latest.current.findNext(0);
  }, [found, place, view]);
  useEffect(() => {
    if (!keys) return undefined;
    return onPage('keydown', (event) => {
      const now = latest.current;
      if (event.defaultPrevented || !isFor(view.current?.parentElement, event.target)) return;
      // A second press gives the search of the browser.
      if (isFindKey(event) && event.target !== field.current) now.open();
      else if (now.shown && isNextKey(event)) now.move(event.shiftKey ? -1 : 1);
      else return;
      event.preventDefault();
    });
  }, [keys, view]);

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
          : missing === 'failed'
            ? words.notAllLoaded
            : words.noResult
        : null;
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys of the field and of its buttons
    <search ref={bar} className="nd-talk-find nd" aria-label={words.find} onKeyDown={press}>
      <input
        ref={field}
        type="text"
        className="nd-talk-find-field nd"
        aria-label={words.find}
        placeholder={words.find}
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
        className="nd-talk-find-count nd"
        data-tone={isNothing && missing !== 'loads' ? 'danger' : undefined}
        title={missing === 'failed' ? words.notAllLoaded : undefined}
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
    </search>
  );
}
