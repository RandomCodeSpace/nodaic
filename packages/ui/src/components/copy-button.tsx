'use client';

import { useEffect, useState, type ForwardedRef, type MouseEvent, type ReactElement } from 'react';
import { announce } from './announce.ts';
import type { ButtonBase, IconButtonBase, IconToned, Toned } from './button-types.ts';
import { Button, IconButton } from './button.tsx';
import { copyLater, copyText } from './copy-text.ts';
import { isRtl } from './direction.ts';
import { CheckIcon, CloseIcon, CopyIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface Copies {
  /**
   * What goes to the clipboard. A function makes a long text only at the press. It can also give a promise, for a text
   * from a server: the button shows that it waits.
   */
  text: string | (() => string | Promise<string>);
  label?: string;
}

type IconOnly = Omit<IconButtonBase<string>, 'label' | 'children'> &
  IconToned & {
    showLabel?: false;
  };

type WithWords = Omit<ButtonBase, 'aria-label' | 'children' | 'variant' | 'tone'> &
  Toned & {
    /** Shows the `label` beside the icon, and then the result. The width stays. */
    showLabel: true;
  };

type Result = 'waiting' | 'copied' | 'failed';

/** The word beside the icon needs about this much room. */
const wordRoom = 96;

/** The side of the button with room for the word. A box around it can cut it, for example a card at the edge of the window. */
function sideOf(button: HTMLElement): 'start' | 'end' {
  const { left, right } = button.getBoundingClientRect();
  let [low, high] = [0, document.documentElement.clientWidth];
  for (let box = button.parentElement; box && box !== document.body; box = box.parentElement) {
    if (getComputedStyle(box).overflowX === 'visible') continue;
    const edge = box.getBoundingClientRect();
    low = Math.max(low, edge.left);
    high = Math.min(high, edge.right);
  }
  const [before, after] = isRtl(button) ? [high - right, left - low] : [left - low, high - right];
  return after < wordRoom && before > after ? 'start' : 'end';
}

interface Last {
  result: Result | null;
  /** Where the word stands beside an icon */
  side?: 'start' | 'end';
  /** The number of the copy */
  count: number;
}

export type CopyButtonProps = Copies & (IconOnly | WithWords);

/** Copies a text and shows the result for a short time. */
export const CopyButton = withRef(function CopyButton(
  { text, label, busy = false, onClick, ...rest }: CopyButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const [{ result, count, side }, setLast] = useState<Last>({ result: null, count: 0 });
  useEffect(() => {
    if (!result || result === 'waiting') return undefined;
    const timer = setTimeout(() => setLast({ result: null, count }), 1500);
    return () => clearTimeout(timer);
  }, [result, count]);
  const copy = async (button: HTMLElement): Promise<void> => {
    const setResult = (next: Result): void => {
      setLast((last) => ({ result: next, count: last.count + 1, side: sideOf(button) }));
      announce(button, { waiting: words.copying, copied: words.copied, failed: words.copyFailed }[next]);
    };
    try {
      const given = typeof text === 'string' ? text : text();
      if (typeof given !== 'string') setResult('waiting');
      // Nothing may come before this line: the browser must see the copy in the press itself.
      const done = await (typeof given === 'string' ? copyText(given, button) : copyLater(given, button));
      setResult(done ? 'copied' : 'failed');
    } catch {
      setResult('failed');
    }
  };
  const name = label || words.copy;
  const icon =
    result === 'copied' ? (
      <CheckIcon className="nd-copy-done nd" />
    ) : result === 'failed' ? (
      <CloseIcon />
    ) : (
      <CopyIcon />
    );
  const common = {
    ref,
    busy: busy || result === 'waiting',
    onClick: (event: MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (!event.defaultPrevented) void copy(event.currentTarget);
    },
  };
  const { showLabel, ...more } = rest;
  return showLabel ? (
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `showLabel` decides which properties are there
    <Button {...(more as Toned)} {...common}>
      {icon}
      {/* All words have the same place, so the button is always as wide as the longest one. */}
      <span className="nd-copy-words nd">
        {[name, words.copied, words.copyFailed].map((word, index) => {
          const shown = index === (result === 'copied' ? 1 : result === 'failed' ? 2 : 0);
          return (
            <span
              key={word}
              className="nd-copy-word nd"
              data-shown={shown || undefined}
              // The name must be right without the CSS too.
              aria-hidden={shown ? undefined : true}
            >
              {word}
            </span>
          );
        })}
      </span>
    </Button>
  ) : (
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
    <IconButton {...(more as IconToned)} {...common} label={name}>
      {icon}
      {/* Only for the eyes: a screen reader hears it from `announce`, and the name of the button stays what it is. */}
      {result === 'copied' || result === 'failed' ? (
        <span
          className="nd-copy-said nd"
          data-side={side}
          data-said={result === 'copied' ? words.copied : words.copyFailed}
          aria-hidden="true"
        />
      ) : null}
    </IconButton>
  );
});
