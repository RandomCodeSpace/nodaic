'use client';

import { useId, useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { Checkbox } from './checkbox.tsx';
import type { Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import type { RadioOption } from './radio-group.tsx';
import { useFieldGroup } from './use-field-group.ts';
import { withRef } from './with-ref.ts';

interface CheckboxGroupBase<Value extends string> extends Omit<
  NativeProps<'div'>,
  'defaultValue' | 'onChange' | 'children'
> {
  options: readonly RadioOption<Value>[];
  /** The name of the group, above it. If the name must not be visible, use `aria-label`. */
  label?: ReactNode;
  /** The name of the values in a form. */
  name?: string;
  disabled?: boolean;
  /** `rows` are low lines with the complete width. A chosen one has a surface. */
  variant?: 'plain' | 'rows';
}

export type CheckboxGroupProps<Value extends string = string> = CheckboxGroupBase<Value> &
  Valued<readonly NoInfer<Value>[], NoInfer<Value>[]>;

/** Some choices from a few that are all visible, one below the other. */
export const CheckboxGroup = withRef(function CheckboxGroup<Value extends string>(
  {
    options,
    label,
    name,
    disabled = false,
    variant = 'plain',
    value,
    defaultValue,
    onValueChange,
    className,
    ...rest
  }: CheckboxGroupProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const [own, setOwn] = useState<readonly Value[]>(defaultValue ?? []);
  const chosen = value ?? own;
  const field = useFieldGroup({
    'aria-label': rest['aria-label'],
    'aria-labelledby': rest['aria-labelledby'] ?? (label ? id : undefined),
    'aria-describedby': rest['aria-describedby'],
  });
  const change = (option: Value, on: boolean): void => {
    // The values keep the order of the options.
    const next = options
      .map((one) => one.value)
      .filter((one) => (one === option ? on : chosen.includes(one)));
    setOwn(next);
    onValueChange?.(next);
  };
  const group = (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` has a form of its own
      role="group"
      {...rest}
      {...field.names}
      ref={ref}
      className={cx('nd-radio-group', className)}
      data-variant={variant === 'rows' ? 'rows' : undefined}
    >
      {options.map((option, index) => (
        <Checkbox
          key={option.value}
          id={index === 0 ? field.controlId : undefined}
          name={name}
          value={option.value}
          checked={chosen.includes(option.value)}
          disabled={disabled || option.disabled}
          help={option.help}
          detail={option.detail}
          onCheckedChange={(on) => change(option.value, on)}
        >
          {option.label}
        </Checkbox>
      ))}
    </div>
  );
  if (!label) return group;
  return (
    <div className="nd-field">
      <span id={id} className="nd-field-label">
        {label}
      </span>
      {group}
    </div>
  );
});
