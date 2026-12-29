'use client';

import { useId, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { ChoiceText, namesOf } from './choice-text.tsx';
import { cx } from './cx.ts';
import type { ToggleProps } from './toggle-props.ts';
import { useFormReset } from './use-form-reset.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export type SwitchProps<
  Label extends ReactNode = ReactNode,
  Own extends string = string,
  Other extends string = string,
> = ToggleProps<Label, Own, Other>;

/** Turns one setting on or off, with an immediate result. In a form with a Save button, use `Checkbox`. */
export const Switch = withRef(function Switch<
  Label extends ReactNode,
  Own extends string,
  Other extends string,
>(
  { children, detail, help, className, onChange, onCheckedChange, ...rest }: SwitchProps<Label, Own, Other>,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  useFormReset(input);
  return (
    <label className={cx('nd-choice nd-choice-switch', className)} data-help={help ? '' : undefined}>
      <ChoiceText id={id} help={help}>
        {children}
      </ChoiceText>
      {detail === undefined ? null : <span className="nd-choice-detail nd">{detail}</span>}
      <input
        {...rest}
        {...namesOf(id, help, rest)}
        ref={joinedRef}
        type="checkbox"
        // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- the browser gives the state of a checkbox
        role="switch"
        className="nd-switch nd"
        onChange={(event) => {
          onChange?.(event);
          onCheckedChange?.(event.currentTarget.checked);
        }}
      />
    </label>
  );
});
