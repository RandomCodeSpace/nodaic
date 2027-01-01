'use client';

import type { ForwardedRef, ReactElement, ReactNode, RefCallback } from 'react';
import type { Name } from './closed-types.ts';
import { countText } from './count-text.ts';
import { cx } from './cx.ts';
import { MeterMark } from './meter-mark.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { toneOf, toneOrNone, tones, type Tone } from './tone.ts';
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

export type MeterState<Value extends string = string> = {
  value: Value;
  /** The word for this state in the name of the meter. */
  label: string;
} & (
  | {
      /** Without a tone, the state has the data color of its place in the list. */
      tone?: Tone;
      free?: never;
    }
  | {
      /** Nothing happened with these items yet, so they have the light color of an empty bar. */
      free?: boolean;
      tone?: never;
    }
);

interface ItemsProps<Value extends string> {
  /** The states in their fixed order. */
  states: readonly MeterState<Value>[];
  /** The state of each item. */
  items: readonly NoInfer<Value>[];
}

export type SegmentMeterProps<Value extends string = string, Label extends string = string> = Omit<
  NativeProps<'svg'>,
  'children' | 'role' | 'aria-label' | 'width' | 'height' | 'viewBox'
> &
  Named<Label> &
  ItemsProps<Value> & {
    /** Puts the items in the order of the states: how far a list of steps is. Else they keep their own order. */
    sorted?: boolean;
    /** `s` is at most 54 px wide, for a row of a list. `m` is at most 102 px wide. */
    size?: 's' | 'm';
  };

export type GroupMeterProps<
  Value extends string = string,
  Label extends string = string,
> = FrameProps<Label> & ItemsProps<Value>;

/** The most width of a `SegmentMeter`, and of one part with the space after it. */
const widest = { s: 56, m: 104 };
const segment = 14;
const space = 2;
/** With less than this for a part and its space, the meter has one part for each state. */
const least = 4;
/** With more items, a `GroupMeter` has one part for each state. */
const bars = 16;
/** The number of data colors. */
const series = 8;

interface Paint {
  'data-tone'?: Tone;
  'data-series'?: number;
  'data-free'?: '';
}

/** The color of a part: a tone, or the data color of its place. */
function paint(tone: Tone | undefined, at: number): Paint {
  if (tone !== undefined && tones.includes(tone)) return { 'data-tone': tone };
  return { 'data-series': (at % series) + 1 };
}

