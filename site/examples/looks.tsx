import {
  Actions,
  Button,
  Checkbox,
  Dot,
  Field,
  Group,
  Note,
  Progress,
  Segmented,
  Select,
  Switch,
  Table,
  Tag,
  Theme,
  type Column,
  type Tone,
} from '@nodaic/ui';
import { type ReactElement } from 'react';
import './looks.css';

interface Run {
  id: string;
  tone: Tone;
  state: string;
  time: string;
}

const runs: readonly Run[] = [
  { id: '#1482', tone: 'info', state: 'Running', time: '2:12' },
  { id: '#1481', tone: 'danger', state: 'Failed', time: '3:48' },
  { id: '#1480', tone: 'success', state: 'Passed', time: '4:06' },
];

const columns: readonly Column<Run>[] = [
  { key: 'id', header: 'Run', cell: (run) => run.id },
  { key: 'state', header: 'State', cell: (run) => <Tag tone={run.tone}>{run.state}</Tag> },
  { key: 'time', header: 'Time', cell: (run) => run.time, numeric: true },
];

const passed = <Dot tone="success" label="All passed" />;

/** The same component two times. Only `look` is different. */
export default function Looks(): ReactElement {
  return (
    <div className="looks">
      <Theme look="paper">
        <Release />
      </Theme>
      <Theme look="transit">
        <Release />
      </Theme>
    </div>
  );
}

function Release(): ReactElement {
  return (
    <div className="looks-part">
      <Group title="Release 2.4.0" size="large" aside={<Tag tone="info">Running</Tag>}>
        <Progress label="Release 2.4.0" value={18} max={24} valueText="18 of 24 steps" />
        <Segmented
          wide
          aria-label="View"
          defaultValue="runs"
          options={[
            { value: 'runs', label: 'Runs' },
            { value: 'log', label: 'Log' },
            { value: 'files', label: 'Files' },
          ]}
        />
      </Group>
      <Table caption="Runs" columns={columns} rows={runs} rowKey={(run) => run.id} current="#1482" />
      <Field label="Browser">
        <Select
          defaultValue="all"
          options={[
            { value: 'all', label: 'All browsers' },
            { value: 'chromium', label: 'Chromium only' },
          ]}
        />
      </Field>
      <div>
        <Switch defaultChecked>Retry one time after a failure</Switch>
        <Checkbox defaultChecked detail={passed}>
          Accessibility
        </Checkbox>
      </div>
      <Note tone="warning" title="Almost out of minutes">
        124 of 200 minutes are used in December.
      </Note>
      <Actions>
        <Button variant="primary">Publish</Button>
        <Button>Run again</Button>
        <Button variant="danger">Stop</Button>
      </Actions>
    </div>
  );
}
