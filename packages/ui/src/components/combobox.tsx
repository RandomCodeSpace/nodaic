'use client';

import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import {
  createElement,
  useRef,
  useState,
  type ForwardedRef,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { OpenablePopup, ValuedInput } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { useFieldControl } from './field-context.ts';
import { ChevronDownIcon } from './icons.tsx';
import { usePopup, type Closing, type OpenReason } from './popup.ts';
import { useHidden } from './use-hidden.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { Spinner } from './spinner.tsx';
import { useFormValue } from './use-form-value.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useStarted } from './use-started.ts';
import { useWords } from './words.tsx';
import { usePortalContainer } from './theme.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface ComboboxOption<Value extends string = string> {
  value: Value;
  label: string;
  /** A second line below the label. The search reads it too. */
  detail?: string;
  disabled?: boolean;
}

interface ComboboxBase<Value extends string = string> extends Omit<
  NativeProps<'input'>,
  'value' | 'defaultValue' | 'type' | 'size' | 'children'
> {
  options: readonly ComboboxOption<Value>[];
  /**
   * Gets the text that the user types. The application then finds the options for it, and the
   * component shows all of them.
   */
  onSearch?: (text: string) => void;
  /** Shows that the application looks for options. */
  loading?: boolean;
  /** What the list says when no option fits. */
  empty?: ReactNode;
}

export type ComboboxProps<Value extends string = string> = ComboboxBase<Value> &
  ValuedInput<NoInfer<Value> | null> &
  OpenablePopup &
  Closing;

const listKeys = new Set(['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Home', 'End', 'PageDown', 'PageUp']);

/** Why it opens or closes, in the words of Base UI. */
const reasons: Partial<Record<string, OpenReason>> = {
  'trigger-press': 'press',
  'input-press': 'press',
  'list-navigation': 'press',
  'focus-out': 'focus',
  'input-change': 'type',
  'input-clear': 'type',
  'item-press': 'item',
  'outside-press': 'outside',
  // The user held the button of the mouse and let it go outside.
  'cancel-open': 'outside',
  'escape-key': 'escape',
};

/** The element has the attribute only while it is open, and not while it closes. */
function renderPopup(props: HTMLAttributes<HTMLElement>, { open }: { open: boolean }): ReactElement {
  return createElement('div', { ...props, 'data-nd-popup': open ? 'combobox' : undefined });
}

/** One choice from a long list, with a search. For a short list, use `Select`. */
export const Combobox = withRef(function Combobox<Value extends string = string>(
  {
    options,
    value,
    defaultValue,
    onValueChange,
    onSearch,
    loading = false,
    empty,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    name,
    form,
    required,
    disabled,
    readOnly,
    className,
    ...rest
  }: ComboboxProps<Value>,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  useScrollMark();
  const ids = useFieldControl(rest);
  const [direction, read] = useDirectionOf();
  const container = usePortalContainer();
  const { contains } = BaseCombobox.useFilter();
  const started = useStarted();
  const words = useWords();
  const find = (wanted: Value | null | undefined): ComboboxOption<Value> | null =>
    options.find((option) => option.value === wanted) ?? null;
  // These options stay here, because a new search can take them out of the list.
  const [first] = useState(() => find(defaultValue));
  const [chosen, setChosen] = useState<ComboboxOption<Value> | null>(null);
  const [last, setLast] = useState<ComboboxOption<Value> | null>(null);
  const given = find(value) ?? [chosen, last].find((option) => option?.value === value) ?? null;
  if (given && given !== last) setLast(given);
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  const [selected, setSelected] = useFormValue(
    input,
    value === undefined ? undefined : given,
    first,
    (next) => onValueChange?.(next?.value ?? null),
  );

  const { shown, change } = usePopup({ open, defaultOpen, onOpenChange });
  useHidden(() => {
    if (shown) change(false, 'hidden');
  });

  // Base UI writes a hidden input with a style attribute, so a server gets plain inputs.
  if (!started) {
    return (
      <span className={cx('nd-combobox', className)}>
        <input
          {...rest}
          {...ids}
          ref={joinedRef}
          type="text"
          className="nd-input nd"
          value={selected?.label ?? ''}
          disabled={disabled}
          readOnly
        />
        <ChevronDownIcon />
        {name ? (
          <input className="nd-part nd" type="hidden" name={name} form={form} value={selected?.value ?? ''} />
        ) : null}
      </span>
    );
  }

  return (
    <BaseCombobox.Root<ComboboxOption<Value>>
      items={options}
      value={selected}
      onValueChange={(next, details) => {
        // Escape must close the layer around a closed list, and not remove the choice.
        if (details.reason === 'escape-key') {
          details.cancel();
          details.allowPropagation();
          return;
        }
        setChosen(next);
        setSelected(next);
      }}
      onInputValueChange={(text, details) => {
        if (details.reason === 'escape-key') {
          details.cancel();
          details.allowPropagation();
        }
        // A choice also changes the text. Only what the user types is a search.
        if (details.reason === 'input-change' || details.reason === 'input-clear') onSearch?.(text);
      }}
      open={shown}
      onOpenChange={(next, { reason, trigger, event, cancel }) => {
        read(trigger);
        if (!change(next, reasons[reason] ?? 'other')) cancel();
        // With the focus outside of the popup, the key comes from the page.
        if (reason === 'escape-key') event.stopImmediatePropagation();
      }}
      onOpenChangeComplete={(next) => {
        if (!next) onClosed?.();
      }}
      filter={onSearch ? null : (option, query) => contains(`${option.label} ${option.detail ?? ''}`, query)}
      itemToStringLabel={(option) => option.label}
      itemToStringValue={(option) => option.value}
      isItemEqualToValue={(a, b) => a.value === b.value}
      name={name}
      form={form}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
    >
      <span className={cx('nd-combobox', className)}>
        <BaseCombobox.Input
          {...rest}
          {...ids}
          ref={joinedRef}
          onKeyDown={(event) => {
            rest.onKeyDown?.(event);
            // The keys of the open list are not for the page.
            if (shown && listKeys.has(event.key)) event.stopPropagation();
          }}
          className="nd-input nd"
        />
        <ChevronDownIcon />
      </span>
      <BaseCombobox.Portal container={container}>
        <BaseCombobox.Positioner
          className="nd-positioner nd"
          positionMethod="fixed"
          dir={direction}
          sideOffset={6}
          collisionPadding={8}
        >
          <BaseCombobox.Popup
            render={renderPopup}
            className="nd-popup nd-combobox-popup nd"
            aria-busy={loading || undefined}
          >
            <BaseCombobox.Status className="nd-combobox-status nd">
              {loading ? (
                <>
                  <Spinner />
                  <span className="nd-part nd">{words.loading}</span>
                </>
              ) : null}
            </BaseCombobox.Status>
            <BaseCombobox.Empty className="nd-combobox-empty nd">
              {loading ? null : (empty ?? words.noMatch)}
            </BaseCombobox.Empty>
            <BaseCombobox.List className="nd-combobox-list nd">
              {(option: ComboboxOption<Value>) => (
                <BaseCombobox.Item
                  key={option.value}
                  value={option}
                  disabled={option.disabled}
                  className="nd-option nd"
                >
                  <span className="nd-option-text nd">
                    {option.label}
                    {option.detail ? <span className="nd-option-detail nd">{option.detail}</span> : null}
                  </span>
                  {/* Without children, Base UI draws an emoji. The class draws the mark. */}
                  <BaseCombobox.ItemIndicator className="nd-check nd">{null}</BaseCombobox.ItemIndicator>
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  );
});
