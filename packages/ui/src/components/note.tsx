import type { ForwardedRef, ReactElement } from 'react';
import { NoteBox, type NoteBoxProps } from './note-box.tsx';
import { ClosableNote } from './note-close.tsx';
import { withRef } from './with-ref.ts';

/** The icon stands at the title. */
type NoteTitle = { title?: string; icon?: never } | { title: string; icon?: ReactElement };

/** With one of these properties, the note has a close button. */
type NoteOpen =
  | { open?: never; defaultOpen?: never; onOpenChange?: never }
  | {
      open?: never;
      /** The note has a close button, and keeps for itself if it is open. */
      defaultOpen: boolean;
      onOpenChange?: (open: boolean) => void;
    }
  | {
      open?: never;
      defaultOpen?: never;
      /** The user took the note away. With it, the note has a close button. */
      onOpenChange: (open: boolean) => void;
    }
  | { open: boolean | undefined; defaultOpen?: never; onOpenChange: (open: boolean) => void };

export type NoteProps = Omit<NoteBoxProps, 'title' | 'icon' | 'close'> & NoteTitle & NoteOpen;

/** A message in the page. For news that a screen reader must say at once, add `role="alert"`. */
export const Note = withRef(function Note(
  { open, defaultOpen, onOpenChange, ...rest }: NoteProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  // Without a close button, it also works in a server component.
  if (open === undefined && defaultOpen === undefined && onOpenChange === undefined)
    return <NoteBox {...rest} target={ref} />;
  return (
    <ClosableNote {...rest} target={ref} open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} />
  );
});
