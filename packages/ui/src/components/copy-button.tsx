'use client';

import { useEffect, useState, type ReactElement, type ForwardedRef } from 'react';
import type { IconButtonBase, IconToned } from './button-types.ts';
import { IconButton } from './button.tsx';
import { CheckIcon, CloseIcon, CopyIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface CopyButtonBase extends Omit<IconButtonBase<string>, 'label' | 'children'> {
  /** What goes to the clipboard. A function makes a long text only at the press. */
  text: string | (() => string);
  label?: string;
}

interface Last {
  result: 'copied' | 'failed' | null;
  /** The number of the copy */
  count: number;
}

export type CopyButtonProps = CopyButtonBase & IconToned;

/** Copies a text and shows the result for a short time. */
export const CopyButton = withRef(function CopyButton(
  { text, label, onClick, className, ...rest }: CopyButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const [{ result, count }, setLast] = useState<Last>({ result: null, count: 0 });
  useEffect(() => {
    if (!result) return undefined;
    const timer = setTimeout(() => setLast({ result: null, count }), 2000);
    return () => clearTimeout(timer);
  }, [result, count]);
  const setResult = (next: Last['result']): void =>
    setLast((last) => ({ result: next, count: last.count + 1 }));
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(typeof text === 'string' ? text : text());
      setResult('copied');
    } catch {
      // The browser refuses it, or the page has no secure address.
      setResult('failed');
    }
  };
  let said = '';
  if (result === 'copied') said = words.copied;
  if (result === 'failed') said = words.copyFailed;
  return (
    <>
      <IconButton
        {...rest}
        ref={ref}
        label={label ?? words.copy}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) void copy();
        }}
        className={className}
      >
        {result === 'copied' ? <CheckIcon /> : result === 'failed' ? <CloseIcon /> : <CopyIcon />}
      </IconButton>
      <output className="nd-hidden">
        {said ? (
          // A new element, so that a screen reader says a second copy too.
          <span key={count} className="nd-part">
            {said}
          </span>
        ) : null}
      </output>
    </>
  );
});
