// A treemap moves in its own way: ECharts has no zoom and no center for it in an option, only the rectangle of all of its
// parts. A page loads this with its first treemap.
import { graphic, type EChartsType } from 'echarts/core';
import type { Part } from './json.ts';

type Group = InstanceType<typeof graphic.Group>;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What this file reads from the model of ECharts, which has no types for it. */
interface TreemapModel {
  id: string;
  /** The place of the treemap in the drawing */
  layoutInfo?: Rect;
  getData: () => { tree: { root?: { getLayout: () => Rect | undefined } } };
}
interface WithModel {
  getModel: () => { getSeriesByType: (type: string) => TreemapModel[] };
  getViewOfSeriesModel: (model: TreemapModel) => { group: Group };
}

/** The place of a treemap that stays right if the chart gets a different size. */
type Moved = readonly [zoom: number, x: number, y: number];

export type Treemaps = typeof treemaps;

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- ECharts has no types for its model
const inside = (chart: EChartsType): WithModel => chart as unknown as WithModel;

function modelsOf(chart: EChartsType): { id: string; model: TreemapModel; place: Rect; all: Rect }[] {
  return inside(chart)
    .getModel()
    .getSeriesByType('treemap')
    .flatMap((model) => {
      const { id, layoutInfo: place } = model;
      const all = model.getData().tree.root?.getLayout();
      return place && all && place.width > 0 && place.height > 0 ? [{ id, model, place, all }] : [];
    });
}

const zoomOf = (place: Rect, all: Rect): number => all.width / place.width;

/**
 * The parts must not cover the row below them, or the treemap beside them. ECharts puts a name in the middle of its part,
 * and in a large treemap this middle is often outside. So the name goes to the middle of what a person sees.
 */
function keepInside(chart: EChartsType): void {
  for (const { model, place } of modelsOf(chart)) {
    const { width, height } = place;
    // The first group has the parts.
    const parts = inside(chart).getViewOfSeriesModel(model).group.childAt(0);
    parts.setClipPath(new graphic.Rect({ shape: { x: 0, y: 0, width, height } }));
    const visit = (group: Group, x: number, y: number): void => {
      for (const child of group.children()) {
        if (child instanceof graphic.Group) visit(child, x + child.x, y + child.y);
        if (!(child instanceof graphic.Rect)) continue;
        const name = child.getTextContent();
        if (!name) continue;
        // The name of a part with parts has a row of its own above them.
        const isRow = 'disableLabelLayout' in name && name.disableLabelLayout === true;
        const row = child.textConfig?.layoutRect;
        const { x: x1, y: y1, width: w, height: h } = isRow && row ? row : child.shape;
        const [left, right] = [Math.max(x1, -x), Math.min(x1 + w, width - x)];
        const [top, bottom] = [Math.max(y1, -y), Math.min(y1 + h, height - y)];
        const size = name.getBoundingRect();
        // A piece at the edge is too small for its name.
        name.ignore ||= right - left < size.width || bottom - top < size.height;
        child.setTextConfig({ layoutRect: { x: left, y: top, width: right - left, height: bottom - top } });
      }
    };
    if (parts instanceof graphic.Group) visit(parts, 0, 0);
  }
}

export const treemaps = {
  /** Moves all treemaps of a chart, or makes them larger around a point of the drawing. */
  move(chart: EChartsType, change: Part): void {
    const { dx, dy, zoom, originX, originY } = change;
    for (const { id, place, all } of modelsOf(chart))
      if (typeof zoom === 'number') {
        const x = Number(originX) - place.x;
        const y = Number(originY) - place.y;
        chart.dispatchAction({
          type: 'treemapRender',
          seriesId: id,
          rootRect: {
            x: x + (all.x - x) * zoom,
            y: y + (all.y - y) * zoom,
            width: all.width * zoom,
            height: all.height * zoom,
          },
        });
      } else
        chart.dispatchAction({
          type: 'treemapMove',
          seriesId: id,
          rootRect: { ...all, x: all.x + Number(dx), y: all.y + Number(dy) },
        });
    keepInside(chart);
  },

  /** Where each treemap is, for `restore`. */
  places(chart: EChartsType): (readonly [id: string, place: Part])[] {
    return modelsOf(chart).map(({ id, place, all }) => {
      const moved: Moved = [zoomOf(place, all), all.x / place.width, all.y / place.height];
      return [id, { moved }];
    });
  },

  /** After each new drawing: puts the treemaps where they were. */
  restore(chart: EChartsType, places: ReadonlyMap<string, Part>): void {
    for (const { id, place } of modelsOf(chart)) {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only `places` makes it
      const moved = places.get(id)?.['moved'] as Moved | undefined;
      if (!moved) continue;
      const [zoom, x, y] = moved;
      chart.dispatchAction({
        type: 'treemapRender',
        seriesId: id,
        rootRect: {
          x: x * place.width,
          y: y * place.height,
          width: place.width * zoom,
          height: place.height * zoom,
        },
      });
    }
    keepInside(chart);
    // The drawing is there already, with the names at their old places.
    chart.getZr().flush();
  },

  /** A press on a part makes this part large, and the row below the treemap goes back. */
  watch(chart: EChartsType, follow: (scale: number) => void): void {
    const tell = (): void => {
      keepInside(chart);
      follow(Math.max(1, ...modelsOf(chart).map(({ place, all }) => zoomOf(place, all))));
    };
    chart.on('treemapzoomtonode', tell);
    chart.on('treemaproottonode', tell);
  },
};
