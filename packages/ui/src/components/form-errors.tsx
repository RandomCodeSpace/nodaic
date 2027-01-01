'use client';

import {
  useEffect,
  useRef,
  type ForwardedRef,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx } from './cx.ts';
import { Note, type NoteProps } from './note.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface FormError {
  /** The `id` of the control, or of the group of controls. */
  id: string;
  message: ReactNode;
}

export interface FormErrorsProps extends Omit<
  NoteProps,
  'tone' | 'children' | 'role' | 'open' | 'defaultOpen' | 'onOpenChange'
> {
  /** Without a fault, the component shows nothing. */
  errors: readonly FormError[];
}

/**
 * All faults of a form, above its controls. It gets the focus when it appears, so a screen reader says
 * it. Each fault is a link to its control. Show the same text as the `error` of the `Field`.
 */
export const FormErrors = withRef(function FormErrors(
  { errors, title, className, ...rest }: FormErrorsProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const words = useWords();
  const box = useRef<HTMLDivElement>(null);
  const shown = errors.length > 0;
  const joinedRef = useJoinedRef(box, ref);
  const wasShown = useRef(false);
  useEffect(() => {
    // It runs again when a page that was hidden shows again, and these are the same faults.
    if (shown && !wasShown.current) box.current?.focus();
    wasShown.current = shown;
  }, [shown]);
  if (!shown) return null;
  return (
    <Note
      {...rest}
      ref={joinedRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for controls
      role="group"
      aria-label={title ?? words.correctFaults}
      tabIndex={-1}
      tone="danger"
      title={title ?? words.correctFaults}
      className={cx('nd-form-errors', className)}
    >
      <ul className="nd-part nd">
        {errors.map(({ id, message }) => (
          <li className="nd-part nd" key={id}>
            <a className="nd-part nd" href={`#${id}`} onClick={goToControl}>
              {message}
            </a>
          </li>
        ))}
      </ul>
    </Note>
  );
});

const controls = 'input:not([type="hidden"]), select, textarea, button';

/** The link alone would change the address of the page, and a router could act on that. */
function goToControl(event: MouseEvent<HTMLAnchorElement>): void {
  const target = document.getElementById(event.currentTarget.hash.slice(1));
  const control = target?.matches(controls) ? target : target?.querySelector<HTMLElement>(controls);
  if (!control) return;
  event.preventDefault();
  control.focus();
}
