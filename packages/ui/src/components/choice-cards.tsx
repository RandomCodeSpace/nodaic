'use client';

import { useId, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { ChoiceGroup, type ChoiceGroupProps, type ChoiceOption } from './radio-group.tsx';
import { useFieldGroup } from './use-field-group.ts';
import { useFormValue } from './use-form-value.ts';
import { withRef } from './with-ref.ts';

export interface CardOption<Value extends string = string> extends ChoiceOption<Value> {
  /** One or two short sentences below the title. */
  detail?: ReactNode;
  icon?: ReactNode;
}

interface CardOptions<Value extends string> {
  options: readonly CardOption<Value>[];
}

type OneCard<Value extends string> = Omit<ChoiceGroupProps<Value>, 'options'> &
  CardOptions<Value> & { multiple?: false };

type ManyCards<Value extends string> = Omit<
  ChoiceGroupProps<Value>,
  'options' | 'value' | 'defaultValue' | 'onValueChange'
> &
  CardOptions<Value> & {
    /** The user can select more than one card. Then the value is an array. */
    multiple: true;
    value?: readonly NoInfer<Value>[];
    defaultValue?: readonly NoInfer<Value>[];
    onValueChange?: (value: readonly Value[]) => void;
  };

export type ChoiceCardsProps<Value extends string = string> = OneCard<Value> | ManyCards<Value>;

/** Choices that need an explanation. For short choices, use `RadioGroup` or `Checkbox`. */
export const ChoiceCards = withRef(function ChoiceCards<Value extends string>(
  props: ChoiceCardsProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  if (props.multiple) {
    const { multiple: _, ...many } = props;
    return <CheckCards {...many} ref={ref} />;
  }
  const { multiple: _, options, className, ...rest } = props;
  return (
    <ChoiceGroup
      {...rest}
      ref={ref}
      className={cx('nd-cards', className)}
      optionClass="nd-card-option"
      inputClass="nd-radio"
      options={options.map((option) => ({
        value: option.value,
        label: <CardText {...option} />,
        disabled: option.disabled,
      }))}
    />
  );
});

function CardText({ label, detail, icon }: CardOption): ReactElement {
  return (
    <>
      {icon ? <span className="nd-card-icon">{icon}</span> : null}
      <span className="nd-card-title">{label}</span>
      {detail ? <span className="nd-card-detail">{detail}</span> : null}
    </>
  );
}

const none: readonly never[] = [];

const CheckCards = withRef(function CheckCards<Value extends string>(
  {
    options,
    label,
    name,
    value,
    defaultValue = none,
    onValueChange,
    disabled = false,
    required = false,
    className,
    ...rest
  }: Omit<ManyCards<Value>, 'multiple'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const labelId = useId();
  const first = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useFormValue<readonly Value[]>(first, value, defaultValue, onValueChange);
  const field = useFieldGroup({
    'aria-label': rest['aria-label'],
    'aria-labelledby': rest['aria-labelledby'] ?? (label ? labelId : undefined),
    'aria-describedby': rest['aria-describedby'],
    'aria-invalid': rest['aria-invalid'],
  });
  const group = (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` has a `legend` for its name
      role="group"
      {...rest}
      {...field.names}
      aria-invalid={undefined}
      ref={ref}
      className={cx('nd-cards', className)}
    >
      {options.map((option, index) => (
        <label key={option.value} className="nd-card-option">
          <input
            ref={index === 0 ? first : undefined}
            id={index === 0 ? field.controlId : undefined}
            type="checkbox"
            className="nd-box"
            name={name}
            value={option.value}
            checked={current.includes(option.value)}
            disabled={disabled || option.disabled}
            aria-invalid={field.invalid}
            // One card is sufficient. The browser would ask for each one.
            required={required && current.length === 0}
            onChange={(event) => {
              const { checked } = event.currentTarget;
              setCurrent(
                options
                  .map((other) => other.value)
                  .filter((other) => (other === option.value ? checked : current.includes(other))),
              );
            }}
          />
          <span className="nd-choice-text">
            <CardText {...option} />
          </span>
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
