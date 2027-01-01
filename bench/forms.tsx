// One usual form of each component, for the budgets and for the measures of time. The examples of the tests show each
// property. Where an application uses a component in long lists, or closed, its form is here.
import { cloneElement, type ReactElement } from 'react';
import * as chat from '../packages/chat/src/index.ts';
import { parts as chatParts } from '../packages/chat/tests/parts.tsx';
import * as dates from '../packages/dates/src/index.ts';
import * as table from '../packages/table/src/index.ts';
import * as ui from '../packages/ui/src/index.ts';
import { beside, inside, parts } from '../packages/ui/tests/parts.tsx';

export interface Form {
  /** The index makes an `id` that no other one has. */
  one: (index: number) => ReactElement;
  /** What all of them need around them. It counts for the first one only. */
  around?: (all: ReactElement) => ReactElement;
}

const nothing = (): void => undefined;
const code = Array.from({ length: 10 }, (_, line) => `const value${String(line)} = read(${String(line)});`);
const answer = [
  'The build failed, because one test waits for a server that is not there.',
  'The other tests passed. They need 40 seconds, and this one stops after 5 minutes.',
  'Start the server first, or leave the test out until the server is back.',
];
const files = Array.from({ length: 5 }, (_, row) => ({
  id: `file-${String(row)}.ts`,
  size: row * 12,
  time: `${String(row)} s`,
  state: 'passed',
  owner: 'Ada',
}));
const cells = ['id', 'size', 'time', 'state', 'owner'] as const;
const names = { id: 'File', size: 'Size', time: 'Time', state: 'State', owner: 'Owner' } as const;
const choices = [
  { value: 'a', label: 'One' },
  { value: 'b', label: 'Two' },
  { value: 'c', label: 'Three' },
];
const sections = choices.map(({ value, label }) => ({ value, label, content: <p>Text</p> }));
const items = (
  <>
    <ui.MenuItem onClick={nothing}>Copy</ui.MenuItem>
    <ui.MenuItem onClick={nothing}>Rename</ui.MenuItem>
  </>
);

