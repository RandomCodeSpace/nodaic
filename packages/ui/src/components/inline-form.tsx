'use client';

import { useEffect, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { given } from './given.ts';
import type { NativeProps } from './native-props.ts';
import { keepOnEscape } from './question.tsx';
import { tabStops } from './tab-stops.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export interface InlineFormProps extends NativeProps<'form'> {
  /** The buttons in the foot, the one that sends the form first. */
  actions: ReactNode;
  /** Quiet words at the end of the foot, for example what is still missing. */
  note?: ReactNode;
  /** The person pressed Escape. Take the form away: the focus goes back to where it was before. */
  onCancel?: (() => void) | undefined;
}

/**
 * A form that opens in the page, below the title or the row that it belongs to. Its first field gets the focus. Its foot
 * stays in view while a person scrolls the fields.
 */
export const InlineForm = withRef(function InlineForm(
  { actions, note, onCancel, onKeyDown, className, children, ...rest }: InlineFormProps,
  ref: ForwardedRef<HTMLFormElement>,
): ReactElement {
  const root = useRef<HTMLFormElement>(null);
  const joined = useJoinedRef(root, ref);
  useEffect(() => {
    const form = root.current;
    const before = document.activeElement;
    // An application can give a field the focus with `autoFocus`.
    if (form && !form.contains(before)) tabStops(form, () => true)[0]?.focus();
    return () => {
      const { activeElement } = document;
      const isFree = activeElement === null || activeElement === document.body;
      const isMine = isFree || form?.contains(activeElement) === true;
      if (isMine && before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, []);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape in a field takes the form away
    <form
      {...rest}
      ref={joined}
      className={cx('nd-inline-form', className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (onCancel) keepOnEscape(event, onCancel);
      }}
    >
      {children}
      <div className="nd-inline-form-foot nd">
        {actions}
        {given(note) ? <div className="nd-inline-form-note nd">{note}</div> : null}
      </div>
    </form>
  );
});
