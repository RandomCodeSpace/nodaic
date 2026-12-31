import { MeterColor, ShareMeter, Table, type Column } from '@nodaic/ui';
import type { ReactElement } from 'react';

interface Use {
  model: string;
  input: number;
  output: number;
  cache: number;
  isSum?: boolean;
}

const uses: readonly Use[] = [
  { model: 'Large', input: 90, output: 42, cache: 1160 },
  { model: 'Small', input: 12, output: 3, cache: 12 },
];

const sum: Use = { model: 'All models', input: 102, output: 45, cache: 1172, isSum: true };

const largest = Math.max(...uses.map(({ input, output, cache }) => input + output + cache));

const columns: readonly Column<Use>[] = [
  { key: 'model', header: 'Model', cell: ({ model }) => model },
  {
    key: 'share',
    header: 'Share',
    meter: true,
    cell: ({ input, output, cache, isSum }) =>
      isSum ? null : (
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
      sum={sum}
      rowKey={({ model }) => model}
    />
  );
}
