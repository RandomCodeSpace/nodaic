/* oxlint-disable oxc/no-map-spread -- the foreign option must not change, and each entry gets new fields */
// The only part that talks to ECharts. A page loads it with its first chart.
import { init, use, type EChartsType } from 'echarts/core';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';
import { isPart, items, numberOf, part, parts, textOf, type Part } from './json.ts';
import { loadFree, loadParts, loadTreemaps } from './load.ts';
import { Pointed, stillFinger } from './pointed.ts';
import { isMovable, type Range, type ZoomAxis } from './read.ts';
import { numbersFor, type Setting } from './setting.ts';
import { designChart } from './simple.ts';
import { readTheme, type Theme } from './theme.ts';
import type { Treemaps } from './treemap.ts';
import type { ChartData, ChartOption } from './types.ts';
import type { Mover, ViewStore } from './view.ts';
import type { ChartWords } from './words.ts';

// oxlint-disable-next-line react-hooks/rules-of-hooks -- it is not the `use` of React
use([SVGRenderer, GridComponent, TooltipComponent]);

export interface Job {
  source: ChartData | { option: ChartOption };
  words: ChartWords;
  width: number;
  height: number;
  axes: readonly ZoomAxis[];
  ranges: ReadonlyMap<string, Range>;
  legend: readonly string[];
  hidden: ReadonlySet<string>;
  selected: number | null;
  /** A new number after each change of the look, the scheme or the fonts. */
  look: number;
}

/** What this file reads from the model of ECharts, which has no types for it. */
interface PlotAxis {
  toGlobalCoord: (place: number) => number;
  toLocalCoord: (place: number) => number;
  dataToCoord: (value: number) => number;
  coordToData: (place: number) => number;
  getBandWidth: () => number;
  scale: { type: string; getExtent: () => [number, number] };
}
interface WithModel {
  getModel: () => { getComponent: (name: string, at: number) => unknown };
}
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface AxisModel {
  axis?: PlotAxis;
  getCoordSysModel?: () => { coordinateSystem?: { getRect?: () => Rect } } | undefined;
  coordinateSystem?: { getRect?: () => Rect };
}

/** A pointer that moves less than this is a press. */
const still = 4;

/** Waits for the fonts of the look, because ECharts keeps each width that it measured. A slow font does not stop it. */
async function fonts({ font, size, weight, strong }: Theme): Promise<void> {
  const load = [weight, strong].map((one) => document.fonts.load(`${String(one)} ${String(size)}px ${font}`));
  await Promise.race([
    Promise.allSettled(load),
    new Promise((done) => {
      setTimeout(done, 1500);
    }),
  ]);
}

/**
 * ECharts empties its elements with `innerHTML`. A strict content policy (`require-trusted-types-for 'script'`) blocks
 * that, also for an empty text.
 */
function emptyWithoutHtml(element: Element): void {
  Object.defineProperty(element, 'innerHTML', {
    set: () => {
      element.replaceChildren();
    },
  });
}

/** ECharts gives the texts of a tooltip no font, so they get it when they come into the drawing. */
function giveFont(chart: EChartsType, { font, strong }: Theme): void {
  const zr = chart.getZr();
  const add = zr.add.bind(zr);
  zr.add = (element) => {
    const rich = part(part('style' in element ? element.style : undefined)['rich']);
    for (const [name, style] of Object.entries(rich))
      if (name.startsWith('__EC_') && isPart(style))
        Object.assign(style, { fontFamily: font }, style['align'] === 'right' ? { fontWeight: strong } : {});
    add(element);
  };
}

/** One chart on the page. */
export class Drawing implements Mover {
  private readonly host: HTMLElement;
  private readonly probe: HTMLElement;
  private readonly store: ViewStore;
  private readonly press: (row: number) => void;
  private chart: EChartsType | null = null;
  private readonly root: HTMLDivElement;
  private readonly back: SVGSVGElement;
  private readonly stop = new AbortController();
  private theme: Theme | null = null;
  private look = -1;
  /** The number of the parts of ECharts that `chart` knows. */
  private known = 0;
  /** Only for a chart with a treemap */
  private treemaps: Treemaps | null = null;
  private turn = 0;
  private job: Job | null = null;
  private frame = 0;
  private drag: { id: number; x: number; y: number; moved: boolean } | null = null;
  private readonly pointed: Pointed;
  /** The category with the values, below the pointer, the finger or by the keys */
  private row: number | null = null;

