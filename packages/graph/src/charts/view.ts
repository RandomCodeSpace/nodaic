'use client';

import { useState } from 'react';
import { full, largest, type Range, type ZoomAxis } from './read.ts';

/** What the controls show. A new object comes with each change. */
export interface ViewState {
  axes: readonly ZoomAxis[];
  /** The visible part of each axis that is not complete, in percent. */
  ranges: ReadonlyMap<string, Range>;
  /** The drawing has no axes, but it can be larger than its place, for example a network. */
  free: boolean;
  /** The size of such a drawing, from 1. */
  scale: number;
  /** The names that the user turned on or off in the legend. */
  shown: ReadonlyMap<string, boolean>;
  /** Grows if the ends of an axis without labels can have changed. Only the drawing knows them. */
  drawings: number;
}

/** Moves a drawing without axes. */
export interface Mover {
  /** The place is the middle of the drawing if there is none. */
  scale: (factor: number, x?: number, y?: number) => void;
  reset: () => void;
  /** What is at this part of an axis, in words. */
  label: (axis: string, percent: number) => string;
}

/** The smallest part of an axis that stays visible: two categories, or 1%. */
function smallest({ labels }: ZoomAxis): number {
  return labels ? 100 / Math.max(1, labels.length - 1) : 1;
}

/**
 * What the user sees of one chart: the zoom and the legend. The chart keeps it here, so it stays when the look changes or
 * when the chart gives its memory back.
 */
export class ViewStore {
  private state: ViewState = {
    axes: [],
    ranges: new Map(),
    free: false,
    scale: 1,
    shown: new Map(),
    drawings: 0,
  };
  private readonly listeners = new Set<() => void>();
  /** The drawing, while there is one. */
  mover: Mover | null = null;
  /** Where the user moved each series without axes: a part of an option of ECharts. */
  readonly places = new Map<string, Readonly<Record<string, unknown>>>();

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  readonly current = (): ViewState => this.state;

  private set(change: Partial<ViewState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }

  /** The chart has these axes now. A range stays if its axis stays. */
  describe(axes: readonly ZoomAxis[], free: boolean): void {
    const { axes: old, free: wasFree } = this.state;
    if (free === wasFree && axes.length === old.length && axes.every((axis, at) => axis === old[at])) return;
    const ranges = new Map<string, Range>();
    for (const axis of axes) {
      const range = old.some(({ id }) => id === axis.id) ? this.state.ranges.get(axis.id) : axis.start;
      if (range && !isFull(range)) ranges.set(axis.id, range);
    }
    this.set({ axes, free, ranges });
  }

  drawn(): void {
    if (this.state.axes.some(({ labels }) => labels === null))
      this.set({ drawings: this.state.drawings + 1 });
  }

  rangeOf(axis: string): Range {
    return this.state.ranges.get(axis) ?? full;
  }

  setRange(id: string, [from, to]: Range): void {
    const [low, high] = [Math.max(0, Math.min(from, to)), Math.min(100, Math.max(from, to))];
    const old = this.rangeOf(id);
    if (low === old[0] && high === old[1]) return;
    const ranges = new Map(this.state.ranges);
    if (isFull([low, high])) ranges.delete(id);
    else ranges.set(id, [low, high]);
    this.set({ ranges });
  }

  /** Makes the visible part smaller around a place, from 0 (the start) to 1. */
  zoom(factor: number, places: ReadonlyMap<string, number> = new Map(), x?: number, y?: number): void {
    if (this.state.free) {
      const scale = Math.min(largest, Math.max(1, this.state.scale * factor));
      if (scale === this.state.scale) return;
      if (scale === 1) this.mover?.reset();
      else this.mover?.scale(scale / this.state.scale, x, y);
      this.set({ scale });
      return;
    }
    for (const axis of this.state.axes) {
      if (places.size > 0 && !places.has(axis.id)) continue;
      const [from, to] = this.rangeOf(axis.id);
      const place = places.get(axis.id) ?? 0.5;
      const size = Math.min(100, Math.max(smallest(axis), (to - from) / factor));
      const start = Math.min(100 - size, Math.max(0, from + (to - from - size) * place));
      this.setRange(axis.id, [start, start + size]);
    }
  }

  /** Moves the visible part of an axis, and keeps its size. */
  move(id: string, percent: number): void {
    const [from, to] = this.rangeOf(id);
    const by = Math.min(100 - to, Math.max(-from, percent));
    this.setRange(id, [from + by, to + by]);
  }

  /** A press in the drawing changed its size. */
  follow(scale: number): void {
    this.set({ scale });
  }

  reset(): void {
    this.mover?.reset();
    this.places.clear();
    this.set({ ranges: new Map(), scale: 1 });
  }

  show(name: string, shown: boolean): void {
    this.set({ shown: new Map(this.state.shown).set(name, shown) });
  }
}

const isFull = ([from, to]: Range): boolean => from <= 0 && to >= 100;

/** The connection between a chart and its controls. Only `useChartView` makes it. */
export interface ChartView {
  zoomIn: () => void;
  zoomOut: () => void;
  /** Shows all again. */
  reset: () => void;
}

const stores = new WeakMap<ChartView, ViewStore>();

export function storeOf(view: ChartView): ViewStore {
  const store = stores.get(view);
  if (!store) throw new Error('Make the view of a chart with useChartView().');
  return store;
}

function createView(): ChartView {
  const store = new ViewStore();
  const view: ChartView = {
    zoomIn: () => {
      store.zoom(step);
    },
    zoomOut: () => {
      store.zoom(1 / step);
    },
    reset: () => {
      store.reset();
    },
  };
  stores.set(view, store);
  return view;
}

/** How much one press zooms. */
export const step = 1.5;

/** Connects one chart with its controls, which can be in a different place, for example in a popover. */
export function useChartView(): ChartView {
  const [view] = useState(createView);
  return view;
}
