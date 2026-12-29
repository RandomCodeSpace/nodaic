'use client';

import { IconButton, MinusIcon, PlusIcon, RangeSlider, type NativeProps } from '@nodaic/ui';
import { cx, icon, withRef } from '@nodaic/ui/internal';
import { useMemo, useSyncExternalStore, type ForwardedRef, type ReactElement } from 'react';
import { full, type Range, type ZoomAxis } from './read.ts';
import { useChartWords } from './translation.tsx';
import { storeOf, type ChartView, type ViewStore } from './view.ts';
import type { ChartWords } from './words.ts';

const AllIcon = icon('AllIcon', 'M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3');

export interface ChartControlsProps extends Omit<NativeProps<'div'>, 'children' | 'role'> {
  /** The view of the chart, from `useChartView`. */
  view: ChartView;
  /** Your texts, for a different language. */
  words?: Partial<ChartWords>;
}

/** The zoom of one chart: three buttons, and a line with two ends for each axis. Put it above the chart or in a `Popover`. */
export const ChartControls = withRef(function ChartControls(
  { view, words: own, className, ...rest }: ChartControlsProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const near = useChartWords();
  const words = useMemo(() => (own ? { ...near, ...own } : near), [near, own]);
  const store = storeOf(view);
  const { axes, free, ranges, scale } = useSyncExternalStore(store.subscribe, store.current, store.current);
  const can = free || axes.length > 0;
  const all = ranges.size === 0 && scale === 1;
  return (
    <div
      {...rest}
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` has a `legend` for its name
      role="group"
      aria-label={rest['aria-label'] ?? words.controls}
      className={cx('nd-chart-controls', className)}
    >
      <div className="nd-chart-buttons">
        <IconButton size="small" label={words.zoomOut} disabled={!can || all} onClick={view.zoomOut}>
          <MinusIcon />
        </IconButton>
        <IconButton size="small" label={words.zoomIn} disabled={!can} onClick={view.zoomIn}>
          <PlusIcon />
        </IconButton>
        <IconButton size="small" label={words.reset} disabled={!can || all} onClick={view.reset}>
          <AllIcon />
        </IconButton>
      </div>
      {axes.map((axis) => (
        <AxisRange
          key={axis.id}
          axis={axis}
          range={ranges.get(axis.id)}
          store={store}
          words={words}
          many={axes.length > 1}
        />
      ))}
    </div>
  );
});

interface AxisRangeProps {
  axis: ZoomAxis;
  range: Range | undefined;
  store: ViewStore;
  words: ChartWords;
  many: boolean;
}

function AxisRange({ axis, range = full, store, words, many }: AxisRangeProps): ReactElement {
  const { id, labels, name } = axis;
  // A category axis moves from label to label, and another axis in parts of 100.
  const last = labels ? labels.length - 1 : 100;
  const value: Range = [Math.round((range[0] / 100) * last), Math.round((range[1] / 100) * last)];
  return (
    <div className="nd-chart-range">
      {many ? (
        <span className="nd-chart-axis" aria-hidden="true">
          {name}
        </span>
      ) : null}
      <RangeSlider
        className="nd-chart-slider"
        aria-label={words.axis(name)}
        min={0}
        max={last}
        value={value}
        valueText={(place) =>
          labels ? (labels[place] ?? '') : (store.mover?.label(id, place) ?? `${String(place)} %`)
        }
        onValueChange={([from, to]) => {
          // One category alone has no place in the axis.
          if (to > from) store.setRange(id, [(from / last) * 100, (to / last) * 100]);
        }}
      />
      <span className="nd-chart-ends" aria-hidden="true">
        <bdi className="nd-chart-end">
          {labels ? labels[value[0]] : (store.mover?.label(id, value[0]) ?? '')}
        </bdi>
        <bdi className="nd-chart-end">
          {labels ? labels[value[1]] : (store.mover?.label(id, value[1]) ?? '')}
        </bdi>
      </span>
    </div>
  );
}
