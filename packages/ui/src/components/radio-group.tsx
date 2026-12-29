'use client';

import { useId, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldGroup } from './use-field-group.ts';
import { useFormReset } from './use-form-reset.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface ChoiceOption<Value extends string = string> {
  value: Value;
  label: ReactNode;
  disabled?: boolean;
}

export interface ChoiceGroupBase<Value extends string = string> extends Omit<
  NativeProps<'div'>,
  'defaultValue' | 'onChange' | 'children'
> {
  options: readonly ChoiceOption<Value>[];
  /** The name of the group, above it. If the name must not be visible, use `aria-label`. */
  label?: ReactNode;
  /** The name of the value in a form. */
  name?: string;
  disabled?: boolean;
  required?: boolean;
}

export type ChoiceGroupProps<Value extends string = string> = ChoiceGroupBase<Value> & Valued<NoInfer<Value>>;

export type RadioGroupProps<Value extends string = string> = ChoiceGroupProps<Value>;

/** One choice from a few that are all visible, one below the other. */
export const RadioGroup = withRef(function RadioGroup<Value extends string>(
  { className, ...rest }: RadioGroupProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <ChoiceGroup
      {...rest}
      ref={ref}
      className={cx('nd-radio-group', className)}
      optionClass="nd-choice"
      inputClass="nd-radio"
    />
  );
});

interface OwnClasses {
  optionClass: string;
  inputClass?: string;
}

/** The radio buttons of the browser do the work, so a form can read and reset them. */
export const ChoiceGroup = withRef(function ChoiceGroup<Value extends string>(
  {
    options,
    label,
    name,
    value,
    defaultValue,
    onValueChange,
    disabled = false,
    required = false,
    optionClass,
    inputClass,
    ...rest
  }: ChoiceGroupProps<Value> & OwnClasses,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const labelId = `${id}label`;
  const first = useRef<HTMLInputElement>(null);
  useFormReset(first);
  const field = useFieldGroup({
    'aria-label': rest['aria-label'],
    'aria-labelledby': rest['aria-labelledby'] ?? (label ? labelId : undefined),
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
  });
  const group = (
    <div
      role="radiogroup"
      aria-required={required || undefined}
      {...rest}
      {...field.names}
      aria-invalid={field.invalid}
      ref={ref}
    >
      {options.map((option, index) => (
        <label key={option.value} className={optionClass}>
          <input
            ref={index === 0 ? first : undefined}
            id={index === 0 ? field.controlId : undefined}
            type="radio"
            className={inputClass ?? 'nd-part'}
            name={name ?? id}
            value={option.value}
            {...(value === undefined
              ? { defaultChecked: option.value === defaultValue }
              : { checked: option.value === value })}
            disabled={disabled || option.disabled}
            required={required}
            onChange={() => onValueChange?.(option.value)}
          />
          <span className="nd-choice-text">{option.label}</span>
        </label>
      ))}
    </div>
  );
  if (!label) return group;
  return (
    <div className="nd-field">
      <span id={labelId} className="nd-field-label">
        {label}
      </span>
      {group}
    </div>
  );
});
