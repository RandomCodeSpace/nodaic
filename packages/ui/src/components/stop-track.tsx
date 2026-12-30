'use client';

import {
  useContext,
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Button } from './button.tsx';
import type { Name, Off, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { LayerContext } from './menu-layer.ts';
import type { NativeProps } from './native-props.ts';
import { useFormValue } from './use-form-value.ts';
import { withRef } from './with-ref.ts';

export type Stop<Value extends string = string, Label extends string = string> = {
  value: Value;
  /** The name. It shows below the track, for the chosen stop and for the one at the pointer or the focus. */
  label: Name<Label>;
} & Off;

/** A small button at the end of the title line. */
export interface StopTrackAction<Label extends string = string> {
  label: Name<Label>;
  onClick: () => void;
  disabled?: boolean;
}

interface StopTrackBase<
  Value extends string,
  Label extends string,
  Heading extends ReactNode,
  Own extends string,
> extends Omit<NativeProps<'div'>, 'children' | 'defaultValue' | 'onChange' | 'role'> {
  /** The title above the track. */
  label: Title<Heading>;
  /** Two to seven stops, from the lowest one to the highest one. */
  options: readonly Stop<Value, Label>[];
  /** Quiet words for the two ends, for example "Faster" and "More thorough". The name of a stop is between them. */
  ends?: readonly [first: string, last: string];
  /**
   * `pointed` shows a name only for the stop at the pointer or the focus, if something else already says the chosen one, for
   * example the button that opens the menu. Use it with `ends`, or the line below the track is empty.
   */
  names?: 'always' | 'pointed';
  /** For example "Default", which goes back to the normal stop. */
  action?: StopTrackAction<Own>;
  /** The name of the value in a form. */
  name?: string;
}

export type StopTrackProps<
  Value extends string = string,
  Label extends string = string,
  Heading extends ReactNode = ReactNode,
  Own extends string = string,
> = StopTrackBase<Value, Label, Heading, Own> &
  (
    | {
        value?: never;
        defaultValue?: NoInfer<Value> | undefined;
        onValueChange?: (value: NoInfer<Value>) => void;
      }
    | {
        value: NoInfer<Value> | undefined;
        defaultValue?: never;
        /**
         * It can return a promise, for example while a server keeps the value. Until the last promise ends, the track shows
         * what the user chose, and then `value` again.
         */
        onValueChange: (value: NoInfer<Value>) => unknown;
      }
  );

/**
 * One choice from a few that have an order, for example from "Low" to "Highest". In a menu, the up and down keys leave
 * the track, and a choice keeps the menu open.
 */
export const StopTrack = withRef(function StopTrack<
  Value extends string,
  Label extends string,
  Heading extends ReactNode,
  Own extends string,
>(
  {
    label,
    options,
    action,
    ends,
    names = 'always',
    name,
    value,
    defaultValue,
    onValueChange,
    className,
    ...rest
  }: StopTrackProps<Value, Label, Heading, Own>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const inMenu = useContext(LayerContext) !== null;
  const first = useRef<HTMLInputElement>(null);
  // The choice of the user while the application keeps it.
  const [kept, setKept] = useState<{ value: Value } | null>(null);
  const last = useRef(0);
  const [given, change] = useFormValue<Value | undefined>(first, value, defaultValue, (next) => {
    if (next === undefined) return;
    last.current += 1;
    const own = last.current;
    const answer = onValueChange?.(next);
    if (!(answer instanceof Promise)) {
      setKept(null);
      return;
    }
    setKept({ value: next });
    const end = (): void => {
      if (own === last.current) setKept(null);
    };
    // The application must tell the user about a fault. Here, the value goes back.
    answer.then(end, end);
  });
  const held = kept === null ? given : kept.value;
  const [pointed, setPointed] = useState<Value | null>(null);
  const [focused, setFocused] = useState<Value | null>(null);
  const chosen = options.findIndex((option) => option.value === held);
  const has = (wanted: Value | null): boolean => options.some((option) => option.value === wanted);
  const shown = has(pointed) ? pointed : has(focused) ? focused : names === 'pointed' ? null : held;

  /** Why a stop is off. The person sees it all the time, because a finger does not point. */
  const reasons = new Map<string, { at: number; labels: string[] }>();
  for (const [at, { label: own, disabled, reason }] of options.entries()) {
    if (!disabled || !reason) continue;
    const same = reasons.get(reason);
    if (same) same.labels.push(own);
    else reasons.set(reason, { at, labels: [own] });
  }

  const choose = (option: Stop<Value, Label>): void => {
    if (option.disabled !== true && option.value !== held) change(option.value);
  };
  // The browser jumps over a radio button that is off, and then a screen reader does not say why. It also does not know the
  // direction of the text everywhere.
  const keys = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const inputs = [...event.currentTarget.querySelectorAll('input')];
    const now = inputs.findIndex((input) => input === event.target);
    const steps: Partial<Record<string, number>> = {
      ArrowRight: now + (rtl ? -1 : 1),
      ArrowLeft: now + (rtl ? 1 : -1),
      ArrowDown: now + 1,
      ArrowUp: now - 1,
      Home: 0,
      End: inputs.length - 1,
    };
    const next = steps[event.key];
    if (next === undefined || now < 0) return;
    event.preventDefault();
    const option = options[next];
    if (!option) return;
    inputs[next]?.focus({ preventScroll: true });
    choose(option);
  };

  return (
    <div
      {...rest}
      ref={ref}
      className={cx(inMenu ? 'nd-stop-track nd-menu-content' : 'nd-stop-track', className)}
    >
      <div className="nd-stop-track-head nd">
        <span id={`${id}title`} className="nd-stop-track-title nd">
          {label}
        </span>
        {action?.label ? (
          <Button
            variant="quiet"
            tone="neutral"
            size="tiny"
            role={inMenu ? 'menuitem' : undefined}
            disabled={action.disabled}
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        ) : null}
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it has one of two roles */}
      <div
        // A menu has groups, and its choices have a role of their own.
        role={inMenu ? 'group' : 'radiogroup'}
        aria-labelledby={`${id}title`}
        className="nd-stop-track-line nd"
        onKeyDown={keys}
        onPointerLeave={() => setPointed(null)}
      >
        {options.map((option, index) => (
          <span
            key={option.value}
            className="nd-stop-track-stop nd"
            data-filled={index <= chosen || undefined}
            data-chosen={index === chosen || undefined}
            data-off={option.disabled || undefined}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') setPointed(option.value);
            }}
          >
            <span className="nd-stop-track-mark nd" />
            <input
              ref={index === 0 ? first : undefined}
              type="radio"
              role={inMenu ? 'menuitemradio' : undefined}
              className="nd-stop-track-input nd"
              name={name ?? id}
              value={option.value}
              checked={index === chosen}
              aria-label={option.label}
              // It keeps the focus, so that a screen reader says why it is off.
              aria-disabled={option.disabled || undefined}
              aria-describedby={
                option.disabled && option.reason
                  ? `${id}${String(reasons.get(option.reason)?.at ?? index)}`
                  : undefined
              }
              onClick={(event) => {
                // Safari gives no focus to a radio button after a press.
                setFocused(option.value);
                if (option.disabled) event.preventDefault();
              }}
              onChange={() => choose(option)}
              onFocus={() => setFocused(option.value)}
              onBlur={() => setFocused(null)}
            />
          </span>
        ))}
      </div>
      {/* All names have the same place, so the height is always the height of the longest one. */}
      <div className="nd-stop-track-names nd" data-ends={ends ? '' : undefined} aria-hidden="true">
        {ends ? <span className="nd-stop-track-end nd">{ends[0]}</span> : null}
        {options.map((option) => (
          <span
            key={option.value}
            className="nd-stop-track-name nd"
            data-shown={option.value === shown || undefined}
            data-off={option.disabled || undefined}
          >
            {option.label}
          </span>
        ))}
        {ends ? <span className="nd-stop-track-end nd">{ends[1]}</span> : null}
      </div>
      {[...reasons].map(([reason, { at, labels }]) => (
        <div key={reason} className="nd-stop-track-reason nd" aria-hidden="true">
          {labels.join(', ')}:{' '}
          <span id={`${id}${String(at)}`} className="nd-part nd">
            {reason}
          </span>
        </div>
      ))}
    </div>
  );
});
