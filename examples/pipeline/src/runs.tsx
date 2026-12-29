import {
  Calendar,
  DatePicker,
  DateRangePicker,
  TimeInput,
  defaultShortcuts,
  type DateRange,
} from '@nodaic/dates';
import { DataTable, type DataColumn, type RowAction } from '@nodaic/table';
import { Button, CopyIcon, Field, Tag, type Tone } from '@nodaic/ui';
import { useMemo, useState, type ReactElement } from 'react';

interface Run {
  id: string;
  number: number;
  pipeline: string;
  by: string;
  state: string;
  day: string;
  seconds: number;
  size: number | null;
  passed: boolean;
}

const pipelines = ['Release 2.4.0', 'Nightly build', 'Docs site', 'Dependency check', 'Load test'];
const causes = ['Merge to main', 'Schedule', 'By hand', 'Tag 2.3.1', 'Pull request 214'];
const states = ['Passed', 'Passed', 'Passed', 'Failed', 'Stopped', 'Running'];
const tones: Record<string, Tone> = {
  Passed: 'success',
  Failed: 'danger',
  Stopped: 'neutral',
  Running: 'info',
};

/** The same rows each time, so that the server and the browser make the same page. */
function makeRuns(count: number): readonly Run[] {
  let seed = 7;
  const next = (limit: number): number => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % limit;
  };
  return Array.from({ length: count }, (_, index) => {
    const state = states[next(states.length)] ?? '';
    return {
      id: `run-${String(count - index)}`,
      number: count - index,
      pipeline: pipelines[next(pipelines.length)] ?? '',
      by: causes[next(causes.length)] ?? '',
      state,
      day: new Date(Date.UTC(2026, 11, 29) - Math.floor(index / 40) * 86_400_000).toISOString().slice(0, 10),
      seconds: 40 + next(400),
      size: state === 'Passed' ? 380 + next(90) : null,
      passed: state === 'Passed',
    };
  });
}

const all = makeRuns(50_000);

const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

const columns: readonly DataColumn<Run>[] = [
  { key: 'run', header: 'Run', cell: (run) => `#${String(run.number)}`, value: (run) => run.number },
  {
    key: 'pipeline',
    header: 'Pipeline',
    cell: (run) => run.pipeline,
    value: (run) => run.pipeline,
    from: 's',
    filter: 'text',
  },
  {
    key: 'state',
    header: 'State',
    cell: (run) => <Tag tone={tones[run.state] ?? 'neutral'}>{run.state}</Tag>,
    value: (run) => run.state,
    filter: 'choice',
  },
  { key: 'by', header: 'Started by', cell: (run) => run.by, value: (run) => run.by, from: 'm' },
  {
    key: 'day',
    header: 'Day',
    cell: (run) => day.format(new Date(run.day)),
    value: (run) => run.day,
    from: 's',
  },
  {
    key: 'time',
    header: 'Time',
    cell: (run) => `${String(Math.floor(run.seconds / 60))}:${String(run.seconds % 60).padStart(2, '0')}`,
    value: (run) => run.seconds,
    numeric: true,
    from: 'm',
    filter: 'number',
  },
  {
    key: 'size',
    header: 'Size',
    cell: (run) => (run.size === null ? '–' : `${(run.size / 10).toFixed(1)} kB`),
    value: (run) => run.size,
    numeric: true,
    from: 'l',
  },
];

/** The example has no server, so an action does nothing. */
function done(): void {}

function detailFor(run: Run): ReactElement {
  return <p>The run {run.passed ? 'has no fault' : 'did not reach the end'}.</p>;
}

function actionsFor(run: Run): readonly RowAction[] {
  return [
    { label: `Copy the link to #${String(run.number)}`, icon: <CopyIcon />, onSelect: done },
    { label: 'Run again', onSelect: done },
    { label: 'Show the log', onSelect: done, disabled: run.state === 'Running' },
    { label: 'Delete', onSelect: done, danger: true },
  ];
}

export function Runs(): ReactElement {
  const [range, setRange] = useState<DateRange | null>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const rows = useMemo(
    () => (range ? all.filter((run) => run.day >= range.start && run.day <= range.end) : all),
    [range],
  );
  return (
    <main className="page">
      <h1>Runs</h1>
      <div className="fields">
        <DateRangePicker
          label="Days"
          value={range}
          onValueChange={setRange}
          shortcuts={defaultShortcuts}
          today="2026-12-29"
          max="2026-12-29"
          locale="en-GB"
        />
        <Field label="Next run">
          <DatePicker defaultValue="2027-01-04" min="2026-12-29" locale="en-GB" today="2026-12-29" />
        </Field>
        <Field label="Time">
          <TimeInput defaultValue="16:30" step={5} />
        </Field>
      </div>
      <DataTable
        caption="All runs"
        showCaption
        columns={columns}
        rows={rows}
        rowKey={(run) => run.id}
        searchable
        selectable
        selected={selected}
        onSelectedChange={setSelected}
        actions={actionsFor}
        exportName="runs.csv"
        tools={selected.length > 0 ? <Button variant="danger">Delete</Button> : null}
      />
      <DataTable
        caption="Runs of this month"
        showCaption
        columns={columns}
        rows={rows}
        rowKey={(run) => run.id}
        defaultSort={[{ key: 'time', direction: 'descending' }]}
        defaultPageSize={10}
        pageSizes={[10, 25, 50]}
        detail={detailFor}
      />
      <Calendar defaultValue="2026-12-29" locale="en-GB" today="2026-12-29" />
    </main>
  );
}
