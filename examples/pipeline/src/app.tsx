import { Graph, type GraphEdge, type GraphNode } from '@nodaic/graph';
import {
  Actions,
  Bar,
  Button,
  Checkbox,
  Combobox,
  Dialog,
  DialogClose,
  Dot,
  Field,
  Group,
  Menu,
  MenuItem,
  MenuRadioGroup,
  MenuSeparator,
  Meter,
  NavItem,
  NavList,
  NavTabs,
  Note,
  Progress,
  SearchInput,
  Segmented,
  Select,
  Shell,
  Spacer,
  Switch,
  Table,
  Tag,
  TextInput,
  toast,
  Toaster,
  Tooltip,
  TooltipProvider,
  type Column,
  type Tone,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

interface Pipeline {
  id: string;
  name: string;
  last: string;
  tone: Tone;
  state: string;
}

const pipelines: readonly Pipeline[] = [
  { id: 'release', name: 'Release 2.4.0', last: '6 min', tone: 'info', state: 'Running' },
  { id: 'nightly', name: 'Nightly build', last: '02:00', tone: 'success', state: 'Passed' },
  { id: 'docs', name: 'Docs site', last: 'Mon', tone: 'danger', state: 'Failed' },
  { id: 'dependencies', name: 'Dependency check', last: 'Sun', tone: 'success', state: 'Passed' },
  { id: 'load', name: 'Load test', last: '12 Dec', tone: 'neutral', state: 'Not started' },
];

interface Run {
  id: string;
  by: string;
  state: string;
  tone: Tone;
  steps: string;
  time: string;
  size: string;
}

const runs: readonly Run[] = [
  {
    id: '#1482',
    by: 'Merge to main',
    state: 'Running',
    tone: 'info',
    steps: '6 of 8',
    time: '2:12',
    size: '–',
  },
  {
    id: '#1481',
    by: 'Merge to main',
    state: 'Failed',
    tone: 'danger',
    steps: '7 of 8',
    time: '3:48',
    size: '41.2 kB',
  },
  {
    id: '#1480',
    by: 'Schedule',
    state: 'Passed',
    tone: 'success',
    steps: '8 of 8',
    time: '4:06',
    size: '41.0 kB',
  },
  {
    id: '#1479',
    by: 'Tag 2.3.1',
    state: 'Passed',
    tone: 'success',
    steps: '8 of 8',
    time: '4:11',
    size: '40.9 kB',
  },
  { id: '#1478', by: 'By hand', state: 'Stopped', tone: 'neutral', steps: '3 of 8', time: '0:52', size: '–' },
];

const columns: readonly Column<Run>[] = [
  { key: 'run', header: 'Run', cell: (run) => run.id },
  { key: 'by', header: 'Started by', cell: (run) => run.by, from: 's' },
  { key: 'state', header: 'State', cell: (run) => <Tag tone={run.tone}>{run.state}</Tag> },
  { key: 'steps', header: 'Steps', cell: (run) => run.steps, numeric: true, from: 'm' },
  { key: 'time', header: 'Time', cell: (run) => run.time, numeric: true },
  { key: 'size', header: 'Size', cell: (run) => run.size, numeric: true, from: 'm' },
];

const column = 178;
const steps: readonly GraphNode[] = [
  { id: 'fetch', label: 'Fetch source', detail: '4 s', tone: 'success', position: { x: 0, y: 92 } },
  { id: 'install', label: 'Install', detail: '21 s', tone: 'success', position: { x: column, y: 92 } },
  { id: 'types', label: 'Type check', detail: '18 s', tone: 'success', position: { x: column * 2, y: 0 } },
  {
    id: 'unit',
    label: 'Unit tests',
    detail: '412 passed',
    tone: 'success',
    position: { x: column * 2, y: 92 },
  },
  {
    id: 'browser',
    label: 'Browser tests',
    detail: '18 of 24',
    tone: 'info',
    position: { x: column * 2, y: 184 },
  },
  { id: 'build', label: 'Build', detail: '41.2 kB', tone: 'success', position: { x: column * 3, y: 0 } },
  {
    id: 'access',
    label: 'Accessibility',
    detail: '1 fault',
    tone: 'danger',
    position: { x: column * 3, y: 92 },
  },
  {
    id: 'publish',
    label: 'Publish',
    detail: 'Waits for 2 steps',
    tone: 'neutral',
    position: { x: column * 4, y: 138 },
  },
];

const ways: readonly GraphEdge[] = [
  { from: 'fetch', to: 'install', tone: 'success' },
  { from: 'install', to: 'types', tone: 'success' },
  { from: 'install', to: 'unit', tone: 'success' },
  { from: 'install', to: 'browser', tone: 'info' },
  { from: 'types', to: 'build', tone: 'success' },
  { from: 'unit', to: 'access', tone: 'danger' },
  { from: 'build', to: 'publish', open: true },
  { from: 'access', to: 'publish', open: true },
  { from: 'browser', to: 'publish', open: true },
];

const browsers = [
  { value: 'both', label: 'Chromium and WebKit' },
  { value: 'chromium', label: 'Chromium only' },
  { value: 'firefox', label: 'Firefox only' },
  'line',
  { value: 'edge', label: 'Edge (not installed)', disabled: true },
] as const;

const branches = [
  { value: 'main', label: 'main', detail: 'Updated today' },
  { value: 'next', label: 'next', detail: 'Release candidate' },
];

export function App(): ReactElement {
  return (
    <TooltipProvider>
      <Toaster />
      <Page />
    </TooltipProvider>
  );
}

function Page(): ReactElement {
  return (
    <Shell
      bar={
        <Bar
          brand={
            <>
              <Mark />
              <span>Nodaic</span>
            </>
          }
        >
          <NavTabs aria-label="Main">
            <a href="#pipeline" aria-current="page">
              Pipeline
            </a>
            <a href="#runs">Runs</a>
            <a href="#artifacts">Artifacts</a>
            <a href="#settings">Settings</a>
          </NavTabs>
          <Spacer />
          <SearchInput label="Find a step or a run" placeholder="Find a step or a run" className="search" />
          <Tooltip text="Starts all steps again">
            <Button>Run again</Button>
          </Tooltip>
          <Publish />
        </Bar>
      }
      rail={<Rail />}
      panel={<Panel />}
    >
      <h1 className="nd-hidden">Release 2.4.0</h1>
      <View />
      <Table
        className="runs"
        caption="Runs of this pipeline"
        columns={columns}
        rows={runs}
        rowKey={(run) => run.id}
        current="#1482"
      />
    </Shell>
  );
}

function Publish(): ReactElement {
  return (
    <Dialog
      size="small"
      trigger={<Button variant="primary">Publish 2.4.0</Button>}
      title="Publish 2.4.0"
      description="All people who use the package get this version."
      actions={
        <>
          <DialogClose>Not now</DialogClose>
          <DialogClose
            variant="primary"
            onClick={() => toast({ title: 'Version 2.4.0 is published', tone: 'success' })}
          >
            Publish
          </DialogClose>
        </>
      }
    />
  );
}

function RunMenu(): ReactElement {
  return (
    <Menu align="end" trigger={<Button size="small">Run actions</Button>}>
      <MenuItem>Run again</MenuItem>
      <MenuRadioGroup
        label="Browsers"
        defaultValue="all"
        options={[
          { value: 'all', label: 'All browsers' },
          { value: 'one', label: 'Chromium only' },
        ]}
      />
      <MenuSeparator />
      <MenuItem danger>Stop the run</MenuItem>
    </Menu>
  );
}

function Mark(): ReactElement {
  return (
    <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true" className="mark">
      <path d="M2 18V8a6 6 0 0 1 6-6h16a6 6 0 0 1 3.476 1.11L17.192 13.394A7 7 0 0 0 6.072 18z" />
      <path d="M2 20h4.072A7 7 0 0 0 12 25.928V30H8a6 6 0 0 1-6-6z" />
      <path d="M14 30v-4.072a7 7 0 0 0 4.606-11.12L28.89 4.524A6 6 0 0 1 30 8v16a6 6 0 0 1-6 6z" />
      <circle cx="13" cy="19" r="5" />
    </svg>
  );
}

function View(): ReactElement {
  return (
    <div className="view">
      <div className="tools">
        <Segmented
          aria-label="View"
          defaultValue="graph"
          options={[
            { value: 'graph', label: 'Graph' },
            { value: 'table', label: 'Table' },
            { value: 'log', label: 'Log' },
          ]}
        />
        <RunMenu />
      </div>
      <Graph
        label="Steps of the pipeline"
        className="graph"
        nodes={steps}
        edges={ways}
        defaultSelected={['browser']}
      />
    </div>
  );
}

function Rail(): ReactElement {
  return (
    <>
      <NavList title="Pipelines">
        {pipelines.map(({ id, name, last, tone, state }) => (
          <NavItem
            key={id}
            href={`#${id}`}
            current={id === 'release'}
            mark={<Dot tone={tone} label={state} />}
            detail={last}
          >
            {name}
          </NavItem>
        ))}
      </NavList>
      <Group title="Show steps">
        <Checkbox defaultChecked detail={5}>
          Passed
        </Checkbox>
        <Checkbox defaultChecked detail={1}>
          Running
        </Checkbox>
        <Checkbox defaultChecked detail={1}>
          Failed
        </Checkbox>
        <Checkbox detail={3}>Skipped</Checkbox>
      </Group>
      <Group title="Budget">
        <Meter label="Budget" value={124} max={200} valueText="124 of 200 minutes" />
        <p className="small">
          <strong>124 min</strong> of 200 used in December
        </p>
      </Group>
    </>
  );
}

function Panel(): ReactElement {
  const [parts, setParts] = useState('4');
  return (
    <>
      <Group title="Browser tests" size="large" aside={<Tag tone="info">Running</Tag>}>
        <Progress label="Browser tests" value={18} max={24} valueText="18 of 24 parts" />
        <p className="small">
          <strong>18</strong> of 24 parts, about 40 s left
        </p>
      </Group>
      <div className="settings">
        <Field label="Name">
          <TextInput defaultValue="Browser tests" />
        </Field>
        <Field label="Browser">
          <Select options={browsers} defaultValue="both" />
        </Field>
        <Field label="Branch">
          <Combobox options={branches} defaultValue="main" />
        </Field>
        <div>
          <Switch defaultChecked>Retry one time after a failure</Switch>
          <Switch>Stop the run if this fails</Switch>
        </div>
        <Segmented
          wide
          label="Parts at the same time"
          value={parts}
          onValueChange={setParts}
          options={['1', '2', '4', '8'].map((value) => ({ value, label: value }))}
        />
        <Note tone="danger" title="One fault in Accessibility">
          The label of the Save button has a contrast of 3.9:1. It must be 4.5:1 or more.
        </Note>
      </div>
      <Actions>
        <Button variant="danger">Stop step</Button>
        <Spacer />
        <Button>Cancel</Button>
        <Button variant="primary">Save</Button>
      </Actions>
    </>
  );
}
