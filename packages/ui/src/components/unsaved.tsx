import { useEffect, useId, useRef, useState, type ReactElement, type RefObject } from 'react';
import { Button } from './button.tsx';
import type { Handlers } from './join-handlers.ts';
import type { Leave, OpenReason } from './popup.ts';
import { useFirst } from './use-first.ts';
import { useWords } from './words.tsx';
import { fieldOf, watchWritten, type Written } from './written.ts';

export interface UnsavedText {
  /**
   * A press outside never closes a window with text that is not saved, and Escape, Back and the close button ask first. The
   * window finds the text in its fields itself. With `true`, it always asks, for example after a change of a choice, and with
   * `false` never. A `DialogClose` and `open={false}` always close.
   */
  unsaved?: boolean | undefined;
}

/** Where the person was before the question. */
interface Place {
  element: HTMLElement;
  range: Range | undefined;
  caret: [number, number] | undefined;
}

export interface Unsaved {
  /** True if the window must stay. */
  keeps: (reason: OpenReason) => boolean;
  handlers: Handlers;
  /** The question, while the window asks it. */
  line: ReactElement | null;
}

/** Keeps the words that a person wrote in a window. `close` closes it. */
export function useUnsaved(
  popup: RefObject<HTMLElement | null>,
  shown: boolean,
  unsaved: boolean | undefined,
  close: RefObject<Leave>,
): Unsaved {
  const [asked, setAsked] = useState<OpenReason | null>(null);
  if (asked && !shown) setAsked(null);
  const written = useRef<Written | null>(null);
  const place = useRef<Place | null>(null);
  const line = useRef<HTMLDivElement>(null);
  // Each opening starts without words.
  useEffect(() => {
    if (!shown) written.current = null;
  }, [shown]);
  const last = useRef<HTMLElement | null>(null);
  const own = (): Written => {
    last.current = popup.current;
    return (written.current ??= watchWritten());
  };
  const stay = (): void => {
    setAsked(null);
    const back = place.current;
    if (back?.element.isConnected) goBack(back);
    else popup.current?.focus({ preventScroll: true });
  };
  const keeps = (reason: OpenReason): boolean => {
    // React takes the ref away from a part that it hides.
    const root = popup.current ?? last.current;
    if (!root) return reason === 'hidden' && unsaved === true;
    last.current = root;
    const isThere = unsaved ?? written.current?.isThere(root) ?? false;
    if (!asked && !isThere) return false;
    // Nobody wanted to close it with a press beside it, or with a different page.
    if (['outside', 'focus', 'hover', 'hidden'].includes(reason)) return true;
    if (asked) {
      if (reason === 'escape' || reason === 'back') stay();
      else line.current?.querySelector('button')?.focus();
      return true;
    }
    place.current = placeOf(root, written.current?.last());
    setAsked(reason);
    return true;
  };
  const isMine = (target: EventTarget): boolean =>
    target instanceof Node && popup.current?.contains(target) === true;
  return {
    keeps,
    // React also gives the events of a window that opened from this one.
    handlers: {
      onFocus: ({ target }) => {
        if (!isMine(target)) return;
        own().see(target);
        // The person goes on with something in the window, so they answered the question.
        if (asked && !line.current?.contains(target)) setAsked(null);
      },
      onInput: ({ target }) => {
        if (isMine(target)) own().write(target);
      },
      onSubmit: ({ target }) => {
        if (target instanceof Node) written.current?.send(target);
      },
      onReset: (event) => {
        if (!event.defaultPrevented && event.target instanceof Node) written.current?.reset(event.target);
      },
    },
    line:
      asked && shown ? (
        <Question
          box={line}
          onStay={stay}
          onDiscard={() => {
            if (close.current(asked)) setAsked(null);
            else stay();
          }}
        />
      ) : null,
  };
}

function placeOf(root: HTMLElement, last: HTMLElement | undefined): Place | null {
  const { activeElement } = document;
  const inside = root.contains(activeElement) ? activeElement : null;
  // After a press on the close button, the person goes back to their words.
  const element = fieldOf(inside) ?? last ?? inside;
  if (!(element instanceof HTMLElement)) return null;
  const selection = document.getSelection();
  const range =
    element.isContentEditable && selection?.rangeCount && element.contains(selection.anchorNode)
      ? selection.getRangeAt(0).cloneRange()
      : undefined;
  // A field for a number has no place of the caret.
  const [from, to] =
    element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
      ? [element.selectionStart, element.selectionEnd]
      : [null, null];
  return { element, range, caret: from === null || to === null ? undefined : [from, to] };
}

function goBack({ element, range, caret }: Place): void {
  element.focus({ preventScroll: true });
  if (range) {
    const selection = document.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
  if (caret && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement))
    element.setSelectionRange(...caret);
}

/** One line at the foot of the window, in the place of its buttons. A second window would hide the words. */
function Question({
  box,
  onStay,
  onDiscard,
}: {
  box: RefObject<HTMLDivElement | null>;
  onStay: () => void;
  onDiscard: () => void;
}): ReactElement {
  const words = useWords();
  const id = useId();
  const keep = useRef<HTMLButtonElement>(null);
  const isFirst = useFirst();
  useEffect(() => {
    if (isFirst()) keep.current?.focus({ preventScroll: true });
  }, [isFirst]);
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
    <div ref={box} role="group" aria-labelledby={id} className="nd-unsaved nd">
      <span id={id} className="nd-unsaved-text nd">
        {words.notSaved}
      </span>
      <Button ref={keep} onClick={onStay}>
        {words.keepWriting}
      </Button>
      <Button variant="danger" onClick={onDiscard}>
        {words.discard}
      </Button>
    </div>
  );
}
