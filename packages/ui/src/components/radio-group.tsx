'use client';

import {
  useId,
  useRef,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { Valued } from './closed-types.ts';
import { ChoiceText, namesOf } from './choice-text.tsx';
import { cx } from './cx.ts';
import { isRtl } from './direction.ts';
import { given } from './given.ts';
import { columnsOf, moveInColumns } from './grid-keys.ts';
import { useFieldGroup } from './use-field-group.ts';
import { useFormReset } from './use-form-reset.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface ChoiceOption<Value extends string = string> {
  value: Value;
  label: ReactNode;
  disabled?: boolean | undefined;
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

export interface RadioOption<Value extends string = string> extends ChoiceOption<Value> {
  /** A quiet second line. A screen reader says it after the name. */
  help?: ReactNode;
  /** What the label means, in the tip of a small "i" after it. A screen reader says it after the name. */
  info?: ReactNode;
  /** A short value at the end of the line. */
  detail?: ReactNode;
}

interface RadioGroupBase<Value extends string> extends Omit<ChoiceGroupBase<Value>, 'options'> {
  options: readonly RadioOption<Value>[];
  /** `rows` are low lines with the complete width. The chosen one has a surface. */
  variant?: 'plain' | 'rows';
  /**
   * Short options stand beside each other, in as many columns as there is room for. The longest `label` that is a text says how
   * wide they are. For elements, give `letters`.
   */
  columns?: boolean;
  /** With `columns`: how many letters the longest label has. Give it if the labels are elements. */
  letters?: number | undefined;
  /** The user pressed Enter, or pressed an option two times. */
  onConfirm?: (value: Value) => void;
}

export type RadioGroupProps<Value extends string = string> = RadioGroupBase<Value> & Valued<NoInfer<Value>>;

/** One choice from a few that are all visible, one below the other or in columns. */
export const RadioGroup = withRef(function RadioGroup<Value extends string>(
  { className, variant = 'plain', columns = false, letters, onKeyDown, ...rest }: RadioGroupProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <ChoiceGroup
      {...rest}
      ref={ref}
      className={cx('nd-radio-group', className)}
      data-variant={variant === 'rows' ? 'rows' : undefined}
      data-columns={columns ? columnsOf(rest.options, letters) : undefined}
      data-help={columns && rest.options.some(({ help }) => help) ? '' : undefined}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (columns) moveInColumns(event);
      }}
      optionClass="nd-choice nd"
      inputClass="nd-radio nd"
    />
  );
});

interface OwnClasses<Value extends string> {
  options: readonly (RadioOption<Value> & { tone?: 'attention' | undefined })[];
  optionClass: string;
  inputClass?: string;
  /** Puts the options into an element of their own, for a grid that asks for the width of the group. */
  listClass?: string | undefined;
  onConfirm?: ((value: Value) => void) | undefined;
}

/**
 * The keys of a group with an option that permits more, which has a `tone`. The browser takes each radio button that an arrow
 * key goes to. Here the key only gives the focus to this one, and Enter or Space takes it.
 */
function moveWithCare(
  event: KeyboardEvent<HTMLDivElement>,
  before: ((event: KeyboardEvent<HTMLDivElement>) => void) | undefined,
): void {
  before?.(event);
  const { key, target, currentTarget } = event;
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const inputs = [...currentTarget.querySelectorAll('input')].filter((input) => !input.matches(':disabled'));
  const at = inputs.findIndex((input) => input === target);
  const now = inputs[at];
  if (!now) return;
  if (key === 'Enter' && needsCare(now) && !now.checked) {
    // And it does not send the form.
    event.preventDefault();
    if (!event.repeat) now.click();
  }
  const match = /^Arrow(Up|Down|Left|Right)$/.exec(key);
  if (!match) return;
  event.preventDefault();
  const isBack = match[1] === 'Up' || match[1] === (isRtl(currentTarget) ? 'Right' : 'Left');
  const next = inputs.at((at + (isBack ? -1 : 1)) % inputs.length);
  next?.focus();
  if (next && !next.checked && !needsCare(next)) next.click();
}

const needsCare = (input: HTMLInputElement): boolean => input.closest('[data-care]') !== null;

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
    listClass,
    onConfirm,
    ...rest
  }: Omit<ChoiceGroupBase<Value>, 'options'> & Valued<NoInfer<Value>> & OwnClasses<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const labelId = `${id}label`;
  const first = useRef<HTMLInputElement>(null);
  useFormReset(first);
  const field = useFieldGroup(
    {
      'aria-label': rest['aria-label'],
      'aria-labelledby': rest['aria-labelledby'] ?? (label ? labelId : undefined),
      'aria-describedby': rest['aria-describedby'],
      'aria-invalid': rest['aria-invalid'],
    },
    true,
  );
  const choices = options.map((option, index) => {
    const own = `${id}${option.value}`;
    const names = namesOf(own, option.help, option.info, {});
    const hasInfo = given(option.info);
    const Around = hasInfo ? 'div' : 'label';
    return (
      <Around
        key={option.value}
        className={optionClass}
        data-care={option.tone ? '' : undefined}
        data-help={option.help ? '' : undefined}
        data-info={hasInfo ? '' : undefined}
        onDoubleClick={onConfirm && !option.disabled && !disabled ? () => onConfirm(option.value) : undefined}
      >
        <input
          {...names}
          ref={index === 0 ? first : undefined}
          type="radio"
          className={inputClass ?? 'nd-part nd'}
          name={name ?? id}
          value={option.value}
          {...(value === undefined
            ? { defaultChecked: option.value === defaultValue }
            : { checked: option.value === value })}
          disabled={disabled || option.disabled}
          required={required}
          onChange={() => onValueChange?.(option.value)}
          onKeyDown={
            onConfirm
              ? (event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  onConfirm(option.value);
                }
              : undefined
          }
        />
        <ChoiceText id={own} help={option.help} info={option.info} inputId={names.id}>
          {option.label}
        </ChoiceText>
        {option.detail === undefined ? null : <span className="nd-choice-detail nd">{option.detail}</span>}
      </Around>
    );
  });
  const group = (
    <div
      role="radiogroup"
      aria-required={required || undefined}
      {...rest}
      {...(options.some(({ tone }) => tone)
        ? { onKeyDown: (event) => moveWithCare(event, rest.onKeyDown) }
        : undefined)}
      {...field.names}
      aria-invalid={field.invalid}
      ref={ref}
    >
      {listClass === undefined ? choices : <div className={listClass}>{choices}</div>}
    </div>
  );
  if (!label) return group;
  return (
    <div className="nd-field nd">
      <span id={labelId} className="nd-field-label nd">
        {label}
      </span>
      {group}
    </div>
  );
});
