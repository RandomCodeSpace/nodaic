'use client';

import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type ChangeEvent,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldControl } from './field-context.ts';
import { useNativePopups } from './native-popup.ts';
import { useFormReset } from './use-form-reset.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface SelectOption<Value extends string = string> {
  value: Value;
  label: string;
  /** A second line in the open list, for example a price. The list of a phone or of Firefox shows it behind the label. */
  detail?: string;
  disabled?: boolean;
  /** Not in the list, but the closed select shows its label if it is the value, for example "Select a plan". */
  hidden?: boolean;
}

interface SelectBase<Value extends string = string> extends Omit<
  NativeProps<'select'>,
  'value' | 'defaultValue' | 'multiple' | 'size'
> {
  /** The choices. `'line'` draws a line between two groups. */
  options: readonly (SelectOption<Value> | 'line')[];
  /**
   * Fills its place. Without it, the select is as wide as its longest option, from 10 to 20 rem. In a `Field` and on a
   * phone, it always fills its place.
   */
  wide?: boolean;
}

export type SelectProps<Value extends string = string> = SelectBase<Value> & Valued<NoInfer<Value>>;

/**
 * One choice from a short list. It is the `select` element of the browser, so it is fast, a form
 * reads it, and a phone shows its own picker. Chromium and Safari draw the list in the look. Other
 * browsers draw the list of the system.
 */
export const Select = withRef(function Select<Value extends string = string>(
  { options, wide = false, onChange, onValueChange, className, ...rest }: SelectProps<Value>,
  ref: ForwardedRef<HTMLSelectElement>,
): ReactElement {
  // The list of the system has no second line, so the detail goes behind the label.
  const plain = useSyncExternalStore(never, drawsPlainList, () => false);
  // An old browser removes a line from server HTML, and then React finds a difference.
  const started = useStarted();
  const select = useRef<HTMLSelectElement>(null);
  const joinedRef = useJoinedRef(select, ref);
  useFormReset(select);
  useNativePopups();
  // When the list closes, the focus goes from an option back to the field. A window around it hears that the focus left
  // something that is gone, and takes it to itself. But a move in this element is no matter for the window. React hears it too
  // late.
  useEffect(() => {
    const element = select.current;
    const keep = (event: FocusEvent): void => {
      if (
        event.target !== element &&
        event.relatedTarget instanceof Node &&
        element?.contains(event.relatedTarget)
      )
        event.stopPropagation();
    };
    element?.addEventListener('focusout', keep);
    return () => element?.removeEventListener('focusout', keep);
  }, []);
  /** The browser shows the line of the focus also after a press, because the focus goes through the list. */
  const press = (pressed: boolean): void => {
    select.current?.toggleAttribute('data-pressed', pressed);
  };
  const change = (event: ChangeEvent<HTMLSelectElement>): void => {
    onChange?.(event);
    const next = options.find((option) => option !== 'line' && option.value === event.currentTarget.value);
    if (next && next !== 'line') onValueChange?.(next.value);
  };
  return (
    <select
      {...rest}
      ref={joinedRef}
      {...useFieldControl(rest)}
      onChange={change}
      onPointerDown={(event) => {
        rest.onPointerDown?.(event);
        press(true);
      }}
      onKeyDown={(event) => {
        rest.onKeyDown?.(event);
        press(false);
      }}
      onBlur={(event) => {
        rest.onBlur?.(event);
        // The options are in it, so the focus can go to one of them.
        if (!event.currentTarget.contains(event.relatedTarget)) press(false);
      }}
      className={cx('nd-input nd-select', className)}
      data-wide={wide ? '' : undefined}
      data-words={wide ? undefined : longestOf(options)}
    >
      {options.map((option, index) =>
        option === 'line' && !started ? null : renderOption(option, index, plain),
      )}
    </select>
  );
});

/** The labels that can be the widest one, each in a line. The number of letters says it only nearly. */
function longestOf(options: SelectBase['options']): string {
  return options
    .flatMap((option) => (option === 'line' ? [] : [option.label]))
    .toSorted((first, second) => second.length - first.length)
    .slice(0, 4)
    .join('\n');
}

const never = (): (() => void) => () => undefined;

function drawsPlainList(): boolean {
  return !CSS.supports('appearance', 'base-select');
}

function renderOption(option: SelectOption | 'line', index: number, plain: boolean): ReactNode {
  // A line has no identity of its own. Its place in the list is the key.
  if (option === 'line') return <hr key={`line-${String(index)}`} />;
  return (
    // Safari ignores `hidden` here, so the option is also off.
    <option
      key={option.value}
      value={option.value}
      disabled={option.disabled || option.hidden}
      hidden={option.hidden}
      data-detail={option.detail}
    >
      {plain && option.detail ? `${option.label} – ${option.detail}` : option.label}
    </option>
  );
}
