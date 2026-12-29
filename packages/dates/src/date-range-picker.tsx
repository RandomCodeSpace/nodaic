'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { RangeDays, dateLimits, isOff, type DateLimits } from './calendar.tsx';
import { useFormReset, useToday, useValue } from './hooks.ts';
import { isRange, type DateRange, type IsoDate } from './iso.ts';
import { Popup } from './popup.tsx';
import type { DateShortcut } from './shortcuts.ts';
import { useTyped } from './use-typed.ts';
import { useDatesWords } from './words.tsx';
import type { ValueProps } from './value.ts';
import type { NativeProps } from '@nodaic/ui';

export type DateRangePickerProps = DateLimits &
  ValueProps<DateRange> &
  Omit<NativeProps<'div'>, 'defaultValue' | 'onChange' | 'children'> & {
    /** The name of the two fields, above them. This control has its own label, so do not put it in a `Field`. */
    label: Exclude<ReactNode, boolean | null | undefined>;
    hint?: ReactNode;
    /** What is wrong and how to correct it. */
    error?: ReactNode;
    /** Runs when the range has a start and an end, and with null when both fields are empty. */
    onValueChange?: (value: DateRange | null) => void;
    /** Ranges for one press, for example `defaultShortcuts`. */
    shortcuts?: readonly DateShortcut[];
    /** The names of the two values in a form. */
    startName?: string;
    endName?: string;
    disabled?: boolean;
    /** The user can read and copy the dates, but not change them. */
    readOnly?: boolean;
    required?: boolean;
    /** The `id` of the form, if the picker is not in it. */
    form?: string;
  };

const noShortcuts: readonly never[] = [];

interface Parts {
  start: IsoDate | null;
  end: IsoDate | null;
}

