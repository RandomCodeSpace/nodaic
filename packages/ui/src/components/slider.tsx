'use client';

import {
  useEffect,
  useRef,
  type ForwardedRef,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { onPage } from './page-events.ts';
import { isRtl } from './direction.ts';
import type { ValuedInput } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldControl } from './field-context.ts';
import { clamp, toStep } from './step.ts';
import { useFieldGroup } from './use-field-group.ts';
import { useFormValue } from './use-form-value.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export interface SliderMark {
  value: number;
  label?: ReactNode;
}

interface Scale {
  min?: number;
  max?: number;
  step?: number;
  marks?: readonly SliderMark[];
  /** The value in words, for example "40 %". A screen reader says it. */
  valueText?: (value: number) => string;
  /** Shows the value at the end of the line. */
  showValue?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
}

interface SliderBase
  extends
    Scale,
    Omit<
      NativeProps<'input'>,
      'type' | 'value' | 'defaultValue' | 'min' | 'max' | 'step' | 'disabled' | 'readOnly' | 'required'
    > {
  /** Without it, the slider starts at `min`. */
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** Runs when the user releases the slider. Use it for slow work, for example a request. */
  onValueCommit?: (value: number) => void;
}

export type SliderProps = SliderBase & ValuedInput<number>;

/** A number where the approximate place is more important than the exact value. */
export const Slider = withRef(function Slider(
  {
    value,
    defaultValue,
    onValueChange,
    onValueCommit,
    min = 0,
    max = 100,
    step = 1,
    marks,
    valueText,
    showValue = false,
    disabled = false,
    readOnly = false,
    className,
    onChange,
    ...rest
  }: SliderProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  const [held, setCurrent] = useFormValue(input, value, defaultValue ?? min, onValueChange);
  const current = toStep(held, min, max, step);
  useCommit(input, () => onValueCommit?.(current));
  return (
    <div className={cx('nd-slider', className)}>
      <div className="nd-slider-body nd" data-labels={hasLabels(marks) || undefined}>
        <Line min={min} max={max} from={min} to={current} marks={marks} />
        <input
          {...rest}
          ref={joinedRef}
          {...useFieldControl(rest)}
          type="range"
          className="nd-slider-input nd"
          min={min}
          max={max}
          step={step}
          value={current}
          disabled={disabled}
          aria-readonly={readOnly || undefined}
          aria-valuetext={valueText?.(current)}
          onChange={(event) => {
            onChange?.(event);
            if (!readOnly) setCurrent(event.currentTarget.valueAsNumber);
          }}
        />
      </div>
      {showValue ? (
        <ValueText>
          <bdi className="nd-part nd">{valueText?.(current) ?? current}</bdi>
        </ValueText>
      ) : null}
    </div>
  );
});

export type SliderRange = readonly [low: number, high: number];

interface RangeSliderBase
  extends Scale, Omit<NativeProps<'div'>, 'defaultValue' | 'onChange' | 'children' | 'role'> {
  /** Without it, the range is complete. Each end goes to the nearest step. */
  defaultValue?: SliderRange;
  onValueChange?: (value: SliderRange) => void;
  /** Runs when the user releases the slider. Use it for slow work, for example a request. */
  onValueCommit?: (value: SliderRange) => void;
  /** A form gets two values with this name, first the low one. */
  name?: string;
  /** The names of the two ends. */
  lowLabel?: string;
  highLabel?: string;
}

export type RangeSliderProps = RangeSliderBase & ValuedInput<SliderRange>;

