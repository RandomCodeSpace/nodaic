'use client';

import { useEffect, useRef, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import type { ToggleProps } from './toggle-props.ts';
import { useFormReset } from './use-form-reset.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

interface Mixed {
  /** Some of the parts below are on. The next press sets all of them. */
  mixed?: boolean;
}

export type CheckboxProps = ToggleProps & Mixed;

export const Checkbox = withRef(function Checkbox(
  { children, detail, mixed = false, className, onChange, onCheckedChange, ...rest }: CheckboxProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  useFormReset(input);
  // HTML has no attribute for the mixed state.
  useEffect(() => {
    if (input.current) input.current.indeterminate = mixed;
  }, [mixed]);
  return (
    <label className={cx('nd-choice', className)}>
      <input
        {...rest}
        ref={joinedRef}
        type="checkbox"
        className="nd-box"
        onChange={(event) => {
          onChange?.(event);
          onCheckedChange?.(event.currentTarget.checked);
          // The browser clears the mixed state on each press, but only the application can end it.
          event.currentTarget.indeterminate = mixed;
        }}
      />
      <span className="nd-choice-text">{children}</span>
      {detail === undefined ? null : <span className="nd-choice-detail">{detail}</span>}
    </label>
  );
});
