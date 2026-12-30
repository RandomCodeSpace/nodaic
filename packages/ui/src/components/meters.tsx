'use client';

import {
  useRef,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type RefCallback,
  type RefObject,
} from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';
import type { Name } from './closed-types.ts';
import { countText } from './count-text.ts';
import { cx } from './cx.ts';
import { MeterMark } from './meter-mark.tsx';
import type { NativeProps } from './native-props.ts';
import { toneOf, tones, type Tone } from './tone.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { lessMotion } from './less-motion.ts';
import { withRef } from './with-ref.ts';

/** A meter has a name with all its values, or it is only decoration because words beside it say the same. */
type Named<Label extends string> =
  | {
      /** What the meter shows. A screen reader says it, and then the values. */
      label: Name<Label>;
      decorative?: false;
      /** The values in words, in place of the English words of the meter. */
      valueText?: string;
    }
  | {
      /** Words beside the meter say the same. A screen reader passes over it. */
      decorative: true;
      label?: never;
      valueText?: never;
    };

type FrameProps<Label extends string> = Omit<NativeProps<'span'>, 'children' | 'role' | 'aria-label'> &
  Named<Label>;

export interface MeterState<Value extends string = string> {
  value: Value;
  /** The word for this state in the name of the meter. */
  label: string;
  /** Without a tone, the state has the data color of its place in the list. */
  tone?: Tone;
}

interface ItemsProps<Value extends string> {
  /** The states in their fixed order. */
  states: readonly MeterState<Value>[];
  /** The state of each item. */
  items: readonly NoInfer<Value>[];
}

export type SegmentMeterProps<
  Value extends string = string,
  Label extends string = string,
> = FrameProps<Label> & ItemsProps<Value>;

export type GroupMeterProps<
  Value extends string = string,
  Label extends string = string,
> = FrameProps<Label> & ItemsProps<Value>;

/** More items than this do not get a part each. */
const segments = 12;
const bars = 16;
/** The number of data colors. */
const series = 8;

/** The color of a part: a tone, or the data color of its place. */
function paint(tone: Tone | undefined, at: number): { 'data-tone'?: Tone; 'data-series'?: number } {
  if (tone !== undefined && tones.includes(tone)) return { 'data-tone': tone };
  return { 'data-series': (at % series) + 1 };
}

/** An amount that is not a number, or less than nothing, draws as nothing. */
function amount(value: number): number {
  return value > 0 && value < Infinity ? value : 0;
}

function percent(share: number): string {
  return `${String(share * 100)}%`;
}

/** The place of a state in the list. A state that does not exist comes last. */
function placeOf(states: readonly MeterState[], value: string): number {
  const at = states.findIndex((state) => state.value === value);
  return at === -1 ? states.length : at;
}

/** Each state that has items, and how many. */
function counted(
  states: readonly MeterState[],
  items: readonly string[],
): { state: MeterState; at: number; count: number }[] {
  const counts = states.map(() => 0);
  for (const item of items) {
    const at = placeOf(states, item);
    const count = counts[at];
    if (count !== undefined) counts[at] = count + 1;
  }
  return states.flatMap((state, at) => {
    const count = counts[at] ?? 0;
    return count > 0 ? [{ state, at, count }] : [];
  });
}

function words(states: readonly { state: MeterState; count: number }[]): string {
  return states.map(({ state, count }) => `${countText(count)} ${state.label}`).join(', ');
}

function Part({
  tone,
  width,
  ...rest
}: {
  tone: { 'data-tone'?: Tone; 'data-series'?: number; 'data-shade'?: number };
  width?: number;
  'data-empty'?: true | undefined;
  'data-used'?: true;
  'data-forecast'?: true;
}): ReactElement {
  return (
    // The width is an SVG attribute. A strict content policy blocks a style attribute, but not this.
    <svg
      {...rest}
      {...tone}
      className="nd-meter-part nd"
      aria-hidden="true"
      focusable="false"
      width={width === undefined ? undefined : percent(width)}
      height="100%"
    />
  );
}

