'use client';

import { cx, useStarted, withRef, useLayoutEffect } from '@nodaic/ui/internal';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import type * as Engine from './engine.ts';
import { ChartLegend } from './legend.tsx';
import { lookOfPage, watchNear, watchSize } from '../near.ts';
import { readChart, readOption, type Reading } from './read.ts';
import { RowInput } from './row-input.tsx';
import { useChartWords } from './translation.tsx';
import type { ChartBase, ChartChoice, ChartData, ChartFault, ChartOption, ChartSeries } from './types.ts';
import { storeOf, useChartView } from './view.ts';
import type { ChartWords } from './words.ts';

export type ChartProps<
  Title extends string = string,
  Series extends readonly ChartSeries[] = readonly ChartSeries[],
> = ChartBase & ChartData<Title, Series> & ChartChoice;

/** Numbers for each category, as lines or as bars. It loads its code when it comes near the view. */
export const Chart = withRef(function Chart<
  Title extends string,
  const Series extends readonly ChartSeries[],
>(
  {
    kind,
    title,
    xTitle,
    yTitle,
    categories,
    series,
    selected,
    onSelectedChange,
    words,
    ...rest
  }: ChartProps<Title, Series>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const all = useAllWords(words);
  const chart = useMemo(
    (): ChartData => ({ kind, title, xTitle, yTitle, categories, series }),
    [kind, title, xTitle, yTitle, categories, series],
  );
  const reading = useMemo(() => readChart(chart, all), [chart, all]);
  return (
    <Frame
      {...rest}
      figure={ref}
      source={chart}
      reading={reading}
      words={all}
      selected={selected ?? null}
      onPress={onSelectedChange}
    />
  );
});

export interface FreeChartProps extends ChartBase {
  /**
   * An option object of ECharts, as JSON. Give the same object again if nothing changed, because a new one draws the
   * chart again.
   */
  option: ChartOption;
  /** The title above the chart. Without it, the title of the option is there. */
  title?: string;
}

/**
 * A chart of an option of ECharts that nobody checked. The data and the arrangement come from the option, and the design
 * from the look.
 */
export const FreeChart = withRef(function FreeChart(
  { option, title, words, ...rest }: FreeChartProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const all = useAllWords(words);
  const source = useMemo(() => ({ option }), [option]);
  const reading = useMemo((): Reading => {
    const found = readOption(option, all);
    return title === undefined ? found : { ...found, title };
  }, [option, all, title]);
  return <Frame {...rest} figure={ref} source={source} reading={reading} words={all} selected={null} />;
});

function useAllWords(own: Partial<ChartWords> | undefined): ChartWords {
  const near = useChartWords();
  return useMemo(() => (own ? { ...near, ...own } : near), [near, own]);
}

interface FrameProps extends Omit<ChartBase, 'words'> {
  /** The ref of the application. */
  figure: ForwardedRef<HTMLElement>;
  source: Engine.Job['source'];
  reading: Reading;
  words: ChartWords;
  selected: number | null;
  onPress?: ((row: number) => void) | undefined;
}

type State = 'wait' | 'ready' | ChartFault;
const noColors: ReadonlyMap<string, string> = new Map();

/** The width follows its box in steps, so that a box that changes slowly does not draw the chart each time. */
const stepped = (width: number): number => Math.max(160, Math.floor(width / 10) * 10);