/** A start and an end that the user types or selects in a calendar. Both days are in the range. */
export const DateRangePicker = withRef(function DateRangePicker(
  {
    label,
    hint,
    error,
    value: given,
    defaultValue = null,
    onValueChange,
    shortcuts = noShortcuts,
    startName,
    endName,
    disabled = false,
    readOnly = false,
    required = false,
    form,
    min,
    max,
    unavailable,
    locale,
    today: givenToday,
    className,
    ...rest
  }: DateRangePickerProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLInputElement>(null);
  const second = useRef<HTMLInputElement>(null);
  const text = useDatesWords();
  const today = useToday(givenToday);
  const wide = useWide();
  const [open, setOpen] = useState(false);
  const [raw, setValue] = useValue<DateRange | null>(given, defaultValue, onValueChange);
  const value = isRange(raw) ? raw : null;
  /** What the user has while the range is not complete. */
  const [part, setPart] = useState<Parts | null>(null);
  const now = part ?? { start: value?.start ?? null, end: value?.end ?? null };

  const set = (next: Parts): void => {
    const { start, end } = next;
    if (start && end && start <= end) {
      setPart(null);
      setValue({ start, end });
    } else if (!start && !end) {
      setPart(null);
      setValue(null);
    } else setPart(next);
  };
  const limits = dateLimits({ min, max, unavailable, locale, today: givenToday });
  const start = useTyped(
    now.start,
    (day) => {
      set({ ...now, start: day });
    },
    limits,
    text,
  );
  const end = useTyped(
    now.end,
    (day) => {
      set({ ...now, end: day });
    },
    limits,
    text,
  );
  const forget = (): void => {
    start.forget();
    end.forget();
  };
  // A new value from the application replaces what the user has.
  const days = `${value?.start ?? ''} ${value?.end ?? ''}`;
  const [last, setLast] = useState(days);
  if (last !== days) {
    setLast(days);
    setPart(null);
    forget();
  }
  const locked = disabled || readOnly;
  if (open && locked) setOpen(false);

  // The browser stops a form with a wrong or half range, also while the user types.
  const wrong = start.day && end.day && start.day > end.day ? text.wrongOrder : undefined;
  const wrongOrder = now.start && now.end && now.start > now.end ? wrong : undefined;
  const some = start.field.value !== '' || end.field.value !== '';
  const fault = start.fault ?? end.fault ?? wrongOrder;
  useEffect(() => {
    first.current?.setCustomValidity(start.problem ?? '');
    second.current?.setCustomValidity(end.problem ?? wrong ?? '');
  }, [start.problem, end.problem, wrong]);
  useFormReset(first, () => {
    forget();
    setPart(null);
    if (given === undefined) setValue(isRange(defaultValue) ? defaultValue : null);
  });

  const notes = [
    { key: 'fault', className: 'nd-field-error nd', content: fault ?? error },
    { key: 'hint', className: 'nd-field-hint nd', content: hint },
  ].filter((note) => Boolean(note.content));
  const fields = [
    { key: 'start', name: startName, typed: start, ref: first },
    { key: 'end', name: endName, typed: end, ref: second },
  ] as const;

  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `legend` ignores the grid of the field
      role="group"
      aria-labelledby={`${id}label`}
      {...rest}
      ref={ref}
      className={cx('nd-field nd-date', className)}
    >
      <span id={`${id}label`} className="nd-field-label nd">
        {label}
      </span>
      <div ref={box} className="nd-date-box nd-date-two nd">
        {fields.map(({ key, name, typed, ref: target }) => (
          <span key={key} className="nd-date-part nd">
            <input
              ref={target}
              className="nd-input nd"
              autoComplete="off"
              aria-label={text[key]}
              aria-describedby={notes.map((note) => `${id}${note.key}`).join(' ') || undefined}
              aria-invalid={Boolean(typed.fault ?? wrongOrder ?? error) || undefined}
              placeholder={typed.field.placeholder}
              required={required || (some && typed.field.value === '')}
              form={form}
              disabled={disabled}
              readOnly={readOnly}
              value={typed.field.value}
              onChange={(event) => {
                typed.field.onChange(event.currentTarget.value);
              }}
              onBlur={typed.field.onFinish}
              onKeyDown={(event) => {
                if (event.key === 'Enter') typed.field.onFinish();
                if (event.key === 'ArrowDown' && event.altKey && !locked) setOpen(true);
              }}
            />
            {name ? (
              <input type="hidden" name={name} form={form} value={typed.day ?? ''} disabled={disabled} />
            ) : null}
          </span>
        ))}
        <Popup
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            // Half a range from the calendar is not a value.
            if (!next && now.start && !now.end) setPart(null);
          }}
          anchor={box}
          openLabel={text.openCalendar}
          label={text.calendar}
          disabled={locked}
        >
          <div className="nd-date-range nd">
            {shortcuts.length > 0 && today ? (
              <ul aria-label={text.shortcuts} className="nd-date-shortcuts nd">
                {shortcuts.map((shortcut) => {
                  const range = shortcut.range(today);
                  const from = limits.min && range.start < limits.min ? limits.min : range.start;
                  const to = limits.max && range.end > limits.max ? limits.max : range.end;
                  return (
                    <li key={shortcut.label}>
                      <button
                        type="button"
                        className="nd-date-shortcut nd"
                        disabled={!isRange(range) || from > to || isOff(from, limits) || isOff(to, limits)}
                        aria-pressed={now.start === from && now.end === to}
                        onClick={() => {
                          forget();
                          set({ start: from, end: to });
                          setOpen(false);
                        }}
                      >
                        {shortcut.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <RangeDays
              {...limits}
              months={wide ? 2 : 1}
              value={{ ...(now.start ? { start: now.start } : {}), ...(now.end ? { end: now.end } : {}) }}
              onSelect={(from, to) => {
                forget();
                set({ start: from, end: to ?? null });
                if (to) setOpen(false);
              }}
            />
          </div>
        </Popup>
      </div>
      {notes.map((note) => (
        <p
          key={note.key}
          id={`${id}${note.key}`}
          className={note.className}
          role={note.key === 'fault' ? 'alert' : undefined}
        >
          {note.content}
        </p>
      ))}
    </div>
  );
});

const twoMonths = '(min-width: 46rem)';

function onWidth(run: () => void): () => void {
  const query = matchMedia(twoMonths);
  query.addEventListener('change', run);
  return () => {
    query.removeEventListener('change', run);
  };
}

/** True if the window has room for two months. */
function useWide(): boolean {
  return useSyncExternalStore(
    onWidth,
    () => matchMedia(twoMonths).matches,
    () => false,
  );
}
