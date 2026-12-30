'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { CloseIcon } from './icons.tsx';
import { NoteBox, type NoteBoxProps } from './note-box.tsx';
import { useCloseFocus } from './use-close-focus.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useWords } from './words.tsx';

interface ClosableNoteProps extends Omit<NoteBoxProps, 'close'> {
  target: ForwardedRef<HTMLDivElement>;
  open: boolean | undefined;
  defaultOpen: boolean | undefined;
  onOpenChange: ((open: boolean) => void) | undefined;
}

/** A note that the user can take away. */
export function ClosableNote({
  target,
  open,
  defaultOpen = true,
  onOpenChange,
  ...rest
}: ClosableNoteProps): ReactElement | null {
  const words = useWords();
  const [own, setOwn] = useState(defaultOpen);
  const root = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(root, target);
  const shown = open ?? own;
  const keepFocus = useCloseFocus(root, shown);
  if (!shown) return null;
  return (
    <NoteBox
      {...rest}
      target={joined}
      close={
        // The classes of `IconButton`, without its code
        <button
          type="button"
          className="nd-button nd-icon-button nd-note-close nd"
          data-variant="quiet"
          data-size="small"
          aria-label={words.close}
          title={words.close}
          // Safari gives the focus to a button after a click only with this.
          tabIndex={0}
          onClick={() => {
            keepFocus();
            setOwn(false);
            onOpenChange?.(false);
          }}
        >
          <CloseIcon />
        </button>
      }
    />
  );
}