function Frame({
  figure,
  source,
  reading,
  words,
  selected,
  onPress,
  hideTitle = false,
  view,
  onFault,
  className,
  ...rest
}: FrameProps): ReactElement {
  const own = useChartView();
  const store = storeOf(view ?? own);
  const state = useSyncExternalStore(store.subscribe, store.current, store.current);
  const look = useSyncExternalStore(lookOfPage.subscribe, lookOfPage.current, () => 0);
  const area = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLElement>(null);
  const drawing = useRef<Engine.Drawing | null>(null);
  const latest = useRef({ onPress, onFault });
  const [near, setNear] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [step, setStep] = useState<State>('wait');
  const [colors, setColors] = useState(noColors);
  const { axes, free, legend, marks, points, rows, units } = reading;
  const empty = points === 0;

  const hidden = useMemo(
    () => new Set(legend.filter((name) => !(state.shown.get(name) ?? !reading.hidden.includes(name)))),
    [legend, state.shown, reading.hidden],
  );

  useEffect(() => {
    latest.current = { onPress, onFault };
  });
  useEffect(() => {
    store.describe(axes, free);
  }, [store, axes, free]);
  useLayoutEffect(() => {
    const element = area.current;
    if (!element) return undefined;
    const stops = [
      watchNear(element, setNear),
      watchSize(element, (width, height) => {
        // Some programs make the window very small for a moment before they take a picture of the complete page.
        if (width < 1 && height > 0) return;
        const next = { width: stepped(width), height: Math.round(height) };
        setSize((old) => (old.width === next.width && old.height === next.height ? old : next));
      }),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, []);

  const end = useCallback(() => {
    drawing.current?.dispose();
    drawing.current = null;
    // The words about a fault stay.
    setStep((old) => (old === 'ready' ? 'wait' : old));
  }, []);
  const active = near && size.width > 0 && size.height > 0 && !empty;
  // A chart that is far away gives its memory back. Its place keeps the same size.
  useEffect(() => (active ? end : undefined), [active, end]);

  useEffect(() => {
    const { current: element } = host;
    if (!active || !element || !probe.current) return undefined;
    const { current: colorProbe } = probe;
    let current = true;
    const fail = (fault: ChartFault): void => {
      if (!current) return;
      end();
      setStep(fault);
      latest.current.onFault?.(fault);
    };
    const draw = async (): Promise<void> => {
      let engine: typeof Engine;
      try {
        engine = await import('./engine.ts');
      } catch (error) {
        fail({ kind: 'library', message: firstLine(error) });
        return;
      }
      if (!current) return;
      // The application can give a different view.
      if (drawing.current && !drawing.current.isFor(store)) drawing.current.dispose();
      if (!drawing.current?.isFor(store)) drawing.current = null;
      drawing.current ??= new engine.Drawing(element, colorProbe, store, (row) =>
        latest.current.onPress?.(row),
      );
      try {
        const found = await drawing.current.update({
          ...size,
          source,
          words,
          axes,
          ranges: state.ranges,
          legend,
          hidden,
          selected,
          look,
        });
        if (!found || !current) return;
        setColors(found);
        setStep('ready');
      } catch (error) {
        const kind = error instanceof Error && error.name === 'LibraryFault' ? 'library' : 'option';
        fail({ kind, message: firstLine(error) });
      }
    };
    void draw();
    return () => {
      current = false;
    };
  }, [active, axes, end, hidden, legend, look, selected, size, source, state.ranges, store, words]);

  const kind = reading.type ? words.kinds[reading.type] : words.chart;
  const started = useStarted();
  const chart = 'option' in source ? null : source;
  const hasTitle = !hideTitle && reading.title !== '';
  return (
    <figure {...rest} ref={figure} className={cx('nd-chart', className)}>
      {hasTitle || legend.length > 1 ? (
        <div className="nd-chart-top nd">
          {hasTitle ? (
            <figcaption className="nd-chart-head nd">
              <span className="nd-chart-title nd">{reading.title}</span>
              {reading.subtitle ? <span className="nd-chart-subtitle nd">{reading.subtitle}</span> : null}
            </figcaption>
          ) : null}
          {legend.length > 1 ? (
            <ChartLegend
              names={legend}
              hidden={hidden}
              colors={colors}
              marks={marks}
              label={words.legend}
              onChange={(name, shown) => {
                store.show(name, shown);
              }}
            />
          ) : null}
        </div>
      ) : null}
      {!empty && units.some(Boolean) ? (
        <div className="nd-chart-units nd">
          {units.map((unit, at) => (
            <span key={at === 0 ? 'left' : 'right'} className="nd-chart-unit nd" title={unit || undefined}>
              {unit}
            </span>
          ))}
        </div>
      ) : null}
      <div
        ref={area}
        className="nd-chart-area nd"
        data-size={chart ? undefined : 'free'}
        data-state={empty ? 'empty' : typeof step === 'string' ? step : 'fault'}
        data-moves={state.ranges.size > 0 || state.scale > 1 || undefined}
        data-press={onPress ? '' : undefined}
        aria-busy={(active && step === 'wait') || undefined}
      >
        {rows > 0 ? (
          <svg className="nd-chart-space nd" width="1" height={rows * 20 + 80} aria-hidden="true" />
        ) : null}
        <div
          ref={host}
          className="nd-chart-drawing nd"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the drawing comes later, from a script
          role="img"
          aria-label={words.name(kind, reading.title, words.points(points))}
        />
        <i ref={probe} className="nd-chart-probe nd" hidden />
        {empty ? <p className="nd-chart-message nd">{words.empty}</p> : null}
        {!empty && typeof step === 'object' ? (
          <p className="nd-chart-message nd">
            {step.kind === 'library' ? words.notLoaded : words.fault(step.message)}
          </p>
        ) : null}
        {chart && onPress && started && !empty ? (
          <RowInput
            chart={chart}
            selected={selected}
            words={words}
            hidden={hidden}
            onChange={onPress}
            onKeys={(focus) => drawing.current?.keys(focus)}
          />
        ) : null}
      </div>
    </figure>
  );
}

function firstLine(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return (text.split('\n')[0] ?? '').slice(0, 200);
}
