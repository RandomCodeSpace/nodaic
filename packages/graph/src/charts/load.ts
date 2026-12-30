// The parts of ECharts. A page loads only those that its charts use.
import type { designFree } from './free.ts';
import type { Treemaps } from './treemap.ts';

type Load = () => Promise<unknown>;

const parts: Readonly<Record<string, Load>> = {
  'chart/line': () => import('echarts/lib/chart/line'),
  'chart/bar': () => import('echarts/lib/chart/bar'),
  'chart/pie': () => import('echarts/lib/chart/pie'),
  'chart/scatter': () => import('echarts/lib/chart/scatter'),
  'chart/radar': () => import('echarts/lib/chart/radar'),
  'chart/tree': () => import('echarts/lib/chart/tree'),
  'chart/treemap': () => import('echarts/lib/chart/treemap'),
  'chart/sunburst': () => import('echarts/lib/chart/sunburst'),
  'chart/boxplot': () => import('echarts/lib/chart/boxplot'),
  'chart/candlestick': () => import('echarts/lib/chart/candlestick'),
  'chart/heatmap': () => import('echarts/lib/chart/heatmap'),
  'chart/parallel': () => import('echarts/lib/chart/parallel'),
  'chart/lines': () => import('echarts/lib/chart/lines'),
  'chart/graph': () => import('echarts/lib/chart/graph'),
  'chart/sankey': () => import('echarts/lib/chart/sankey'),
  'chart/funnel': () => import('echarts/lib/chart/funnel'),
  'chart/gauge': () => import('echarts/lib/chart/gauge'),
  'chart/pictorialBar': () => import('echarts/lib/chart/pictorialBar'),
  'chart/themeRiver': () => import('echarts/lib/chart/themeRiver'),
  'chart/chord': () => import('echarts/lib/chart/chord'),
  'component/polar': () => import('echarts/lib/component/polar'),
  'component/singleAxis': () => import('echarts/lib/component/singleAxis'),
  'component/parallel': () => import('echarts/lib/component/parallel'),
  'component/calendar': () => import('echarts/lib/component/calendar'),
  'component/matrix': () => import('echarts/lib/component/matrix'),
  'component/radar': () => import('echarts/lib/component/radar'),
  'component/title': () => import('echarts/lib/component/title'),
  'component/dataset': () => import('echarts/lib/component/dataset'),
  'component/transform': () => import('echarts/lib/component/transform'),
  'component/visualMap': () => import('echarts/lib/component/visualMap'),
  'component/legendPlain': () => import('echarts/lib/component/legendPlain'),
  'component/dataZoomInside': () => import('echarts/lib/component/dataZoomInside'),
  'component/markLine': () => import('echarts/lib/component/markLine'),
  'component/markPoint': () => import('echarts/lib/component/markPoint'),
  'component/markArea': () => import('echarts/lib/component/markArea'),
};

const loaded = new Set<string>();

/** The code did not come. It is not a mistake in the option. */
export const libraryFault = 'LibraryFault';

async function orFault<Result>(work: Promise<Result>): Promise<Result> {
  try {
    return await work;
  } catch (error) {
    throw Object.assign(new Error('The code did not load.', { cause: error }), { name: libraryFault });
  }
}

/** A simple chart does not need the code that cleans a foreign option. */
export async function loadFree(): Promise<typeof designFree> {
  const code = await orFault(import('./free.ts'));
  return code.designFree;
}

export async function loadTreemaps(): Promise<Treemaps> {
  const code = await orFault(import('./treemap.ts'));
  return code.treemaps;
}

/** Loads what is not there yet. The result is the number of parts: a drawing knows only those from before its start. */
export async function loadParts(names: readonly string[]): Promise<number> {
  const missing = names.filter((name) => !loaded.has(name));
  await orFault(Promise.all(missing.map(async (name) => parts[name]?.())));
  for (const name of missing) loaded.add(name);
  return loaded.size;
}
