'use client';

import { useEffect, useState, type ReactElement, type ForwardedRef } from 'react';
import type { IconButtonBase, IconToned } from './button-types.ts';
import { IconButton } from './button.tsx';
import { copyLater, copyText } from './copy-text.ts';
import { CheckIcon, CloseIcon, CopyIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface CopyButtonBase extends Omit<IconButtonBase<string>, 'label' | 'children'> {
  /**
   * What goes to the clipboard. A function makes a long text only at the press. It can also give a promise, for a text
   * from a server: the button shows that it waits.
   */
  text: string | (() => string | Promise<string>);
  label?: string;
}

interface Last {
  result: 'waiting' | 'copied' | 'failed' | null;
  /** The number of the copy */
  count: number;
}

export type CopyButtonProps = CopyButtonBase & IconToned;

/** Copies a text and shows the result for a short time. */
export const CopyButton = withRef(function CopyButton(
  { text, label, busy = false, onClick, className, ...rest }: CopyButtonProps,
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
  return (
    <>
      <IconButton
        {...rest}
        ref={ref}
        label={label ?? words.copy}
        busy={busy || result === 'waiting'}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) void copy(event.currentTarget);
        }}
        className={className}
      >
        {result === 'copied' ? <CheckIcon /> : result === 'failed' ? <CloseIcon /> : <CopyIcon />}
      </IconButton>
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
