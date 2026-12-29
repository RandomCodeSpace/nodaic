'use client';

import {
  createContext,
  use,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx } from './cx.ts';

interface ToggleProps extends Omit<ComponentProps<'input'>, 'type' | 'children'> {
  children: ReactNode;
  /** A short value at the end of the line, for example a count. */
  detail?: ReactNode;
  onCheckedChange?: (checked: boolean) => void;
}

function useToggle({ onChange, onCheckedChange }: Pick<ToggleProps, 'onChange' | 'onCheckedChange'>) {
  return (event: ChangeEvent<HTMLInputElement>): void => {
    onChange?.(event);
    onCheckedChange?.(event.currentTarget.checked);
  };
}

export interface CheckboxProps extends ToggleProps {
  /** Some of the parts below are on. The next press sets all of them. */
  mixed?: boolean;
}

export function Checkbox({
  children,
  detail,
  mixed = false,
  className,
  onChange,
  onCheckedChange,
  ref,
  ...rest
}: CheckboxProps): ReactElement {
  const change = useToggle({ onChange, onCheckedChange });
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(ref, () => input.current);
  // HTML has no attribute for the mixed state, and the browser clears it on each press.
  useEffect(() => {
    if (input.current) input.current.indeterminate = mixed;
  });
  return (
    <label className={cx('nd-choice', className)}>
      <input {...rest} ref={input} type="checkbox" className="nd-box" onChange={change} />
      <span className="nd-choice-text">{children}</span>
      {detail === undefined ? null : <span className="nd-choice-detail">{detail}</span>}
    </label>
  );
}

export type SwitchProps = ToggleProps;

/** Turns one setting on or off, with an immediate result. In a form with a Save button, use `Checkbox`. */
export function Switch({
  children,
  detail,
  className,
  onChange,
  onCheckedChange,
  ...rest
}: SwitchProps): ReactElement {
  const change = useToggle({ onChange, onCheckedChange });
  return (
    <label className={cx('nd-choice nd-choice-switch', className)}>
      <span className="nd-choice-text">{children}</span>
      {detail === undefined ? null : <span className="nd-choice-detail">{detail}</span>}
      {/* oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- the browser gives the state of a checkbox */}
      <input {...rest} type="checkbox" role="switch" className="nd-switch" onChange={change} />
    </label>
  );
}

interface GroupValue {
  name: string;
  value: string | undefined;
  select: (value: string) => void;
  disabled: boolean;
}

const GroupContext = createContext<GroupValue | null>(null);

function useGroup(part: string): GroupValue {
  const group = use(GroupContext);
  if (!group) throw new Error(`${part} must be inside its group.`);
  return group;
}

export interface ChoiceGroupProps<Value extends string> extends Omit<
  ComponentProps<'div'>,
  'defaultValue' | 'onChange'
> {
  /** The name of the group, above it. If the name must not be visible, use `aria-label`. */
  label?: ReactNode;
  name?: string;
  value?: Value;
  defaultValue?: Value;
  onValueChange?: (value: Value) => void;
  disabled?: boolean;
}

function ChoiceGroup<Value extends string>({
  label,
  name,
  value,
  defaultValue,
  onValueChange,
  disabled = false,
  children,
  ...rest
}: ChoiceGroupProps<Value>): ReactElement {
  const ownName = useId();
  const labelId = `${ownName}label`;
  const [own, setOwn] = useState<string | undefined>(defaultValue);
  const group = useMemo(
    () => ({
      name: name ?? ownName,
      value: value ?? own,
      select: (next: string): void => {
        setOwn(next);
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a child of this group has the value
        onValueChange?.(next as Value);
      },
      disabled,
    }),
    [name, ownName, value, own, onValueChange, disabled],
  );
  const choices = (
    <div role="radiogroup" aria-labelledby={label ? labelId : undefined} {...rest}>
      <GroupContext value={group}>{children}</GroupContext>
    </div>
  );
  if (!label) return choices;
  return (
    <div className="nd-field">
      <span id={labelId} className="nd-field-label">
        {label}
      </span>
      {choices}
    </div>
  );
}

export function RadioGroup<Value extends string>({
  className,
  ...rest
}: ChoiceGroupProps<Value>): ReactElement {
  return <ChoiceGroup {...rest} className={cx('nd-radio-group', className)} />;
}

export interface RadioProps extends Omit<ComponentProps<'input'>, 'type' | 'name' | 'value' | 'checked'> {
  value: string;
  children: ReactNode;
}

export function Radio({ value, children, className, disabled, onChange, ...rest }: RadioProps): ReactElement {
  const group = useGroup('Radio');
  return (
    <label className={cx('nd-choice', className)}>
      <input
        {...rest}
        type="radio"
        className="nd-radio"
        name={group.name}
        value={value}
        checked={group.value === value}
        disabled={disabled ?? group.disabled}
        onChange={(event) => {
          onChange?.(event);
          group.select(value);
        }}
      />
      <span className="nd-choice-text">{children}</span>
    </label>
  );
}

export interface SegmentedProps<Value extends string> extends ChoiceGroupProps<Value> {
  /** Makes all parts equally wide and fills the line. */
  wide?: boolean;
}

/** One choice from two to five short words that are all visible. */
export function Segmented<Value extends string>({
  wide = false,
  className,
  ...rest
}: SegmentedProps<Value>): ReactElement {
  return <ChoiceGroup {...rest} className={cx('nd-segmented', className)} data-wide={wide || undefined} />;
}

export function Segment({
  value,
  children,
  className,
  disabled,
  onChange,
  ...rest
}: RadioProps): ReactElement {
  const group = useGroup('Segment');
  return (
    <label className={cx('nd-segment', className)}>
      <input
        {...rest}
        type="radio"
        name={group.name}
        value={value}
        checked={group.value === value}
        disabled={disabled ?? group.disabled}
        onChange={(event) => {
          onChange?.(event);
          group.select(value);
        }}
      />
      <span>{children}</span>
    </label>
  );
}