  /**
   * The drawing is in a shadow root, so CSS of the application cannot reach it, and its many elements cost no time when
   * the page finds its styles.
   */
  constructor(host: HTMLElement, probe: HTMLElement, store: ViewStore, press: (row: number) => void) {
    this.host = host;
    this.probe = probe;
    this.store = store;
    this.press = press;
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    this.root = document.createElement('div');
    this.back = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.back.style.cssText =
      'position:absolute;inset:0;inline-size:100%;block-size:100%;pointer-events:none';
    shadow.replaceChildren(this.back, this.root);
    emptyWithoutHtml(this.root);
    const { signal } = this.stop;
    host.addEventListener('wheel', this.wheel, { passive: false, signal });
    host.addEventListener('pointerdown', this.down, { signal });
    host.addEventListener('pointermove', this.pan, { signal });
    host.addEventListener('pointerup', this.up, { signal });
    host.addEventListener('pointercancel', this.up, { signal });
    this.pointed = new Pointed(host, () => this.isMoved(), signal);
    store.mover = this;
  }

  /** Draws, and gives the colors of the legend. The result is null if a newer job came in the meantime. */
  async update(job: Job): Promise<ReadonlyMap<string, string> | null> {
    this.turn += 1;
    const { turn } = this;
    if (!this.theme || this.look !== job.look) {
      const theme = readTheme(this.probe);
      await fonts(theme);
      if (turn !== this.turn) return null;
      if (theme.key !== this.theme?.key) this.close();
      this.theme = theme;
      this.look = job.look;
    }
    const setting: Setting = {
      ...job,
      theme: this.theme,
      language: job.words.numbers ?? (this.host.closest<HTMLElement>('[lang]')?.lang || undefined),
    };
    const { source } = job;
    const { option, colors, needs } =
      'option' in source ? (await loadFree())(source.option, setting) : designChart(source, setting);
    if (turn !== this.turn) return null;
    const known = await loadParts(needs);
    const treemaps = needs.includes('chart/treemap') ? await loadTreemaps() : null;
    if (turn !== this.turn) return null;

    if (known !== this.known) this.close();
    else this.keepPlaces();
    this.known = known;
    this.job = job;
    this.treemaps = treemaps;
    const { width, height } = job;
    this.host.style.setProperty('--nd-chart-width', `${String(width)}px`);
    if (!this.chart) {
      this.chart = init(this.root, null, { renderer: 'svg', width, height, locale: 'EN' });
      giveFont(this.chart, this.theme);
      this.pointed.guard(this.chart);
      this.row = null;
      this.chart.on('updateAxisPointer', (event) => {
        const axis = parts(part(event)['axesInfo']).find((one) => one['axisDim'] === 'x');
        const row = numberOf(axis?.['value']);
        if (row === this.row) return;
        this.row = row;
        this.mark();
      });
      treemaps?.watch(this.chart, (scale) => {
        // A part that is almost as large as all of them has no larger form. ECharts only moves it to the side.
        const isLarger = scale > 1.01;
        if (!isLarger) this.showAll();
        if (this.store.current().free) this.store.follow(isLarger ? scale : 1);
      });
      const svg = this.root.querySelector('svg');
      if (svg) emptyWithoutHtml(svg);
    } else if (this.chart.getWidth() !== width || this.chart.getHeight() !== height) {
      this.pointed.hide();
      this.chart.resize({ width, height, silent: true });
    }
    try {
      this.chart.setOption(
        {
          // ECharts asks for the code of each component that has a name here.
          ...Object.fromEntries(
            Object.entries(option).filter(
              ([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0),
            ),
          ),
          series: parts(option['series']).map((one) => ({
            ...one,
            ...this.store.places.get(textOf(one['id'])),
          })),
        },
        { notMerge: true, silent: true },
      );
      treemaps?.restore(this.chart, this.store.places);
    } catch (error) {
      this.close();
      throw error;
    }
    this.mark();
    if (this.pointed.isKey) this.pointed.key(this.chosen());
    else this.pointed.again();
    this.store.drawn();
    return colors;
  }

  isFor(store: ViewStore): boolean {
    return this.store === store;
  }

  dispose(): void {
    this.turn += 1;
    cancelAnimationFrame(this.frame);
    this.stop.abort();
    this.close();
    this.host.shadowRoot?.replaceChildren();
    if (this.store.mover === this) this.store.mover = null;
  }

  private close(): void {
    this.keepPlaces();
    this.chart?.dispose();
    this.chart = null;
  }

  /** Remembers where the user moved each drawing without axes, for the next drawing of the same chart. */
  private keepPlaces(): void {
    if (!this.chart) return;
    this.store.places.clear();
    if (this.store.current().scale === 1) return;
    for (const { type, id, center, zoom } of parts(part(this.chart.getOption())['series']))
      if (isMovable(type)) this.store.places.set(textOf(id), { center, zoom });
    for (const [id, place] of this.treemaps?.places(this.chart) ?? []) this.store.places.set(id, place);
  }

  private axisModel(target: ZoomAxis['target'], index: number): AxisModel | undefined {
    const { chart } = this;
    if (!chart) return undefined;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- ECharts has no types for its model
    const { getModel } = chart as unknown as WithModel;
    const model = getModel.call(chart);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same
    return model.getComponent(target.replace('Index', ''), index) as AxisModel | undefined;
  }

  private rectOf(model: AxisModel | undefined): Rect | undefined {
    return (model?.getCoordSysModel?.()?.coordinateSystem ?? model?.coordinateSystem)?.getRect?.();
  }

  /** Marks the chosen category: its place gets a color, and a line below it. */
  private mark(): void {
    const { job, theme } = this;
    this.back.replaceChildren();
    if (!job || !theme || job.selected === null || 'option' in job.source) return;
    // Only one place has a mark, and the values are the stronger one.
    if (this.row !== null && this.row !== job.selected) return;
    const model = this.axisModel('xAxisIndex', 0);
    const rect = this.rectOf(model);
    const axis = model?.axis;
    if (!axis || !rect || job.selected >= job.source.categories.length || job.selected < 0) return;
    const middle = axis.toGlobalCoord(axis.dataToCoord(job.selected));
    const band = Math.max(3, Math.min(axis.getBandWidth(), 64));
    if (!(middle >= rect.x - 1 && middle <= rect.x + rect.width + 1)) return;
    const add = (y: number, height: number, fill: string): void => {
      const box = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const place = { x: middle - band / 2, y, width: band, height, fill };
      for (const [name, value] of Object.entries(place)) box.setAttribute(name, String(value));
      this.back.append(box);
    };
    // Below bars, the values have a ground of their own, and it is wider.
    if (this.row === null || job.source.kind !== 'bar') add(rect.y, rect.height, theme.chosen);
    add(rect.y + rect.height, 3, theme.accent);
  }

  /** The keys choose a category: its values show. With `next`, the drawing with the new category comes in a moment. */
  keys(state: 'here' | 'next' | 'gone'): void {
    if (state === 'gone') this.pointed.endKey();
    else this.pointed.key(state === 'here' ? this.chosen() : undefined);
  }

  /** The middle of the chosen category, near to the top of the drawing. */
  private chosen(): [number, number] | null {
    const row = this.job?.selected ?? null;
    const model = this.axisModel('xAxisIndex', 0);
    const rect = this.rectOf(model);
    if (row === null || !model?.axis || !rect) return null;
    const x = model.axis.toGlobalCoord(model.axis.dataToCoord(row));
    return x >= rect.x && x <= rect.x + rect.width ? [x, rect.y + rect.height / 4] : null;
  }

  /** The place of the pointer in the drawing */
  private pointOf(event: MouseEvent): [number, number] {
    const { left, top } = this.root.getBoundingClientRect();
    return [event.clientX - left, event.clientY - top];
  }

  /** For each axis whose grid is below the pointer: how far along the axis the pointer is, from 0 to 1. */
  private below([x, y]: readonly [number, number]): Map<string, number> {
    const found = new Map<string, number>();
    for (const { id, target, indexes } of this.job?.axes ?? [])
      for (const index of indexes) {
        const rect = this.rectOf(this.axisModel(target, index));
        if (!rect || x < rect.x || x > rect.x + rect.width || y < rect.y || y > rect.y + rect.height)
          continue;
        found.set(id, target === 'yAxisIndex' ? 1 - (y - rect.y) / rect.height : (x - rect.x) / rect.width);
      }
    return found;
  }

  /** The user made it larger. */
  private isMoved(): boolean {
    const { ranges, scale } = this.store.current();
    return ranges.size > 0 || scale !== 1;
  }

  private readonly wheel = (event: WheelEvent): void => {
    if (!event.ctrlKey && !event.metaKey) return;
    // Also at the end of the zoom, or the browser makes the page larger.
    event.preventDefault();
    const [x, y] = this.pointOf(event);
    const lines = event.deltaMode === 1 ? 24 : 1;
    const factor = Math.exp(-Math.max(-240, Math.min(240, event.deltaY * lines)) / 400);
    this.store.zoom(factor, this.below([x, y]), x, y);
  };

  private readonly down = (event: PointerEvent): void => {
    if (event.button !== 0 || !event.isPrimary) return;
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  };

  private readonly pan = (event: PointerEvent): void => {
    const { drag } = this;
    if (!drag || drag.id !== event.pointerId) return;
    const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < (event.pointerType === 'touch' ? stillFinger : still)) return;
      drag.moved = true;
      if (!this.isMoved()) return;
      this.host.setPointerCapture(event.pointerId);
      this.chart?.dispatchAction({ type: 'hideTip' });
    }
    if (this.frame) return;
    // One change for each picture of the screen is enough.
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.shift(event.clientX - drag.x, event.clientY - drag.y);
      [drag.x, drag.y] = [event.clientX, event.clientY];
    });
  };

  private readonly up = (event: PointerEvent): void => {
    const { drag } = this;
    this.drag = null;
    if (!drag || drag.moved || event.type === 'pointercancel') return;
    const row = this.rowAt(this.pointOf(event));
    if (row !== null) this.press(row);
  };

  private shift(dx: number, dy: number): void {
    const { free, ranges } = this.store.current();
    if (free) {
      this.move({ dx, dy });
      return;
    }
    for (const { id, target, indexes } of this.job?.axes ?? []) {
      const [from, to] = ranges.get(id) ?? [0, 100];
      const rect = this.rectOf(this.axisModel(target, indexes[0] ?? 0));
      if (!rect || (from === 0 && to === 100)) continue;
      const share = target === 'yAxisIndex' ? dy / rect.height : -dx / rect.width;
      this.store.move(id, share * (to - from));
    }
  }

  private move(change: Part): void {
    if (this.store.current().scale === 1 && !('zoom' in change)) return;
    if (!this.chart) return;
    this.treemaps?.move(this.chart, change);
    for (const one of parts(part(this.chart.getOption())['series']))
      if (isMovable(one['type']) && one['type'] !== 'treemap')
        this.chart.dispatchAction({ type: `${textOf(one['type'])}Roam`, seriesId: one['id'], ...change });
  }

  scale(factor: number, x?: number, y?: number): void {
    const { width = 0, height = 0 } = this.job ?? {};
    this.move({ zoom: factor, originX: x ?? width / 2, originY: y ?? height / 2 });
  }

  reset(): void {
    if (this.store.current().free) this.showAll();
  }

  private showAll(): void {
    const { chart } = this;
    if (!chart) return;
    const moved = parts(part(chart.getOption())['series'])
      .filter((one) => isMovable(one['type']))
      .map(({ id }) => ({ id, zoom: 1, center: null }));
    if (moved.length > 0) chart.setOption({ series: moved });
    this.treemaps?.restore(chart, new Map());
  }

  label(id: string, percent: number): string {
    const found = this.job?.axes.find((axis) => axis.id === id);
    const model = found && this.axisModel(found.target, found.indexes[0] ?? 0);
    const extent = model?.axis?.scale.getExtent();
    const { full, short } = numbersFor(
      this.job?.words.numbers ?? (this.host.closest<HTMLElement>('[lang]')?.lang || undefined),
    );
    const [low, high] = [numberOf(items(extent)[0]), numberOf(items(extent)[1])];
    if (!found || low === null || high === null) return `${full(Math.round(percent))} %`;
    // The axis has only its visible part.
    const [from, to] = this.store.rangeOf(id);
    const value = low + ((percent - from) / (to - from || 1)) * (high - low);
    if (model?.axis?.scale.type !== 'time') return short(Number(value.toPrecision(4)));
    return new Date(value).toLocaleString(this.job?.words.numbers ?? undefined, {
      dateStyle: 'medium',
      ...(high - low < 3 * 86_400_000 ? { timeStyle: 'short' } : {}),
    });
  }

  /** The category below the pointer */
  private rowAt([x, y]: readonly [number, number]): number | null {
    const source = this.job?.source;
    if (!source || 'option' in source) return null;
    const model = this.axisModel('xAxisIndex', 0);
    const rect = this.rectOf(model);
    if (
      !model?.axis ||
      !rect ||
      x < rect.x ||
      x > rect.x + rect.width ||
      y < rect.y - 8 ||
      y > rect.y + rect.height + 8
    )
      return null;
    const row = Math.round(model.axis.coordToData(model.axis.toLocalCoord(x)));
    return row >= 0 && row < source.categories.length ? row : null;
  }
}
