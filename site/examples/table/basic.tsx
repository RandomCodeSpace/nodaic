import { Table, Tag, type Column, type Tone } from '@nodaic/ui';
import type { ReactElement } from 'react';

interface Run {
  id: string;
  state: string;
  tone: Tone;
  time: string;
}

const runs: readonly Run[] = [
  { id: '#1482', state: 'Running', tone: 'info', time: '2:12' },
  { id: '#1481', state: 'Failed', tone: 'danger', time: '3:48' },
  { id: '#1480', state: 'Passed', tone: 'success', time: '4:06' },
];

const columns: readonly Column<Run>[] = [
  { key: 'id', header: 'Run', cell: (run) => run.id },
  { key: 'state', header: 'State', cell: (run) => <Tag tone={run.tone}>{run.state}</Tag> },
  { key: 'time', header: 'Time', cell: (run) => run.time, numeric: true },
];

export default function Runs(): ReactElement {
  return <Table caption="Runs" showCaption columns={columns} rows={runs} rowKey={(run) => run.id} />;
}