const usual: Record<string, Form> = {
  Setting: {
    one: () => (
      <ui.Setting icon={<ui.ArchiveIcon />} title="Backups" help="Copies your files." more="Each night." />
    ),
    around: (all) => <ui.SettingGroup>{all}</ui.SettingGroup>,
  },
  Button: { one: () => <ui.Button onClick={nothing}>Save</ui.Button> },
  ChoiceMenu: {
    one: () => (
      <ui.ChoiceMenu
        label="Printer"
        searchLabel="Search printers"
        trigger={<ui.Button>Printer</ui.Button>}
        groups={[{ options: choices }]}
        defaultValue="a"
      />
    ),
  },
  CodeBlock: { one: () => <ui.CodeBlock label="Code" code={code.join('\n')} /> },
  CodeFiles: {
    one: () => <ui.CodeFiles label="Files" files={[{ path: 'src/session.ts', code }]} />,
  },
  ConfirmDialog: {
    one: () => (
      <ui.ConfirmDialog
        trigger={<ui.Button>Delete</ui.Button>}
        title="Delete the file?"
        confirmLabel="Delete"
        onConfirm={nothing}
      />
    ),
  },
  Dialog: {
    one: () => (
      <ui.Dialog trigger={<ui.Button>Rename</ui.Button>} title="Rename">
        Text
      </ui.Dialog>
    ),
  },
  Drawer: {
    one: () => (
      <ui.Drawer trigger={<ui.Button>Details</ui.Button>} title="Details">
        Text
      </ui.Drawer>
    ),
  },
  Field: {
    one: () => (
      <ui.Field label="Name">
        <ui.TextInput />
      </ui.Field>
    ),
  },
  Menu: { one: () => <ui.Menu trigger={<ui.Button>More</ui.Button>}>{items}</ui.Menu> },
  Popover: {
    one: () => (
      <ui.Popover trigger={<ui.Button>Filter</ui.Button>} title="Filter">
        Text
      </ui.Popover>
    ),
  },
  Prose: {
    one: () => (
      <ui.Prose>
        {answer.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </ui.Prose>
    ),
  },
  Row: {
    one: () => (
      <ui.Row
        mark={<ui.Dot tone="info" label="Runs" />}
        detail="Changed by Ada"
        end="14:02"
        actions={[
          { label: 'Rename', icon: <ui.CopyIcon />, onClick: nothing },
          { label: 'Remove', icon: <ui.CloseIcon />, onClick: nothing },
        ]}
        onClick={nothing}
      >
        report.pdf
      </ui.Row>
    ),
    around: (all) => <ui.RowList label="Files">{all}</ui.RowList>,
  },
  SearchDialog: {
    one: () => (
      <ui.SearchDialog
        label="Search in all files"
        trigger={<ui.Button>Search</ui.Button>}
        query=""
        onQueryChange={nothing}
        onTake={nothing}
        options={choices}
      />
    ),
  },
  Select: { one: () => <ui.Select aria-label="Size" defaultValue="b" options={choices} /> },
  Table: {
    one: () => (
      <ui.Table
        caption="Files"
        columns={cells.map((key) => ({
          key,
          header: names[key],
          cell: (row: (typeof files)[number]) => row[key],
        }))}
        rows={files}
        rowKey={(row) => row.id}
      />
    ),
  },
  Tabs: {
    one: () => <ui.Tabs label="Sections" options={sections} />,
  },
  Tooltip: {
    one: () => (
      <ui.Tooltip text="Run it again">
        <ui.Button onClick={nothing}>Run</ui.Button>
      </ui.Tooltip>
    ),
  },
  Message: {
    one: () => (
      <chat.Message
        from="assistant"
        actions={<chat.MessageActions copy="The answer" onAgain={nothing} />}
        actionsPlace="over"
      >
        {answer.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </chat.Message>
    ),
  },
  'Message of a user': {
    one: () => (
      <chat.Message from="user" actions={<chat.MessageActions copy="A question" />} actionsPlace="over">
        Why did the build fail?
      </chat.Message>
    ),
  },
  Step: {
    one: () => (
      <chat.Step title="Read" file="src/session.ts" result="412 lines" detail="The content of the file" />
    ),
    around: (all) => <chat.StepList>{all}</chat.StepList>,
  },
  Sources: {
    one: (index) => (
      <chat.Sources
        id={`source-${String(index)}`}
        sources={[
          { title: 'Run 1482', href: 'https://example.com/runs/1482', detail: 'example.com' },
          { title: 'Run 1483', href: 'https://example.com/runs/1483', detail: 'example.com' },
        ]}
      />
    ),
  },
  Composer: { one: () => <chat.Composer placeholder="Ask a question" onSend={nothing} onFiles={nothing} /> },
  DataTable: {
    one: () => (
      <table.DataTable
        caption="Files"
        columns={cells.map((key) => ({
          key,
          header: names[key],
          cell: (row: (typeof files)[number]) => row[key],
          value: (row: (typeof files)[number]) => row[key],
        }))}
        rows={files}
        rowKey={(row) => row.id}
      />
    ),
  },
  Calendar: { one: () => <dates.Calendar defaultValue="2026-12-16" today="2026-12-29" /> },
  DatePicker: { one: () => <dates.DatePicker aria-label="Day" defaultValue="2026-12-29" /> },
  DateRangePicker: {
    one: () => (
      <dates.DateRangePicker label="Days" defaultValue={{ start: '2026-12-01', end: '2026-12-29' }} />
    ),
  },
  TimeInput: { one: () => <dates.TimeInput aria-label="Time" defaultValue="16:30" /> },
  // All icons have the same form.
  CopyIcon: { one: () => <ui.CopyIcon /> },
};

const examples: Record<string, Form> = {
  ...Object.fromEntries(
    Object.entries({ ...parts, ...chatParts }).map(([name, part]) => [name, { one: () => part }]),
  ),
  ...Object.fromEntries(
    Object.entries(inside).map(([name, [part, around]]) => [name, { one: () => part, around }]),
  ),
  // Parts that name each other. The other one is there one time.
  ...Object.fromEntries(
    Object.entries(beside).map(([name, other]) => [
      name,
      {
        one: () => new Map(Object.entries(parts)).get(name) ?? <></>,
        around: (all: ReactElement) => (
          <>
            {other}
            {all}
          </>
        ),
      },
    ]),
  ),
};

export const forms: Record<string, Form> = { ...examples, ...usual };

/** Only words for other components, without an element or a cost of their own. */
const words = new Set(['ChatTranslation', 'TableTranslation', 'DatesTranslation']);

/** The components that an application can import, and that have no form here. */
export const missing: string[] = [ui, chat, table, dates]
  .flatMap((all) => Object.keys(all))
  .filter((name) => /^[A-Z]/.test(name) && !name.endsWith('Icon') && !words.has(name) && !(name in forms));

let last: { form?: Form; parts: ReactElement[] } = { parts: [] };

/**
 * This many of them, beside each other. `changed` gives the last one a different text or attribute. The others stay the same
 * elements, so React does not draw them again.
 */
export function draw(form: Form, count: number, changed = 0): ReactElement {
  if (last.form !== form || last.parts.length !== count)
    last = {
      form,
      parts: Array.from({ length: count }, (_, index) => cloneElement(form.one(index), { key: index })),
    };
  const { parts: same } = last;
  const all = (
    <>{changed === 0 ? same : [...same.slice(0, -1), change(form.one(count - 1), count - 1, changed)]}</>
  );
  return form.around ? form.around(all) : all;
}

function change(part: ReactElement, key: number, changed: number): ReactElement {
  const { props } = part;
  const text =
    typeof props === 'object' && props !== null && 'children' in props ? props.children : undefined;
  const own = { key, 'data-changed': changed };
  return typeof text === 'string'
    ? cloneElement(part, own, `${text} ${String(changed)}`)
    : cloneElement(part, own);
}
