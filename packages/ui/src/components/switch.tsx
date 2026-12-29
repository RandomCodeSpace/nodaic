'use client';

import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import type { ToggleProps } from './toggle-props.ts';
import { withRef } from './with-ref.ts';

export type SwitchProps = ToggleProps;

/** Turns one setting on or off, with an immediate result. In a form with a Save button, use `Checkbox`. */
export const Switch = withRef(function Switch(
  { children, detail, className, onChange, onCheckedChange, ...rest }: SwitchProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  return (
    <label className={cx('nd-choice nd-choice-switch', className)}>
      <span className="nd-choice-text">{children}</span>
      {detail === undefined ? null : <span className="nd-choice-detail">{detail}</span>}
      <input
        {...rest}
        ref={ref}
        type="checkbox"
        // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- the browser gives the state of a checkbox
        role="switch"
        className="nd-switch"
        onChange={(event) => {
          onChange?.(event);
          onCheckedChange?.(event.currentTarget.checked);
        }}
      />
    </label>
  );
});
