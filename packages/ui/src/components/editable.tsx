'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import type { ValuedInput } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldControl } from './field-context.ts';
import { EditIcon } from './icons.tsx';
import { useFormValue } from './use-form-value.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface EditableBase extends Omit<NativeProps<'input'>, 'type' | 'value' | 'defaultValue'> {
  value?: string;
  defaultValue?: string;
  /** Runs when the user saves a new text, not for each key. */
  onValueChange?: (value: string) => void;
}

export type EditableProps = EditableBase & ValuedInput<string>;

/**
 * A text that the user can change in its place, for example a title. Enter and a press outside save it,
 * and Escape brings back the old text. It is always an input, so it needs a label as each input.
 */
export const Editable = withRef(function Editable(
  { value, defaultValue = '', onValueChange, className, onChange, onBlur, onKeyDown, ...rest }: EditableProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  const [draft, setDraft] = useState<string | null>(null);
  const [current, setCurrent] = useFormValue(input, value, defaultValue, onValueChange, () => {
    setDraft(null);
  });
  const save = (): void => {
    setDraft(null);
    if (draft !== null && draft !== current) setCurrent(draft);
  };
  return (
    <span className={cx('nd-editable', className)}>
      <input
        autoComplete="off"
        {...rest}
        ref={joinedRef}
        {...useFieldControl(rest)}
        type="text"
        value={draft ?? current}
        className="nd-input nd"
        onChange={(event) => {
          onChange?.(event);
          setDraft(event.currentTarget.value);
        }}
        onBlur={(event) => {
          // A text that is not valid cannot be saved, for example an empty one with `required`.
          if (event.currentTarget.validity.valid) save();
          else setDraft(null);
          onBlur?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || draft === null || event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') {
            // This Enter saves the text. It does not send the form.
            event.preventDefault();
            if (event.currentTarget.reportValidity()) save();
          }
          if (event.key === 'Escape') {
            // This Escape brings back the text. It does not close the dialog around it.
            event.preventDefault();
            event.stopPropagation();
            setDraft(null);
          }
        }}
      />
      <EditIcon />
    </span>
  );
});
