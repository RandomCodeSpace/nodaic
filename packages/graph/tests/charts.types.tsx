// The compiler checks this file with `pnpm types`. Nothing runs here. Each rule has a correct and a wrong use.
/* oxlint-disable react/jsx-key -- the arrays only hold the examples */
import type { ReactElement } from 'react';
import { DataTable } from '../../table/src/index.ts';
import {
  Chart,
  ChartControls,
  chartTable,
  FreeChart,
  type ChartOption,
  type ChartSeries,
  type ChartView,
} from '../src/charts/index.ts';

const data = { title: 'Sales', xTitle: 'Month', yTitle: 'EUR', categories: ['Jan', 'Feb'] } as const;
const one = { name: 'Sales', values: [1, null] };
declare const server: { series: ChartSeries[]; option: ChartOption; view: ChartView; title: string };
const table = chartTable({ kind: 'bar', ...data, series: [one] });

export const correct: (ReactElement | null)[] = [
  <Chart kind="line" {...data} series={[one]} />,
  <Chart
    kind="bar"
    {...data}
    series={[one, one, one, one]}
    selected={null}
    onSelectedChange={(row) => row + 1}
  />,
  <Chart kind="bar" {...data} series={[one, { ...one, name: 'Failed', tone: 'danger' }]} />,
  // Data from a server
  <Chart kind="bar" {...data} title={server.title} series={server.series} hideTitle view={server.view} />,
  <FreeChart option={server.option} onFault={({ kind }) => kind === 'library'} />,
  <FreeChart option={{ series: [{ type: 'pie', data: [1] }] }} title="Parts" words={{ empty: 'Nichts' }} />,
  <ChartControls view={server.view} className="own" />,
  table && <DataTable caption="Sales" columns={table.columns} rows={table.rows} rowKey={({ id }) => id} />,
];

export const wrong: ReactElement[] = [
  // @ts-expect-error -- this kind does not exist
  <Chart kind="pie" {...data} series={[one]} />,
  // @ts-expect-error -- a chart needs a title
  <Chart kind="line" xTitle="x" yTitle="y" categories={[]} series={[one]} />,
  // @ts-expect-error -- the title must not be empty
  <Chart kind="line" {...data} title="" series={[one]} />,
  // @ts-expect-error -- a chart needs a series
  <Chart kind="line" {...data} series={[]} />,
  // @ts-expect-error -- five series are too many
  <Chart kind="line" {...data} series={[one, one, one, one, one]} />,
  // @ts-expect-error -- a series needs a name
  <Chart kind="line" {...data} series={[{ values: [1] }]} />,
  // @ts-expect-error -- this tone does not exist
  <Chart kind="line" {...data} series={[{ ...one, tone: 'red' }]} />,
  // @ts-expect-error -- a value is a number
  <Chart kind="line" {...data} series={[{ name: 'a', values: ['1'] }]} />,
  // @ts-expect-error -- a chosen row needs a function that changes it
  <Chart kind="line" {...data} series={[one]} selected={1} />,
  // @ts-expect-error -- the look has the design
  <Chart kind="line" {...data} series={[one]} style={{ color: 'red' }} />,
  // @ts-expect-error -- the look has the colors
  <Chart kind="line" {...data} series={[{ ...one, color: 'red' }]} color="red" />,
  // @ts-expect-error -- a text is no option
  <FreeChart option="{}" />,
  // @ts-expect-error -- the option is necessary
  <FreeChart title="Parts" />,
  // @ts-expect-error -- the controls are for one chart
  <ChartControls />,
  // @ts-expect-error -- only `useChartView` makes a view
  <ChartControls view={{}} />,
];