/** Two numbers on one line, for example the lowest and the highest price. */
export const RangeSlider = withRef(function RangeSlider(
  {
    value,
    defaultValue,
    onValueChange,
    onValueCommit,
    min = 0,
    max = 100,
    step = 1,
    marks,
    valueText,
    showValue = false,
    disabled = false,
    readOnly = false,
    name,
    lowLabel,
    highLabel,
    className,
    id,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    'aria-invalid': invalid,
    ...rest
  }: RangeSliderProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const body = useRef<HTMLDivElement>(null);
  const low = useRef<HTMLInputElement>(null);
  const high = useRef<HTMLInputElement>(null);
  const dragged = useRef<0 | 1 | null>(null);
  const field = useFieldGroup({
    id,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    'aria-invalid': invalid,
  });
  const [held, setCurrent] = useFormValue<SliderRange>(low, value, defaultValue ?? [min, max], onValueChange);
  const current: SliderRange = [toStep(held[0], min, max, step), toStep(held[1], min, max, step)];
  const commit = (): void => onValueCommit?.(current);
  useCommit(body, commit);
  const locked = disabled || readOnly;

  const move = (end: 0 | 1, to: number): void => {
    if (locked) return;
    const next: SliderRange =
      end === 0 ? [Math.min(to, current[1]), current[1]] : [current[0], Math.max(to, current[0])];
    if (next[end] !== current[end]) setCurrent(next);
  };
  // One input covers the other, so the pointer cannot reach both. This part finds the nearest end.
  const valueAt = (event: PointerEvent<HTMLElement>): number => {
    const line = event.currentTarget.firstElementChild?.getBoundingClientRect();
    if (!line?.width) return min;
    const left = clamp((event.clientX - line.left) / line.width, 0, 1);
    const part = isRtl(event.currentTarget) ? 1 - left : left;
    return toStep(min + part * (max - min), min, max, step);
  };
  const press = (event: PointerEvent<HTMLElement>): void => {
    // A `fieldset` around the slider can also turn it off.
    if (locked || event.button !== 0 || low.current?.matches(':disabled')) return;
    const to = valueAt(event);
    const [from, until] = current;
    const nearLow = Math.abs(to - from) - Math.abs(to - until);
    const end = nearLow < 0 || (nearLow === 0 && to < from) ? 0 : 1;
    dragged.current = end;
    event.currentTarget.setPointerCapture(event.pointerId);
    (end === 0 ? low : high).current?.focus({ preventScroll: true });
    move(end, to);
  };
  const release = (): void => {
    if (dragged.current === null) return;
    dragged.current = null;
    commit();
  };

  const inputs = ([0, 1] as const).map((end) => (
    <input
      key={end}
      ref={end === 0 ? low : high}
      id={end === 0 ? field.controlId : undefined}
      type="range"
      className="nd-slider-input nd"
      name={name}
      min={min}
      max={max}
      step={step}
      value={current[end]}
      disabled={disabled}
      aria-label={end === 0 ? (lowLabel ?? words.from) : (highLabel ?? words.to)}
      aria-invalid={field.invalid}
      aria-readonly={readOnly || undefined}
      aria-valuetext={valueText?.(current[end])}
      onChange={(event) => {
        move(end, event.currentTarget.valueAsNumber);
      }}
    />
  ));
  return (
    <div
      {...rest}
      {...field.names}
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` has a `legend` for its name
      role="group"
      className={cx('nd-slider', className)}
    >
      <div
        ref={body}
        role="presentation"
        className="nd-slider-body nd"
        data-range
        data-labels={hasLabels(marks) || undefined}
        onPointerDown={press}
        onPointerMove={(event) => {
          if (dragged.current !== null) move(dragged.current, valueAt(event));
        }}
        onPointerUp={release}
        onPointerCancel={release}
        // The browser must not take the focus away from the end that `press` selected.
        onMouseDown={(event) => {
          event.preventDefault();
        }}
      >
        <Line min={min} max={max} from={current[0]} to={current[1]} marks={marks} />
        {inputs}
      </div>
      {showValue ? (
        <ValueText>
          <span className="nd-part nd">
            <bdi className="nd-part nd">{valueText?.(current[0]) ?? current[0]}</bdi> –{' '}
            <bdi className="nd-part nd">{valueText?.(current[1]) ?? current[1]}</bdi>
          </span>
        </ValueText>
      ) : null}
    </div>
  );
});

/** React has no event for the end of a change. Its `onChange` is the `input` event of the browser. */
function useCommit(target: RefObject<HTMLElement | null>, commit: () => void): void {
  useEffect(() => {
    return onPage(
      'change',
      (event) => {
        if (event.target instanceof Node && target.current?.contains(event.target)) commit();
      },
      'end',
    );
  });
}

function hasLabels(marks: readonly SliderMark[] = []): boolean {
  return marks.some((mark) => mark.label !== undefined);
}

/** The value is also in the input, so a screen reader does not need this text. */
function ValueText({ children }: { children: ReactNode }): ReactElement {
  return (
    <span className="nd-slider-value nd" aria-hidden="true">
      {children}
    </span>
  );
}

interface LineProps {
  min: number;
  max: number;
  from: number;
  to: number;
  marks: readonly SliderMark[] | undefined;
}

/** What is below the thumbs. The places are set after the page starts, not in the server HTML. */
function Line({ min, max, from, to, marks }: LineProps): ReactElement {
  const part = (value: number): string => String(max > min ? clamp((value - min) / (max - min), 0, 1) : 0);
  return (
    <div className="nd-slider-line nd" aria-hidden="true">
      <span
        className="nd-slider-fill nd"
        data-first={from <= min || undefined}
        ref={(element) => {
          element?.style.setProperty('--nd-from', part(from));
          element?.style.setProperty('--nd-to', part(to));
        }}
      />
      {marks?.map(({ value, label }) => (
        <span
          key={value}
          className="nd-slider-mark nd"
          data-on={(value >= from && value <= to) || undefined}
          data-end={value <= min ? 'start' : value >= max ? 'end' : undefined}
          ref={(element) => {
            element?.style.setProperty('--nd-at', part(value));
          }}
        >
          {label === undefined ? null : <span className="nd-slider-label nd">{label}</span>}
        </span>
      ))}
    </div>
  );
}