/** The element of a meter, with its name. */
function frame(
  {
    label,
    decorative,
    valueText,
    className,
    ...rest
  }: Omit<NativeProps<'span'>, 'aria-label'> & { label?: string; decorative?: boolean; valueText?: string },
  ref: ForwardedRef<HTMLSpanElement> | RefCallback<HTMLSpanElement>,
  kind: string,
  summary: string,
  parts: ReactNode,
): ReactElement {
  const text = valueText ?? summary;
  const named =
    decorative || !label
      ? { 'aria-hidden': true }
      : { role: 'img', 'aria-label': text ? `${label}: ${text}` : label };
  return (
    <span {...rest} {...named} ref={ref} className={cx(kind, className)}>
      {parts}
    </span>
  );
}

/** One small segment for each item, in the order of the items. With more than 12 items, one for each state. */
export const SegmentMeter = withRef(function SegmentMeter<Value extends string, Label extends string>(
  { states, items, ...rest }: SegmentMeterProps<Value, Label>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const found = counted(states, items);
  const shown =
    items.length > segments ? found.map(({ at }) => at) : items.map((item) => placeOf(states, item));
  return frame(
    rest,
    ref,
    'nd-segment-meter',
    words(found),
    shown.map((at, index) => (
      // oxlint-disable-next-line react/no-array-index-key -- a part is its place in the bar
      <Part key={index} tone={paint(states[at] ? states[at].tone : 'neutral', at)} />
    )),
  );
});

/**
 * A bar with the items of a group, sorted by state. With more than 16 items, one part for each state is as wide as its
 * number of items.
 */
export const GroupMeter = withRef(function GroupMeter<Value extends string, Label extends string>(
  { states, items, ...rest }: GroupMeterProps<Value, Label>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const found = counted(states, items);
  const many = items.length > bars;
  const total = found.reduce((sum, { count }) => sum + count, 0);
  const shown = many
    ? found.map(({ at, count }) => ({ at, share: count / total }))
    : items
        .map((item) => placeOf(states, item))
        .toSorted((first, second) => first - second)
        .map((at) => ({ at, share: 1 / items.length }));
  const glide = useGlide(shown.map(({ share }) => share));
  return frame(
    {
      ...rest,
      ...(many ? undefined : { 'data-equal': true }),
      ...(shown.length > 0 ? undefined : { 'data-empty': true }),
    },
    useJoinedRef(glide, ref),
    'nd-group-meter',
    words(found),
    shown.map(({ at, share }, index) => (
      <Part
        // oxlint-disable-next-line react/no-array-index-key -- a part is its place in the bar
        key={index}
        tone={paint(states[at] ? states[at].tone : 'neutral', at)}
        {...(many ? { width: share } : undefined)}
      />
    )),
  );
});

/** The color of a part: a tone, or none for the part that nobody uses. Without both, it has its data color. */
type PartColor = { tone?: Tone; free?: never } | { free?: boolean; tone?: never };

export type SharePart = {
  label: string;
  value: number;
  /** The value in words, for example "40 GB". */
  valueText?: string;
} & PartColor;

/** The color of one part in a bar and in the words for it. */
function colorOf(part: PartColor, at: number, hue: Tone | undefined): object {
  if (part.free) return { 'data-free': '' };
  if (part.tone === undefined && hue !== undefined && tones.includes(hue))
    return { 'data-tone': hue, 'data-shade': (at % 5) + 1 };
  return paint(part.tone, at);
}

/** A list of a known length must have 2 to 5 entries. */
type Few<Parts extends readonly unknown[]> = number extends Parts['length']
  ? unknown
  : Parts['length'] extends 2 | 3 | 4 | 5
    ? unknown
    : 'A share meter has 2 to 5 parts';

export type ShareMeterProps<
  Parts extends readonly SharePart[] = readonly SharePart[],
  Label extends string = string,
> = FrameProps<Label> & {
  /** 2 to 5 parts. Each is as wide as its share of their sum. */
  parts: Parts & Few<Parts>;
  /** Draws the parts in shades of one color. Without it, each part has its data color. */
  tone?: Tone;
  /** A limit, in the unit of the parts. A mark shows it. */
  limit?: number;
  /** The word below the mark of the `limit`, for example "Limit". */
  limitText?: string;
};

