'use client';

import { useEffect, useState, type ReactElement, type ForwardedRef } from 'react';
import type { IconButtonBase, IconToned } from './button-types.ts';
import { IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { CheckIcon, CloseIcon, CopyIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface CopyButtonBase extends Omit<IconButtonBase<string>, 'label' | 'children'> {
  /** What goes to the clipboard. */
  text: string;
  label?: string;
}

export type CopyButtonProps = CopyButtonBase & IconToned;

/** Copies a text and shows the result for a short time. */
export const CopyButton = withRef(function CopyButton(
  { text, label, onClick, className, ...rest }: CopyButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!result) return undefined;
    const timer = setTimeout(() => setResult(null), 2000);
    return () => clearTimeout(timer);
  }, [result]);
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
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
        className={cx('nd-copy', className)}
      >
        {result === 'copied' ? <CheckIcon /> : result === 'failed' ? <CloseIcon /> : <CopyIcon />}
      </IconButton>
      <output className="nd-hidden">{said}</output>
    </>
  );
});
