import { MeterColor, ShareMeter, Table, type Column } from '@nodaic/ui';
import type { ReactElement } from 'react';

const uses = [
  { model: 'Large', input: 90, output: 42, cache: 1160 },
  { model: 'Small', input: 12, output: 3, cache: 12 },
];

const largest = Math.max(...uses.map(({ input, output, cache }) => input + output + cache));

const columns: readonly Column<(typeof uses)[number]>[] = [
  { key: 'model', header: 'Model', cell: ({ model }) => model },
  {
    key: 'share',
    header: 'Share',
    meter: true,
    cell: ({ input, output, cache }) => (
      <ShareMeter
        decorative
        tone="neutral"
        whole={largest}
        parts={[
          { label: 'Input', value: input },
          { label: 'Output', value: output },
          { label: 'Cache', value: cache },
        ]}
      />
    ),
  },
  {
    key: 'input',
    header: [<MeterColor key="color" part={1} tone="neutral" />, 'Input'],
    numeric: true,
    cell: ({ input }) => input,
  },
  {
    key: 'output',
    header: [<MeterColor key="color" part={2} tone="neutral" />, 'Output'],
    numeric: true,
    cell: ({ output }) => output,
  },
  {
    key: 'cache',
    header: [<MeterColor key="color" part={3} tone="neutral" />, 'Cache'],
    numeric: true,
    cell: ({ cache }) => cache,
  },
];

export default function Tokens(): ReactElement {
  return (
    <Table
      plain
      caption="Thousands of tokens today"
      columns={columns}
      rows={uses}
      rowKey={({ model }) => model}
    />
  );
}