/** How a whole divides into parts. */
export const ShareMeter = withRef(function ShareMeter<
  const Parts extends readonly SharePart[],
  Label extends string,
>(
  { parts, tone, limit, limitText, ...rest }: ShareMeterProps<Parts, Label>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const list: readonly SharePart[] = parts;
  const total = list.reduce((sum, part) => sum + amount(part.value), 0);
  const shares = list.map((part) => (total > 0 ? amount(part.value) / total : 0));
  const place = limit === undefined || total === 0 ? undefined : Math.min(1, amount(limit) / total);
  const glide = useGlide(shares);
  return frame(
    { ...rest, ...(total > 0 ? undefined : { 'data-empty': true }) },
    useJoinedRef(glide, ref),
    'nd-share-meter',
    [
      ...list.map((part) => `${part.label} ${part.valueText ?? countText(part.value)}`),
      ...(limitText && limit !== undefined ? [`${limitText} ${countText(limit)}`] : []),
    ].join(', '),
    <>
      <span className="nd-share-track nd">
        {shares.map((share, at) => (
          <Part
            // oxlint-disable-next-line react/no-array-index-key -- a part is its place in the bar
            key={at}
            tone={colorOf(list[at] ?? {}, at, tone)}
            width={share}
            data-empty={share === 0 || undefined}
          />
        ))}
      </span>
      {place === undefined ? null : <MeterMark place={place} text={limitText} />}
    </>,
  );
});

export type ForecastMeterProps<Label extends string = string> = FrameProps<Label> & {
  /** What is used now. */
  used: number;
  /** What will be used at the end. */
  forecast: number;
  /** What an even use would have by now. A mark shows it. */
  expected?: number;
  /** The word below the mark, for example "Today". */
  expectedText?: string;
  /** A value above it draws as this. */
  max?: number;
  tone?: Tone;
};

/** An amount that is used, what it will be, and what was expected by now. */
export const ForecastMeter = withRef(function ForecastMeter<Label extends string>(
  { used, forecast, expected, expectedText, max = 100, tone = 'info', ...rest }: ForecastMeterProps<Label>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const share = (value: number): number => (max > 0 ? Math.min(1, amount(value) / max) : 0);
  const paints = { 'data-tone': toneOf(tone, 'info') };
  const glide = useGlide(
    [share(forecast), share(used)],
    expected === undefined ? undefined : share(expected),
  );
  return frame(
    rest,
    useJoinedRef(glide, ref),
    'nd-forecast-meter',
    `${countText(used)} of ${countText(max)} used, forecast ${countText(forecast)}` +
      (expected === undefined ? '' : `, expected by now ${countText(expected)}`),
    <>
      <span className="nd-forecast-track nd" data-over={forecast > max || used > max ? '' : undefined}>
        <Part tone={paints} width={share(forecast)} data-forecast />
        <Part tone={paints} width={share(used)} data-used />
      </span>
      {expected === undefined ? null : <MeterMark place={share(expected)} text={expectedText} />}
    </>,
  );
});

export type DiffMeterProps<Label extends string = string> = FrameProps<Label> & {
  added: number;
  removed: number;
};

/** A small bar of what was added and what was removed. */
export const DiffMeter = withRef(function DiffMeter<Label extends string>(
  { added, removed, ...rest }: DiffMeterProps<Label>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const total = amount(added) + amount(removed);
  const shares = [added, removed].map((value) => (total > 0 ? amount(value) / total : 0));
  const glide = useGlide(shares);
  return frame(
    { ...rest, ...(total > 0 ? undefined : { 'data-empty': true }) },
    useJoinedRef(glide, ref),
    'nd-diff-meter',
    `${countText(added)} added, ${countText(removed)} removed`,
    shares.map((share, at) => (
      <Part
        // oxlint-disable-next-line react/no-array-index-key -- a part is its place in the bar
        key={at}
        tone={{ 'data-tone': at === 0 ? 'success' : 'danger' }}
        width={share}
        data-empty={share === 0 || undefined}
      />
    )),
  );
});

