'use client';

import { useEffect, useId, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { ChoiceText, namesOf } from './choice-text.tsx';
import { cx } from './cx.ts';
import type { ToggleProps } from './toggle-props.ts';
import { useFormReset } from './use-form-reset.ts';
import { given } from './given.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

interface Mixed {
  /** Some of the parts below are on. The next press sets all of them. */
  mixed?: boolean;
}

export type CheckboxProps<
  Label extends ReactNode = ReactNode,
  Own extends string = string,
  Other extends string = string,
> = ToggleProps<Label, Own, Other> & Mixed;

export const Checkbox = withRef(function Checkbox<
  Label extends ReactNode,
  Own extends string,
  Other extends string,
>(
  {
    children,
    detail,
    help,
    info,
    mixed = false,
    className,
    onChange,
    onCheckedChange,
    ...rest
  }: CheckboxProps<Label, Own, Other>,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  useFormReset(input);
  // HTML has no attribute for the mixed state.
  useEffect(() => {
    if (input.current) input.current.indeterminate = mixed;
  }, [mixed]);
  const names = namesOf(id, help, info, rest);
  const hasInfo = given(info);
  const Around = hasInfo ? 'div' : 'label';
  return (
    <Around
      className={cx('nd-choice', className)}
      data-help={help ? '' : undefined}
      data-info={hasInfo ? '' : undefined}
    >
      <input
        {...rest}
        {...names}
        ref={joinedRef}
        type="checkbox"
        className="nd-box nd"
        onChange={(event) => {
          onChange?.(event);
          onCheckedChange?.(event.currentTarget.checked);
          // The browser clears the mixed state on each press, but only the application can end it.
          event.currentTarget.indeterminate = mixed;
        }}
      />
      <ChoiceText id={id} help={help} info={info} inputId={names.id}>
        {children}
      </ChoiceText>
      {detail === undefined ? null : <span className="nd-choice-detail nd">{detail}</span>}
    </Around>
  );
});
