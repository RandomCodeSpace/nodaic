'use client';

import { useEffect, useState, type ForwardedRef, type MouseEvent, type ReactElement } from 'react';
import type { ButtonBase, IconButtonBase, IconToned, Toned } from './button-types.ts';
import { Button, IconButton } from './button.tsx';
import { copyLater, copyText } from './copy-text.ts';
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

interface Last {
  result: 'waiting' | 'copied' | 'failed' | null;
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
  const [{ result, count }, setLast] = useState<Last>({ result: null, count: 0 });
  useEffect(() => {
    if (!result || result === 'waiting') return undefined;
    const timer = setTimeout(() => setLast({ result: null, count }), 2000);
    return () => clearTimeout(timer);
  }, [result, count]);
  const setResult = (next: Last['result']): void =>
    setLast((last) => ({ result: next, count: last.count + 1 }));
  const copy = async (button: HTMLElement): Promise<void> => {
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
  let said = '';
  if (result === 'waiting') said = words.copying;
  if (result === 'copied') said = words.copied;
  if (result === 'failed') said = words.copyFailed;
  const name = label || words.copy;
  const icon = result === 'copied' ? <CheckIcon /> : result === 'failed' ? <CloseIcon /> : <CopyIcon />;
  const common = {
    ref,
    busy: busy || result === 'waiting',
    onClick: (event: MouseEvent<HTMLButtonElement>): void => {
      onClick?.(event);
      if (!event.defaultPrevented) void copy(event.currentTarget);
    },
  };
  const { showLabel, ...more } = rest;
  return (
    <>
      {showLabel ? (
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
        </IconButton>
      )}
      <output className="nd-hidden nd">
        {said ? (
          // A new element, so that a screen reader says a second copy too.
          <span key={count} className="nd-part nd">
            {said}
          </span>
        ) : null}
      </output>
    </>
  );
});