/**
 * Shows a change of the widths with a movement. The widths change at once, and each part then moves from its old place
 * to the new one with a transform, so the page does not get a new layout in each step. `pin` is the place of a mark.
 */
function useGlide(widths: readonly number[], pin?: number): RefObject<HTMLSpanElement | null> {
  const box = useRef<HTMLSpanElement>(null);
  const before = useRef({ widths, pin });
  useLayoutEffect(() => {
    const old = before.current;
    before.current = { widths, pin };
    const element = box.current;
    const same = old.pin === pin && old.widths.join() === widths.join();
    if (!element || same || lessMotion(element)) return;
    const full = element.clientWidth;
    // A place counts from the start of the line.
    const back = getComputedStyle(element).direction === 'rtl' ? -1 : 1;
    const origin = back === 1 ? 'left' : 'right';
    const move = (part: Element | null | undefined, x: number, scale: number): void => {
      part?.animate(
        [
          {
            transformOrigin: origin,
            transform: `translateX(${String(x * back * full)}px) scaleX(${String(scale)})`,
          },
          { transformOrigin: origin, transform: 'none' },
        ],
        { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
    };
    const parts = element.querySelectorAll('.nd-meter-part');
    // The parts of a forecast lie on each other. All others are in a row.
    const row = !element.querySelector('.nd-forecast-track');
    let from = 0;
    let to = 0;
    for (const [at, width] of widths.entries()) {
      const was = old.widths[at];
      if (was !== undefined && width > 0) move(parts[at], from - to, was / width);
      if (row) {
        from += was ?? 0;
        to += width;
      }
    }
    if (pin !== undefined && old.pin !== undefined)
      move(element.querySelector('.nd-meter-pin'), old.pin - pin, 1);
  });
  return box;
}

export interface MeterKeyProps extends Omit<NativeProps<'ul'>, 'children'> {
  /** The parts of a `ShareMeter`, or the states of a `GroupMeter`. */
  parts: readonly ({
    label: string;
    valueText?: string;
    /** More words, when the pointer is on it. */
    title?: string;
  } & PartColor)[];
  /** The `tone` of the `ShareMeter`, if it has one. */
  tone?: Tone;
}

/** The words for the colors of a meter. Then the meter can be `decorative`. */
export const MeterKey = withRef(function MeterKey(
  { parts, tone, className, ...rest }: MeterKeyProps,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  return (
    // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
    <ul {...rest} ref={ref} role="list" className={cx('nd-meter-key', className)}>
      {parts.map((part, at) => (
        <li key={part.label} title={part.title} className="nd-meter-word nd">
          <span className="nd-meter-part nd-meter-color nd" {...colorOf(part, at, tone)} />
          {part.label}
          {part.valueText === undefined ? null : (
            <span className="nd-meter-value nd" dir="auto">
              {' '}
              {part.valueText}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
});

export interface ForecastKeyProps extends Omit<NativeProps<'ul'>, 'children'> {
  /** The word for the used amount. */
  used: string;
  /** The word for the forecast. */
  forecast: string;
  /** The word for the mark, if the meter has one. */
  expected?: string;
  /** The `tone` of the `ForecastMeter`. */
  tone?: Tone;
}

/** The words for the three marks of a `ForecastMeter`, in the same colors. Then the meter can be `decorative`. */
export const ForecastKey = withRef(function ForecastKey(
  { used, forecast, expected, tone = 'info', className, ...rest }: ForecastKeyProps,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  const color = toneOf(tone, 'info');
  return (
    // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
    <ul {...rest} ref={ref} role="list" className={cx('nd-meter-key', className)}>
      <li className="nd-meter-word nd">
        <span className="nd-meter-part nd-meter-color nd" data-tone={color} />
        {used}
      </li>
      <li className="nd-meter-word nd">
        <span className="nd-meter-part nd-meter-color nd" data-tone={color} data-forecast="" />
        {forecast}
      </li>
      {expected === undefined ? null : (
        <li className="nd-meter-word nd">
          <span className="nd-meter-pin nd" />
          {expected}
        </li>
      )}
    </ul>
  );
});