/** The color of a state. One that does not exist is neutral. */
function paintOf(states: readonly MeterState[], at: number): Paint {
  const state = states[at];
  if (state?.free) return { 'data-free': '' };
  return paint(state ? state.tone : 'neutral', at);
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
  tone: Paint & { 'data-shade'?: number };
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

interface Words {
  label?: string;
  decorative?: boolean;
  valueText?: string;
}

/** The name of a meter with its values. */
function nameOf({ label, decorative, valueText }: Words, summary: string): object {
  if (decorative || !label) return { 'aria-hidden': true };
  const text = valueText ?? summary;
  return { role: 'img', 'aria-label': text ? `${label}: ${text}` : label };
}

/** The element of a meter, with its name. */
function frame(
  { label, decorative, valueText, className, ...rest }: Omit<NativeProps<'span'>, 'aria-label'> & Words,
  ref: ForwardedRef<HTMLSpanElement> | RefCallback<HTMLSpanElement>,
  kind: string,
  summary: string,
  parts: ReactNode,
): ReactElement {
  const named = nameOf({ label, decorative, valueText }, summary);
  return (
    <span {...rest} {...named} ref={ref} className={cx(kind, className)}>
      {parts}
    </span>
  );
}

/** A line from `from` to `to`, as high as the meter. */
const line = (from: number, to: number): string => `M${String(from)} 0H${String(to)}V4H${String(from)}z`;

/** The parts of a `SegmentMeter` in whole pixels: one path for each state. */
function segmentsOf(
  states: readonly MeterState[],
  items: readonly string[],
  most: number,
): { width: number; paths: Map<number, string> } {
  const paths = new Map<number, string>();
  const add = (at: number, from: number, to: number): void => {
    paths.set(at, (paths.get(at) ?? '') + line(from, to));
  };
  const each = Math.min(segment, most / items.length);
  if (each >= least) {
    const start = (at: number): number => Math.round(at * each);
    for (const [index, item] of items.entries())
      add(placeOf(states, item), start(index), start(index + 1) - space);
    return { width: Math.max(0, start(items.length) - space), paths };
  }
  // One fault in 2,000 runs is still something that a person must see.
  const found = counted(states, items);
  const free = most - found.length * least;
  let from = 0;
  for (const { at, count } of found) {
    const to = from + least + Math.round((free * count) / items.length);
    add(at, from, to - space);
    from = to;
  }
  return { width: Math.max(0, from - space), paths };
}

/**
 * One small part for each item, for example for the steps of a task. If there are too many for the width, each state is one
 * part, and more items make it wider. It is one drawing with one path for each state.
 */
export const SegmentMeter = withRef(function SegmentMeter<Value extends string, Label extends string>(
  {
    states,
    items,
    sorted = false,
    size = 'm',
    label,
    decorative,
    valueText,
    className,
    ...rest
  }: SegmentMeterProps<Value, Label>,
  ref: ForwardedRef<SVGSVGElement>,
): ReactElement {
  const order = sorted
    ? items.toSorted((first, second) => placeOf(states, first) - placeOf(states, second))
    : items;
  const { width, paths } = segmentsOf(states, order, widest[size === 's' ? 's' : 'm']);
  return (
    <svg
      {...rest}
      {...nameOf({ label, decorative, valueText }, words(counted(states, items)))}
      ref={ref}
      className={cx('nd-segment-meter', className)}
      focusable="false"
      width={`${String(width / 16)}rem`}
      height="0.25rem"
      viewBox={`0 0 ${String(width)} 4`}
      // A place with less room can make it narrower: only the parts change, and not the height.
      preserveAspectRatio="none"
    >
      {[...paths].map(([at, path]) => (
        <path key={at} {...paintOf(states, at)} className="nd-meter-part nd" d={path} />
      ))}
    </svg>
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
  return frame(
    {
      ...rest,
      ...(many ? undefined : { 'data-equal': true }),
      ...(shown.length > 0 ? undefined : { 'data-empty': true }),
    },
    ref,
    'nd-group-meter',
    words(found),
    shown.map(({ at, share }, index) => (
      <Part
        // oxlint-disable-next-line react/no-array-index-key -- a part is its place in the bar
        key={index}
        tone={paintOf(states, at)}
        {...(many ? { width: share } : undefined)}
      />
    )),
  );
});

/** A shade of the `tone` of the meter: 1 is the darkest and 5 the lightest. In a dark look, 1 is the lightest. */
export type MeterShade = 1 | 2 | 3 | 4 | 5;

const shades: readonly MeterShade[] = [1, 2, 3, 4, 5];

/** The color of a part: a tone, a shade, or none for the part that nobody uses. Without these, it has its data color. */
type PartColor =
  | {
      tone?: Tone;
      /**
       * Its own shade of the `tone` of the meter, or of grey, for example from 5 to 1 if the last part is the most important
       * one. Five shades are easy to tell apart.
       */
      shade?: never;
      free?: never;
    }
  | { shade: MeterShade; tone?: never; free?: never }
  | { free?: boolean; tone?: never; shade?: never };

export type SharePart = {
  label: string;
  value: number;
  /** The value in words, for example "40 GB". */
  valueText?: string;
} & PartColor;

/** The color of one part in a bar and in the words for it. */
function colorOf(part: PartColor, at: number, hue: Tone | undefined): object {
  if (part.free) return { 'data-free': '' };
  if (part.shade !== undefined && shades.includes(part.shade)) {
    const tone = toneOf(hue ?? 'neutral', 'neutral');
    return { 'data-tone': tone, [tone === 'neutral' ? 'data-grey' : 'data-shade']: part.shade };
  }
  if (part.tone === undefined && hue !== undefined && tones.includes(hue))
    return { 'data-tone': hue, 'data-shade': (at % 5) + 1 };
  return paint(part.tone, at);
}

/** A list of a known length must have 2 to 5 entries, and one more if nobody uses it. */
type Few<Parts extends readonly unknown[]> = number extends Parts['length']
  ? unknown
  : Parts['length'] extends 2 | 3 | 4 | 5
    ? unknown
    : [Parts['length'], Extract<Parts[number], { free: true }>] extends [6, infer Free]
      ? [Free] extends [never]
        ? 'A share meter has 2 to 5 parts'
        : unknown
      : 'A share meter has 2 to 5 parts';

type FullMeter<Parts extends readonly SharePart[], Label extends string> = FrameProps<Label> & {
  whole?: never;
  /** 2 to 5 parts, and one that is `free`. Each is as wide as its share of their sum. */
  parts: Parts & Few<Parts>;
  /** Draws the parts in shades of one color. Without it, each part has its data color. */
  tone?: Tone;
  /** A limit, in the unit of the parts. A mark shows it. */
  limit?: number;
  /** The word below the mark of the `limit`, for example "Limit". */
  limitText?: string;
  /** The color of the mark, for example `attention` if something happens at the limit. Without it, it has the color of the text. */
  limitTone?: Tone;
};

/**
 * In a cell of a table: the length of the bar is its part of `whole`, so the bars of all rows can be compared. The lengths are
 * exact, also of a very short bar.
 */
type CellMeter<Parts extends readonly SharePart[], Label extends string> = FrameProps<Label> & {
  /** 1 to 5 parts. More than 3 are difficult to tell apart. */
  parts: Parts;
  /** What the complete width means, in the unit of the parts, for example the largest sum of all rows. */
  whole: number;
  tone?: Tone;
  limit?: never;
  limitText?: never;
  limitTone?: never;
};

export type ShareMeterProps<
  Parts extends readonly SharePart[] = readonly SharePart[],
  Label extends string = string,
> = CellMeter<Parts, Label> | FullMeter<Parts, Label>;

/** How a whole divides into parts. */
export const ShareMeter = withRef(function ShareMeter<
  const Parts extends readonly SharePart[],
  Label extends string,
>(
  { parts, whole, tone, limit, limitText, limitTone, ...rest }: ShareMeterProps<Parts, Label>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const list: readonly SharePart[] = parts;
  const total = list.reduce((sum, part) => sum + amount(part.value), 0);
  const full = whole === undefined ? total : Math.max(total, amount(whole));
  const shares = list.map((part) => (total > 0 ? amount(part.value) / full : 0));
  const place = limit === undefined || total === 0 ? undefined : Math.min(1, amount(limit) / total);
  return frame(
    {
      ...rest,
      ...(whole === undefined ? undefined : { 'data-cell': true }),
      ...(total > 0 ? undefined : { 'data-empty': true }),
    },
    ref,
    'nd-share-meter',
    [
      ...list.map((part) => `${part.label} ${part.valueText ?? countText(part.value)}`),
      ...(limitText && limit !== undefined ? [`${limitText} ${countText(limit)}`] : []),
    ].join(', '),
    <>
      <span className="nd-share-track nd">
        {shares.map((share, at) =>
          // In a cell, the first and the last part have their own form.
          share === 0 && whole !== undefined ? null : (
            <Part
              // oxlint-disable-next-line react/no-array-index-key -- a part is its place in the bar
              key={at}
              tone={colorOf(list[at] ?? {}, at, tone)}
              width={share}
              data-empty={share === 0 || undefined}
            />
          ),
        )}
      </span>
      {place === undefined ? null : <MeterMark place={place} text={limitText} tone={toneOrNone(limitTone)} />}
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
  return frame(
    rest,
    ref,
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
  return frame(
    { ...rest, ...(total > 0 ? undefined : { 'data-empty': true }) },
    ref,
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

export type MeterColorProps = Omit<NativeProps<'span'>, 'children' | 'part'> & {
  /** The `tone` of the meters, if they have one. */
  tone?: Tone;
} & (
    | {
        /** The place of the part in the `parts` of the meters, from 1. */
        part: 1 | 2 | 3 | 4 | 5;
        shade?: never;
      }
    | {
        /** The `shade` of the part, if it has one. */
        shade: MeterShade;
        part?: never;
      }
  );

/** The color of one part, for the head of the column that has its numbers. So the table needs no other key. */
export const MeterColor = withRef(function MeterColor(
  { part = 1, shade, tone, className, ...rest }: MeterColorProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  return (
    <span
      {...rest}
      ref={ref}
      aria-hidden="true"
      className={cx('nd-meter-part nd-meter-color nd-meter-head', className)}
      {...colorOf(shade === undefined ? {} : { shade }, oneOf(part, shades, 1) - 1, tone)}
    />
  );
});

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
