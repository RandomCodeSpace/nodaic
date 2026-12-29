import type { DataColumn } from '@nodaic/table';
import { Tag } from '@nodaic/ui';

export interface Run {
  id: string;
  branch: string;
  state: 'Passed' | 'Failed' | 'Running';
  by: string;
  seconds: number;
  day: string;
}

const tones = { Passed: 'success', Failed: 'danger', Running: 'info' } as const;

export const runs: readonly Run[] = [
  { id: '#1482', branch: 'main', state: 'Running', by: 'Amara Diallo', seconds: 132, day: '2026-12-29' },
  { id: '#1481', branch: 'feat/login', state: 'Failed', by: 'Jon Bell', seconds: 228, day: '2026-12-29' },
  { id: '#1480', branch: 'main', state: 'Passed', by: 'Priya Nair', seconds: 246, day: '2026-12-28' },
  { id: '#1479', branch: 'fix/search', state: 'Passed', by: 'Mateo Cruz', seconds: 201, day: '2026-12-27' },
  { id: '#1478', branch: 'main', state: 'Passed', by: 'Lin Wei', seconds: 255, day: '2026-12-23' },
];

export const columns: readonly DataColumn<Run>[] = [
  { key: 'id', header: 'Run', value: (run) => run.id, cell: (run) => run.id },
  {
    key: 'branch',
    header: 'Branch',
    from: 's',
    value: (run) => run.branch,
    cell: (run) => run.branch,
  },
  {
    key: 'state',
    header: 'State',
    value: (run) => run.state,
    cell: (run) => <Tag tone={tones[run.state]}>{run.state}</Tag>,
  },
  {
    key: 'seconds',
    header: 'Seconds',
    numeric: true,
    from: 'm',
    value: (run) => run.seconds,
    cell: (run) => run.seconds,
  },
];
