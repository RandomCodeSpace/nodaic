import { createRef, type ReactElement, type RefAttributes } from 'react';
import * as ui from '../src/index.ts';

const rows = [{ id: 'a', size: 1 }];
const nothing = (): void => undefined;
const sharedMenu: ui.MenuLink = {
  id: 'shared',
  button: (key) => ({ 'data-nd-menu': `shared ${key}`, 'aria-haspopup': 'menu', 'aria-expanded': false }),
  area: (key) => ({ 'data-nd-area': `shared ${key}` }),
};
const choiceField = createRef<HTMLInputElement>();

const picture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>')}`;

/** One example of each component. The server test fails if a component is not in this list. */
export const parts: Partial<Record<keyof typeof ui, ReactElement<RefAttributes<Element>>>> = {
  AnswerButtons: (
    <ui.AnswerButtons
      aria-label="Keep the old files?"
      onAnswer={nothing}
      options={[
        { value: 'keep', label: 'Keep them', detail: 'They need 2 GB.', recommended: true },
        { value: 'remove', label: 'Remove them', warning: 'For ever.', detail: 'Nobody can get them back.' },
      ]}
    />
  ),
  Avatar: <ui.Avatar name="Ada Lovelace" />,
  AvatarGroup: (
    <ui.AvatarGroup label="Members" max={2}>
      <ui.Avatar name="Ada Lovelace" />
      <ui.Avatar name="Alan Turing" />
      <ui.Avatar name="Grace Hopper" />
    </ui.AvatarGroup>
  ),
  BackProvider: (
    <ui.BackProvider>
      <ui.Button>Save</ui.Button>
    </ui.BackProvider>
  ),
  Banner: (
    <ui.Banner tone="warning" title="Maintenance" actions={<ui.Link href="/plan">See the plan</ui.Link>}>
      The service stops on Sunday.
    </ui.Banner>
  ),
  Breadcrumbs: (
    <ui.Breadcrumbs
      items={[
        { href: '/', label: 'Home' },
        { href: '/runs', label: 'Runs' },
      ]}
    />
  ),
  Button: <ui.Button busy>Save</ui.Button>,
  ButtonGroup: (
    <ui.ButtonGroup label="Zoom">
      <ui.Button>In</ui.Button>
      <ui.Button>Out</ui.Button>
    </ui.ButtonGroup>
  ),
  ButtonLink: <ui.ButtonLink href="/start">Start</ui.ButtonLink>,
  Card: (
    <ui.Card title="Release" aside={<ui.Tag>New</ui.Tag>}>
      <p data-own-content>Text</p>
    </ui.Card>
  ),
  Carousel: (
    <ui.Carousel label="Reports">
      <p data-own-content>Daily report</p>
      <p data-own-content>Monthly report</p>
    </ui.Carousel>
  ),
  Checkbox: (
    <ui.Checkbox mixed detail={3}>
      All
    </ui.Checkbox>
  ),
  CheckboxGroup: (
    <ui.CheckboxGroup
      label="Parts"
      defaultValue={['docs']}
      options={[
        { value: 'docs', label: 'Documentation', help: 'All pages' },
        { value: 'code', label: 'Code', detail: '12' },
      ]}
    />
  ),
  ChoiceButton: (
    <ui.ChoiceButton
      icon={<ui.FileIcon />}
      marks={[
        { shape: 'shield', tone: 'success', icon: <ui.CheckIcon />, label: 'Checked' },
        { shape: 'circle', tone: 'attention', icon: '!', label: 'Low ink' },
      ]}
      detail="A4"
    >
      Office printer
    </ui.ChoiceButton>
  ),
  ChoiceMenu: (
    <ui.ChoiceMenu
      defaultOpen
      label="Printer"
      searchLabel="Search printers"
      trigger={<ui.Button>Office printer</ui.Button>}
      defaultValue="office"
      groups={[
        {
          label: 'Second floor',
          hint: 'pages a minute',
          options: [
            {
              value: 'office',
              label: 'Office printer',
              icon: <ui.FileIcon />,
              mark: <ui.StarIcon />,
              hint: 30,
            },
            { value: 'photo', label: 'Photo printer', note: 'It needs photo paper.' },
            { value: 'old', label: 'Old printer', disabled: true, reason: 'No paper' },
          ],
        },
      ]}
      values={(printer) =>
        printer === 'office'
          ? [
              {
                label: 'Paper',
                value: 'a4',
                onValueChange: nothing,
                options: [
                  { value: 'a4', label: 'A4', hint: 'Default' },
                  { value: 'a3', label: 'A3', disabled: true, reason: 'Not in the tray' },
                ],
              },
            ]
          : []
      }
      foot="2 hidden printers"
      settings={[
        {
          label: 'Color',
          value: 'black',
          onValueChange: nothing,
          options: [
            { value: 'black', label: 'Black' },
            { value: 'full', label: 'Full color', icon: <ui.AlertIcon />, tone: 'attention' },
          ],
          note: 'Uses only black ink.',
          warning: 'The ink is low.',
        },
        {
          label: 'Who takes the pages',
          hideLabel: true,
          showIcons: true,
          info: 'The printer waits for your card.',
          value: 'me',
          onValueChange: nothing,
          options: [
            { value: 'me', label: 'Only me', icon: <ui.ShieldIcon />, iconTone: 'success' },
            { value: 'all', label: 'Everybody', icon: <ui.AlertIcon />, iconTone: 'attention' },
          ],
        },
        { label: 'Staple', beside: true, checked: false, onCheckedChange: nothing },
        { text: '2 jobs wait', actions: <ui.Link href="/jobs">Show</ui.Link> },
        { label: 'Two sides', detail: 'saves paper', checked: true, onCheckedChange: nothing },
      ]}
    />
  ),
  ChoiceCards: (
    <ui.ChoiceCards
      multiple
      label="Checks"
      defaultValue={['unit']}
      options={[
        { value: 'unit', label: 'Unit tests', detail: 'Fast, for each change', icon: <ui.CheckIcon /> },
        { value: 'load', label: 'Load test', disabled: true },
      ]}
    />
  ),
  ChoiceList: (
    <ui.ChoiceList
      label="Folders"
      title="2 folders"
      note="Press Enter to open a folder."
      hints={[{ keys: 'Enter', label: 'Open' }]}
      arrow
      defaultValue="src"
      onTake={() => undefined}
      options={[
        { value: 'src', label: 'src', mark: <ui.Dot />, detail: 'Changed today', end: '4', group: 'Work' },
        { value: 'old', label: 'old', disabled: true, reason: 'You cannot read it.' },
      ]}
    />
  ),
  Code: <ui.Code>pnpm build</ui.Code>,
  CodeFiles: (
    <ui.CodeFiles
      label="Changes"
      files={[
        {
          path: 'src/session.ts',
          oldPath: 'src/store.ts',
          status: 'renamed',
          hunks: [
            {
              oldStart: 12,
              newStart: 12,
              title: 'function create()',
              lines: [
                { kind: 'context', text: 'const session = {' },
                { kind: 'removed', text: '  minutes: 30,' },
                { kind: 'added', text: '  minutes: 45,' },
                { kind: 'context', text: '};' },
                { kind: 'no-newline' },
              ],
            },
          ],
        },
        {
          path: 'src/start.ts',
          code: 'const minutes = 45;\nstart(minutes);\nend();\n',
          addedLines: [1],
          removedLines: [[3, 3]],
          gone: [
            { before: 2, lines: ['wait(minutes);'] },
            { before: 4, lines: ['a', 'b'] },
          ],
        },
        { path: 'src/large.ts', state: 'large' },
      ]}
      aside={() => <ui.Button size="small">Open</ui.Button>}
      onNeedLines={() => undefined}
      onMoreLines={() => undefined}
      hunkActions={() => [
        { label: 'Copy', icon: <ui.CopyIcon />, onClick: () => undefined },
        {
          label: 'Revert',
          icon: <ui.ArrowLeftIcon />,
          onClick: () => undefined,
          offReason: 'A different part is being reverted',
        },
      ]}
      onLinesPress={() => undefined}
      places={[{ id: 'a', path: 'src/session.ts', side: 'new', line: 13 }]}
      renderPlace={() => 'Is this long enough?'}
    />
  ),
  CodeBlock: (
    <ui.CodeBlock
      title="example.ts"
      aside={<ui.Tag>Draft</ui.Tag>}
      code={'const size = 12;\nprint(size);'}
      marked={[2]}
      lineNumbers
    />
  ),
  ShellBlock: (
    <ui.ShellBlock
      label="The build"
      running
      entries={[{ command: 'pnpm install', output: 'Done in 4.1s' }, { command: 'pnpm build --mode "a"' }]}
    />
  ),
  CommandLog: (
    <ui.CommandLog
      label="The terminal"
      entries={[
        { id: 'a', command: 'pnpm build', output: 'built 214 pages\n', result: '1.9 s' },
        {
          id: 'b',
          command: 'pnpm check --all',
          output: ['3 pages', '1 fault'],
          state: 'failed',
          result: 'exit 1',
        },
      ]}
      actions={<ui.Button size="small">Send</ui.Button>}
    />
  ),
  CommandPrompt: <ui.CommandPrompt label="Command" value="" onValueChange={nothing} onRun={nothing} />,
  ColorChoice: (
    <ui.ColorChoice
      label="Color of the label"
      defaultValue="blue"
      options={[
        { value: 'blue', label: 'Blue', series: 1 },
        { value: 'sand', label: 'Sand', color: '#e8dcc0' },
        { value: 'red', label: 'Red', series: 8, disabled: true },
      ]}
    />
  ),
  ColorInput: (
    <ui.ColorInput
      aria-label="Color"
      defaultValue="#1b51a5"
      options={[
        { value: '#1b51a5', label: 'Blue' },
        { value: '#1f6b47', label: 'Green' },
      ]}
    />
  ),
  Combobox: (
    <ui.Combobox
      aria-label="Branch"
      name="branch"
      defaultValue="a"
      options={[{ value: 'a', label: 'main', detail: 'Updated today' }]}
    />
  ),
  CommandPalette: (
    <ui.CommandPalette
      label="Find a command"
      options={[{ id: 'save', label: 'Save', run: () => undefined }]}
    />
  ),
  ConfirmDialog: (
    <ui.ConfirmDialog
      defaultOpen
      trigger={<ui.Button variant="danger">Delete</ui.Button>}
      title="Delete the file?"
      confirmLabel="Delete"
      variant="danger"
      onConfirm={() => {}}
    />
  ),
  ContextMenu: (
    <ui.ContextMenu trigger={<ui.Button>Area</ui.Button>}>
      <ui.MenuItem>Copy</ui.MenuItem>
    </ui.ContextMenu>
  ),
  Covered: (
    <ui.Covered value={false}>
      <ui.Button>Save</ui.Button>
    </ui.Covered>
  ),
  CutText: <ui.CutText>feature/keep-the-order-of-a-queue</ui.CutText>,
  CopyButton: <ui.CopyButton text="abc" />,
  CornerNotice: (
    <ui.CornerNotice title="Allow messages?" actions={<ui.Button>Allow</ui.Button>}>
      You get one when a run ends.
    </ui.CornerNotice>
  ),
  CountFilter: (
    <ui.CountFilter
      label="Show only"
      defaultValue="work"
      options={[
        { value: 'work', label: 'running', count: 4, tone: 'work' },
        { value: 'ended', label: 'ended', count: 34 },
      ]}
    />
  ),
  Count: (
    <ui.Count count={120} label="120 new messages">
      <ui.Button>Messages</ui.Button>
    </ui.Count>
  ),
  DescriptionList: (
    <ui.DescriptionList
      items={[
        { key: 'owner', label: 'Owner', value: 'Ada' },
        { key: 'size', label: 'Size', value: '12 MB' },
      ]}
    />
  ),
  Dialog: (
    <ui.Dialog defaultOpen trigger={<ui.Button>Rename</ui.Button>} title="Rename">
      Text
    </ui.Dialog>
  ),
  Disclosure: (
    <ui.Disclosure summary="More" name="faq" defaultOpen>
      Text
    </ui.Disclosure>
  ),
  DocumentTabPanel: (
    <ui.DocumentTabPanel tabs="documents" value="b">
      <p data-own-content>Text</p>
    </ui.DocumentTabPanel>
  ),
  DocumentTabs: (
    <ui.DocumentTabs
      id="documents"
      label="Open files"
      value="b"
      onValueChange={nothing}
      onClose={nothing}
      options={[
        { value: 'a', label: 'Overview', fixed: true },
        { value: 'b', label: 'component-list.tsx', tooltip: 'src/component-list.tsx', detail: '3/7' },
      ]}
    />
  ),
  Dot: <ui.Dot tone="danger" label="Failed" />,
  TaskList: (
    <ui.TaskList
      label="Tasks"
      defaultOpen
      tasks={[
        { id: 'a', title: 'Read the page', state: 'done', end: '14:02' },
        { id: 'b', title: 'Check the colors', state: 'running' },
        { id: 'c', title: 'Run the tests', state: 'waiting', detail: 'Waits for: Check the colors' },
        { id: 'd', title: 'Write the answer', state: 'open' },
      ]}
    />
  ),
  ChangedFiles: (
    <ui.ChangedFiles
      label="Changes"
      current="src/theme.css"
      onOpen={() => undefined}
      files={[
        { path: 'src/page.html', added: 12, removed: 3 },
        { path: 'src/theme.css', added: 1, removed: 0 },
      ]}
    />
  ),
  StateIcon: <ui.StateIcon icon={<ui.SparkIcon />} tone="work" label="Works" />,
  Drawer: (
    <ui.Drawer defaultOpen trigger={<ui.Button>Details</ui.Button>} title="Details">
      Text
    </ui.Drawer>
  ),
  Duration: <ui.Duration value={72_000} />,
  EdgeBar: (
    <ui.EdgeBar side="top">
      <ui.Text as="span" strong>
        Notes
      </ui.Text>
      <ui.Spacer />
      <ui.Button size="small">Save</ui.Button>
    </ui.EdgeBar>
  ),
  Editable: <ui.Editable aria-label="Title" defaultValue="Release 12" />,
  EmptyState: (
    <ui.EmptyState title="No runs yet" action={<ui.Button variant="primary">Run</ui.Button>}>
      Start the first run.
    </ui.EmptyState>
  ),
  Field: (
    <ui.Field label="Name" hint="As in your passport" error="Write a name">
      <ui.TextInput />
    </ui.Field>
  ),
  Fieldset: (
    <ui.Fieldset
      legend="Address"

      hint="Where we send it"
      error="Write a street or a box"
    >
      <ui.TextInput aria-label="Street" />
    </ui.Fieldset>
  ),
  FileUpload: <ui.FileUpload aria-label="Report">PDF, at most 5 MB</ui.FileUpload>,
  FormErrors: <ui.FormErrors errors={[{ id: 'name', message: 'Write a name' }]} />,
  IconLink: (
    <ui.IconLink label="Open on the web" href="/a">
      <ui.ExternalIcon />
    </ui.IconLink>
  ),
  ForecastKey: <ui.ForecastKey used="Used" forecast="At the end" expected="By now" />,
  MeterKey: (
    <ui.MeterKey
      parts={[
        { label: 'Photos', valueText: '42 GB' },
        { label: 'Mail', tone: 'info' },
      ]}
    />
  ),
  Fold: (
    <ui.Fold open>
      <ui.Button>Save</ui.Button>
    </ui.Fold>
  ),
  Grid: (
    <ui.Grid min="xs" gap="s">
      <ui.Text>One</ui.Text>
      <ui.Text>Two</ui.Text>
    </ui.Grid>
  ),
  FileLink: <ui.FileLink path="src/components/invoice-table.test.tsx" />,
  Heading: (
    <ui.Heading level={1} size="2xl">
      Releases
    </ui.Heading>
  ),
  Highlight: <ui.Highlight query="love ada">Ada Lovelace</ui.Highlight>,
  HoverCard: (
    <ui.HoverCard href="/files" preview="Files and folders">
      Files
    </ui.HoverCard>
  ),
  IconButton: (
    <ui.IconButton label="Close">
      <ui.CloseIcon />
    </ui.IconButton>
  ),
  IconChoice: (
    <ui.IconChoice
      label="Icon of the list"
      defaultValue="file"
      options={[
        { value: '', label: 'No icon' },
        { value: 'file', label: 'File', icon: <ui.FileIcon /> },
        { value: 'ab', label: 'The letters AB', text: 'AB', disabled: true },
      ]}
    />
  ),
  ImageStrip: (
    <ui.ImageStrip
      label="Pictures of the run"
      images={[
        { src: picture, alt: 'Chart of the sales', width: 40, height: 20 },
        { src: picture, alt: 'Chart of the costs' },
      ]}
    />
  ),
  InputGroup: (
    <ui.InputGroup start="https://" end={<ui.Button>Test</ui.Button>}>
      <ui.TextInput aria-label="Address" />
    </ui.InputGroup>
  ),
  Kbd: <ui.Kbd>Esc</ui.Kbd>,
  Lightbox: <ui.Lightbox label="View image" images={[{ src: '/photo.jpg', alt: 'Bridge' }]} />,
  LineRemark: (
    <ui.LineRemark text="Is this long enough?" reason="Line 12 went away" onRemove={() => undefined} />
  ),
  LineRemarkField: (
    <ui.LineRemarkField
      label="Remark on line 12"
      value="A text"
      onValueChange={() => undefined}
      onAdd={() => undefined}
      onCancel={() => undefined}
    />
  ),
  Link: (
    <ui.Link href="https://example.com" external>
      Example
    </ui.Link>
  ),
  List: (
    <ui.List>
      <ui.ListItem
        title={<ui.Link href="/a">report.pdf</ui.Link>}
        mark={<ui.Avatar name="Ada Lovelace" size="s" />}
        actions={<ui.Button size="small">Open</ui.Button>}
      >
        Changed today
      </ui.ListItem>
    </ui.List>
  ),
  Menu: (
    <ui.Menu defaultOpen trigger={<ui.Button>Actions</ui.Button>}>
      <ui.MenuItem>Copy</ui.MenuItem>
    </ui.Menu>
  ),
  DiffCount: <ui.DiffCount added={12} removed={3} />,
  DiffMeter: <ui.DiffMeter label="report.ts" added={12} removed={3} />,
  ForecastMeter: <ui.ForecastMeter label="Budget" used={40} forecast={90} expected={50} />,
  GroupMeter: (
    <ui.GroupMeter
      label="Checks"
      states={[
        { value: 'passed', label: 'passed', tone: 'success' },
        { value: 'failed', label: 'failed', tone: 'danger' },
      ]}
      items={['passed', 'failed', 'passed']}
    />
  ),
  Meter: <ui.Meter label="Budget" value={124} max={200} valueText="124 of 200 minutes" />,
  SegmentMeter: (
    <ui.SegmentMeter
      label="Steps"
      states={[
        { value: 'done', label: 'done', tone: 'success' },
        { value: 'open', label: 'open' },
      ]}
      items={['done', 'open', 'open']}
    />
  ),
  ShareMeter: (
    <ui.ShareMeter
      label="Storage"
      tone="info"
      parts={[
        { label: 'photos', value: 40, valueText: '40 GB' },
        { label: 'video', value: 20, valueText: '20 GB' },
        { label: 'other', value: 5, valueText: '5 GB' },
      ]}
    />
  ),
  Note: (
    <ui.Note tone="warning" title="Almost full" icon={<ui.ImageIcon />}>
      Delete old files.
    </ui.Note>
  ),
  NumberInput: <ui.NumberInput aria-label="Runners" defaultValue={4} min={1} max={4} name="runners" />,
  Pane: <ui.Pane label="Facts">Three files</ui.Pane>,
  PaneFoot: (
    <ui.PaneFoot start={<ui.Button>Send</ui.Button>} note="3 files not saved">
      <ui.Button variant="primary">Publish…</ui.Button>
    </ui.PaneFoot>
  ),
  PanePage: (
    <ui.PanePage
      title="Agents"
      above="Write the notes"
      onBack={nothing}
      tools={
        <ui.IconButton size="small" label="Search">
          <ui.SearchIcon />
        </ui.IconButton>
      }
    >
      Three agents
    </ui.PanePage>
  ),
  Pagination: <ui.Pagination label="Pages" count={12} defaultValue={3} />,
  PasswordInput: <ui.PasswordInput aria-label="Password" />,
  PinInput: <ui.PinInput aria-label="Code" defaultValue="123" />,
  Popover: (
    <ui.Popover defaultOpen trigger={<ui.Button>Filter</ui.Button>} title="Filter">
      Text
    </ui.Popover>
  ),
  Progress: <ui.Progress label="Upload" value={3} max={4} />,
  ProgressCircle: (
    <ui.ProgressCircle label="Upload" value={3} max={4}>
      75%
    </ui.ProgressCircle>
  ),
  ProseImage: <ui.ProseImage src={picture} alt="Chart of the sales" width={40} height={20} />,
  ProseTable: (
    <ui.Prose compact>
      <ui.ProseTable>
        <tbody>
          <tr>
            <td>Free</td>
          </tr>
        </tbody>
      </ui.ProseTable>
    </ui.Prose>
  ),
  Prose: (
    <ui.Prose>
      <h2>Install</h2>
      <p>
        Run <code>pnpm install</code> and read the <a href="/guide">guide</a>.
      </p>
      <pre>pnpm add @nodaic/ui</pre>
    </ui.Prose>
  ),
  QrCode: <ui.QrCode size="fill" value="https://example.com/runs/1482" label="Open the run" />,
  RadioGroup: (
    <ui.RadioGroup
      label="Size"
      defaultValue="s"
      options={[
        { value: 's', label: 'Small' },
        { value: 'l', label: 'Large' },
      ]}
    />
  ),
  RangeSlider: <ui.RangeSlider aria-label="Price" defaultValue={[20, 80]} showValue />,
  Recommended: <ui.Recommended />,
  RelativeTime: <ui.RelativeTime date="2026-03-02T09:14:00Z" />,
  Rating: <ui.Rating aria-label="Quality" defaultValue={3} />,
  Reader: (
    <ui.Reader
      open
      onOpenChange={nothing}
      anchor={{ x: 40, y: 60, width: 200, height: 40 }}
      title="report.pdf"
      description="Changed today"
      actions={<ui.Button>Open</ui.Button>}
    >
      Text
    </ui.Reader>
  ),
  ScrollArea: (
    <ui.ScrollArea label="History" more>
      Recent changes
    </ui.ScrollArea>
  ),
  SearchDialog: (
    <ui.SearchDialog
      label="Search in all files"
      trigger={<ui.Button>Search</ui.Button>}
      defaultOpen
      query="re"
      onQueryChange={nothing}
      onTake={nothing}
      title="2 results"
      tools={<ui.Tag>Files</ui.Tag>}
      preview={<p data-own-content>The first lines</p>}
      hints={[{ keys: 'Enter', label: 'Open' }]}
      foot={<ui.Link href="/all">See all results</ui.Link>}
      options={[
        { value: 'a', label: 'report.pdf', detail: 'Changed today', group: 'Files' },
        { value: 'b', label: 'release.md', group: 'Pages' },
      ]}
    />
  ),
  SearchFilter: (
    <ui.SearchInput
      label="Search"
      filter={<ui.SearchFilter label="Website" mark={<ui.Dot />} onRemove={() => undefined} />}
    />
  ),
  SearchInput: <ui.SearchInput label="Search" />,
  Segmented: (
    <ui.Segmented
      wide
      aria-label="View"
      defaultValue="graph"
      options={[
        { value: 'graph', label: 'Graph' },
        { value: 'table', label: 'Table' },
      ]}
    />
  ),
  Select: (
    <ui.Select
      aria-label="Browser"
      defaultValue="b"
      options={[{ value: 'a', label: 'A' }, 'line', { value: 'b', label: 'B' }]}
    />
  ),
  Separator: <ui.Separator>or</ui.Separator>,
  Shell: (
    <ui.Shell
      bar={
        <ui.Bar brand="Nodaic">
          <ui.NavTabs aria-label="Main">
            <a href="/" aria-current="page">
              Home
            </a>
          </ui.NavTabs>
          <ui.Spacer />
        </ui.Bar>
      }
      rail={
        <ui.NavList title="Pages">
          <ui.NavItem href="/" current mark={<ui.Dot />} detail="2">
            Home
          </ui.NavItem>
        </ui.NavList>
      }
      panel={
        <>
          <ui.Group title="Details" size="large" aside={<ui.Tag>New</ui.Tag>}>
            <p data-own-content>Text</p>
          </ui.Group>
          <ui.Actions>
            <ui.Button variant="primary">Save</ui.Button>
          </ui.Actions>
        </>
      }
    >
      <h1 data-own-content>Home</h1>
    </ui.Shell>
  ),
  ShowMore: (
    <ui.ShowMore label="Show the whole text" height={20}>
      <ui.Text>{'A long text. '.repeat(80)}</ui.Text>
    </ui.ShowMore>
  ),
  SkipLink: <ui.SkipLink href="#content" />,
  InlineForm: (
    <ui.InlineForm actions={<ui.Button type="submit">Add</ui.Button>} note="The name is necessary.">
      <ui.TextInput aria-label="Name" />
    </ui.InlineForm>
  ),
  ListCell: (
    <ui.ListCell tone="warning" numeric detail="of 9 GB" share={0.4}>
      4 GB
    </ui.ListCell>
  ),
  MeterColor: <ui.MeterColor part={2} tone="neutral" />,
  ViewerPlace: (
    <ui.ViewerPlace foot="Message">
      <ui.Stack padding="s">
        <ui.Lightbox label="Pictures" images={[{ src: '/a.png', alt: 'A chart' }]} />
      </ui.Stack>
    </ui.ViewerPlace>
  ),
  PathField: (
    <ui.PathField label="Folder" value="/home/ada" placeholder="Name or path" onValueChange={nothing} />
  ),
  Question: (
    <ui.Question open title="Remove the list?" actions={<ui.Button>Remove</ui.Button>} onCancel={nothing}>
      <ui.Button>Remove the list…</ui.Button>
    </ui.Question>
  ),
  InfoTip: <ui.InfoTip label="the log">A log that is older is deleted each night.</ui.InfoTip>,
  Setting: (
    <ui.Setting
      icon={<ui.ArchiveIcon />}
      title="Backups"
      help="Copies your files each night."
      more="It keeps the last 7 copies."
      answer={{ kind: 'saved', onUndo: nothing }}
      risk
      defaultChecked
    />
  ),
  SettingGroup: (
    <ui.SettingGroup
      title="Files"

      detail="Two rules"
      aside={<ui.Button size="small">Check</ui.Button>}
      risk
    >
      <ui.Setting title="Backups" />
    </ui.SettingGroup>
  ),
  Skeleton: <ui.Skeleton lines={3} />,
  Slider: (
    <ui.Slider
      aria-label="Volume"
      defaultValue={40}
      showValue
      marks={[{ value: 0, label: 'Off' }, { value: 50 }, { value: 100, label: 'Full' }]}
    />
  ),
  Spinner: <ui.Spinner label="Loading" />,
  Splitter: (
    <ui.Splitter
      panes={[
        { label: 'Files', content: 'Files', collapsible: true },
        { label: 'Preview', content: 'Preview' },
      ]}
      defaultValue={[30, 70]}
    />
  ),
  Stack: (
    <ui.Stack direction="row" gap="s" justify="between" wrap>
      <ui.Text as="span">One</ui.Text>
      <ui.Separator orientation="vertical" />
      <ui.Text as="span">Two</ui.Text>
    </ui.Stack>
  ),
  Stat: <ui.Stat label="Passed runs" value="94%" change="3% from last week" direction="up" tone="success" />,
  Steps: (
    <ui.Steps
      options={[
        { label: 'Prepare', state: 'done' },
        { label: 'Build', state: 'current' },
        { label: 'Review', state: 'failed' },
        { label: 'Send', state: 'open' },
      ]}
    />
  ),
  StopTrack: (
    <ui.StopTrack
      label="Size of the text"
      action={{ label: 'Default', onClick: nothing }}
      defaultValue="medium"
      options={[
        { value: 'small', label: 'Small' },
        { value: 'medium', label: 'Medium' },
        { value: 'large', label: 'Large', disabled: true, reason: 'The window is too small.' },
      ]}
    />
  ),
  Switch: <ui.Switch defaultChecked>Retry</ui.Switch>,
  Table: (
    <ui.Table
      caption="Files"
      columns={[
        { key: 'id', header: 'Name', cell: (row) => row.id },
        { key: 'size', header: 'Size', cell: (row) => row.size, numeric: true, from: 's' },
      ]}
      rows={rows}
      rowKey={(row) => row.id}
      current="a"
    />
  ),
  Tabs: (
    <ui.Tabs
      label="Sections"
      options={[
        { value: 'a', label: 'Overview', content: <p data-own-content>Text</p> },
        { value: 'b', label: 'Log', content: <p data-own-content>Lines</p> },
      ]}
    />
  ),
  Tag: <ui.Tag tone="success">Passed</ui.Tag>,
  TagsInput: <ui.TagsInput aria-label="Labels" defaultValue={['web', 'api']} name="labels" />,
  Text: (
    <ui.Text size="s" tone="neutral" lines={2} numeric strong>
      Two lines at most.
    </ui.Text>
  ),
  TextArea: <ui.TextArea aria-label="Text" defaultValue="One line" />,
  TextInput: <ui.TextInput aria-label="Name" defaultValue="Ada" />,
  Theme: <ui.Theme look="transit" scheme="dark" />,
  Tile: <ui.Tile text="N" series={3} />,
  Timeline: (
    <ui.Timeline>
      <ui.TimelineItem title="Build" time="09:12" tone="success">
        Passed
      </ui.TimelineItem>
      <ui.TimelineItem title="Deploy" tone="danger">
        Failed
      </ui.TimelineItem>
    </ui.Timeline>
  ),
  Toaster: <ui.Toaster place="top" />,
  ToggleButton: <ui.ToggleButton defaultPressed>Bold</ui.ToggleButton>,
  RowArea: (
    <ui.RowArea>
      <ui.Row onClick={nothing}>Pinned</ui.Row>
      <ui.RowList label="Files">
        <ui.Row onClick={nothing}>plan.md</ui.Row>
      </ui.RowList>
    </ui.RowArea>
  ),
  RowGround: (
    <ui.RowGround chosen>
      <ui.RowPress href="#run">Run 1482</ui.RowPress> <ui.Switch aria-label="Keep it" />
    </ui.RowGround>
  ),
  RowLinks: (
    <ui.RowLinks
      rows={['build', 'test', 'publish']}
      links={[
        { from: 'build', to: 'test' },
        { from: 'build', to: 'publish', tone: 'warning' },
      ]}
    >
      <ui.List>
        <ui.ListItem data-row="build" title="Build">
          Starts now
        </ui.ListItem>
        <ui.ListItem data-row="test" title="Test">
          Waits for Build
        </ui.ListItem>
        <ui.ListItem data-row="publish" title="Publish">
          Waits for Build
        </ui.ListItem>
      </ui.List>
    </ui.RowLinks>
  ),
  RowsBand: (
    <ui.RowsBand
      label="Next"
      wide={320}
      rows={[
        { id: 'check', title: 'Check of the parts', detail: 'gateway', beside: 'Thu 01:42', end: 'in 15 h' },
      ]}
      onOpen={nothing}
      onOpenAll={nothing}
    />
  ),
  Rows: (
    <ui.Rows
      label="Threads"
      sections={[
        {
          id: 'wait',
          title: 'Waiting',
          rows: [
            {
              id: 'a',
              title: 'Move the queue',
              tile: { text: 'G', series: 2, label: 'gateway' },
              state: { tone: 'attention', label: 'Question', text: 'Which queue may stop?', more: 'staging' },
              since: '2026-03-02T09:14:00Z',
              signs: [
                { icon: <ui.EditIcon />, label: 'Draft' },
                { text: '+2', label: 'Two more' },
              ],
              strong: true,
              meter: {
                states: [{ value: 'done', label: 'done', tone: 'success' }],
                items: ['done'],
                text: '1 of 1',
              },
              rows: [{ id: 'b', title: 'Write the test', detail: 'worker', end: '3' }],
            },
          ],
        },
        {
          id: 'group',
          title: 'Release',
          look: 'card',
          folds: true,
          icon: <ui.PinIcon />,
          count: '1 works',
          countTone: 'work',
          action: (
            <ui.IconButton size="small" label="Group Release">
              <ui.MoreIcon />
            </ui.IconButton>
          ),
          rows: [{ id: 'c', title: 'Build the packages', point: { tone: 'work', label: 'Works' }, end: '4' }],
        },
      ]}
      cards
      current="a"
      onOpen={() => undefined}
      actions={() => [{ value: 'pin', label: 'Pin', icon: <ui.PinIcon />, inRow: true }]}
    />
  ),
  RowList: (
    <ui.RowList label="Files">
      <ui.RowGroup title="Today" end="2">
        <ui.Row
          mark={<ui.Dot tone="info" />}
          end="14:02"
          detail="Changed by Ada"
          actions={[{ label: 'Remove', icon: <ui.CloseIcon />, onClick: () => undefined }]}
          onClick={() => undefined}
        >
          report.pdf
        </ui.Row>
        <ui.Row chosen href="/b">
          plan.md
        </ui.Row>
      </ui.RowGroup>
    </ui.RowList>
  ),
  Toolbar: (
    <ui.Toolbar
      label="Edit"
      options={[
        { label: 'Undo', onClick: () => undefined },
        { label: 'Redo', onClick: () => undefined },
      ]}
    />
  ),
  Tooltip: (
    <ui.Tooltip text="Run it again">
      <ui.Button disabled>Run</ui.Button>
    </ui.Tooltip>
  ),
  Tour: (
    <ui.Tour
      label="Start tour"
      steps={[{ title: 'Files', description: 'Open a file.', target: () => document.body }]}
    />
  ),
  Translation: (
    <ui.Translation words={{ close: 'Schließen' }}>
      <ui.Banner>Die Wartung beginnt.</ui.Banner>
    </ui.Translation>
  ),
  Tree: (
    <ui.Tree
      label="Files"
      options={[{ value: 'src', label: 'Source', children: [{ value: 'main', label: 'Main' }] }]}
      defaultExpanded={['src']}
    />
  ),
  Veil: (
    <ui.Veil loading label="Loading the runs">
      <p data-own-content>Run 1482</p>
    </ui.Veil>
  ),
  VisuallyHidden: <ui.VisuallyHidden>Only for a screen reader</ui.VisuallyHidden>,
  Workspace: (
    <ui.Workspace
      sidebar={{
        label: 'Folders',
        rail: <ui.RailButton />,
        content: (
          <>
            <ui.RailButton />
            <ui.RowList label="Folders">
              <ui.Row onClick={() => undefined}>Inbox</ui.Row>
            </ui.RowList>
          </>
        ),
      }}
      panel={{
        id: 'message',
        label: 'Message',
        open: true,
        onOpenChange: () => undefined,
        content: <p data-own-content>Text</p>,
      }}
      bottom={{ label: 'Output', content: <p data-own-content>Lines</p> }}
    >
      <h1 data-own-content>Inbox</h1>
    </ui.Workspace>
  ),
};

/** Parts that name each other need both in the page. */
export const beside: Partial<Record<string, ReactElement>> = {
  DocumentTabPanel: parts.DocumentTabs,
  DocumentTabs: parts.DocumentTabPanel,
};

/** Components that need another one around them. The second function gives this one. */
export const inside: Record<string, readonly [ReactElement, (part: ReactElement) => ReactElement]> = {
  PaneQuestion: [
    <ui.PaneQuestion
      key=""
      defaultOpen
      trigger={<ui.Button>Publish…</ui.Button>}
      title="Publish this version?"
      confirmLabel="Publish"
      onConfirm={nothing}
    >
      <p data-own-content>Text</p>
    </ui.PaneQuestion>,
    (part) => <ui.PaneFoot>{part}</ui.PaneFoot>,
  ],
  ResizeHandle: [
    <ui.ResizeHandle
      key=""
      label="Folders"
      value={320}
      onValueChange={nothing}
      min={240}
      max={560}
      normal={320}
    />,
    (part) => (
      <ui.Stack
        ref={(node) => {
          if (node) node.style.cssText = 'position: relative; width: 320px; max-width: 100%; height: 100px';
        }}
      >
        {part}
      </ui.Stack>
    ),
  ],
  RowPress: [
    <ui.RowPress key="" onClick={() => undefined}>
      Run 1482
    </ui.RowPress>,
    (part) => <ui.RowGround>{part}</ui.RowGround>,
  ],
  Actions: [
    <ui.Actions key="">
      <ui.Button>Save</ui.Button>
    </ui.Actions>,
    (part) => part,
  ],
  Bar: [
    <ui.Bar key="" brand="Nodaic">
      <ui.Spacer />
    </ui.Bar>,
    (part) => part,
  ],
  DialogClose: [
    <ui.DialogClose key="">Cancel</ui.DialogClose>,
    (part) => <ui.Dialog defaultOpen title="Rename" actions={part} />,
  ],
  Group: [
    <ui.Group key="" title="Details" aside={<ui.Tag>New</ui.Tag>}>
      Text
    </ui.Group>,
    (part) => part,
  ],
  ListItem: [
    <ui.ListItem key="" title="report.pdf" mark={<ui.Dot />} actions={<ui.Button>Open</ui.Button>}>
      Today
    </ui.ListItem>,
    (part) => <ui.List>{part}</ui.List>,
  ],
  MenuCheckboxItem: [
    <ui.MenuCheckboxItem key="" icon={<ui.CheckIcon />} detail="Shows the lines" hint="G" defaultChecked>
      Grid
    </ui.MenuCheckboxItem>,
    inMenu,
  ],
  MenuContent: [
    <ui.MenuContent key="" label="Size of the text">
      <ui.Segmented
        aria-label="Size of the text"
        defaultValue="s"
        options={[
          { value: 's', label: 'Small' },
          { value: 'l', label: 'Large' },
        ]}
      />
    </ui.MenuContent>,
    inMenu,
  ],
  MenuGroup: [
    <ui.MenuGroup key="" label="View">
      <ui.MenuItem>Copy</ui.MenuItem>
    </ui.MenuGroup>,
    inMenu,
  ],
  MenuItem: [
    <ui.MenuItem
      key=""
      icon={<ui.CopyIcon />}
      detail="With all files"
      hint="Ctrl C"
      end={<ui.Dot label="New" />}
      disabled
      reason="You have no text."
    >
      Copy
    </ui.MenuItem>,
    inMenu,
  ],
  MenuRadioGroup: [
    <ui.MenuRadioGroup
      key=""
      label="Sort"
      defaultValue="name"
      options={[
        { value: 'name', label: 'Name', detail: 'From A to Z' },
        { value: 'date', label: 'Date', disabled: true, reason: 'No file has a date.' },
      ]}
    />,
    inMenu,
  ],
  MenuFoot: [
    <ui.MenuFoot key="">
      <ui.MenuItem>Download</ui.MenuItem>
    </ui.MenuFoot>,
    inMenu,
  ],
  MenuSeparator: [<ui.MenuSeparator key="" />, inMenu],
  MenuSubmenu: [
    <ui.MenuSubmenu key="" label="Share">
      <ui.MenuItem>Copy link</ui.MenuItem>
    </ui.MenuSubmenu>,
    inMenu,
  ],
  SharedMenu: [
    <ui.SharedMenu key="" menu={sharedMenu}>
      {(key) => <ui.MenuItem>{key}</ui.MenuItem>}
    </ui.SharedMenu>,
    (part) => (
      <>
        <ui.Button {...sharedMenu.button('copy')}>More</ui.Button>
        {part}
      </>
    ),
  ],
  ChoicePopup: [
    <ui.ChoicePopup
      key=""
      field={choiceField}
      open
      onClose={() => undefined}
      label="Commands"
      title="Commands"
      hints={[{ keys: 'Tab', label: 'Insert' }]}
      onTake={() => undefined}
      options={[
        { value: 'plan', label: 'plan', detail: 'Writes a plan first' },
        { value: 'send', label: 'send', disabled: true, reason: 'You have no text.' },
      ]}
    />,
    (part) => (
      <>
        <ui.TextInput aria-label="Message" ref={choiceField} />
        {part}
      </>
    ),
  ],
  Row: [
    <ui.Row
      key=""
      mark={<ui.Dot />}
      detail="Changed today"
      end="2 MB"
      actions={[{ label: 'Remove', icon: <ui.CloseIcon />, onClick: () => undefined }]}
      onClick={() => undefined}
    >
      report.pdf
    </ui.Row>,
    (part) => <ui.RowList label="Files">{part}</ui.RowList>,
  ],
  RowGroup: [
    <ui.RowGroup key="" title="Today">
      <ui.Row onClick={() => undefined}>report.pdf</ui.Row>
    </ui.RowGroup>,
    (part) => <ui.RowList label="Files">{part}</ui.RowList>,
  ],
  NavItem: [
    <ui.NavItem key="" href="/" mark={<ui.Dot />} detail="2">
      Home
    </ui.NavItem>,
    (part) => <ui.NavList title="Pages">{part}</ui.NavList>,
  ],
  NavList: [
    <ui.NavList key="" title="Pages">
      <ui.NavItem href="/">Home</ui.NavItem>
    </ui.NavList>,
    (part) => part,
  ],
  NavTabs: [
    <ui.NavTabs key="" aria-label="Main">
      <a href="/">Home</a>
    </ui.NavTabs>,
    (part) => part,
  ],
  RailButton: [
    <ui.RailButton key="" />,
    (part) => (
      <ui.Shell
        bar={part}
        rail={
          <ui.NavList title="Pages">
            <ui.NavItem href="/">Home</ui.NavItem>
          </ui.NavList>
        }
      />
    ),
  ],
  Spacer: [<ui.Spacer key="" />, (part) => <ui.Bar>{part}</ui.Bar>],
  TimelineItem: [
    <ui.TimelineItem key="" title="Build" time="09:12">
      Passed
    </ui.TimelineItem>,
    (part) => <ui.Timeline>{part}</ui.Timeline>,
  ],
  TooltipProvider: [<ui.TooltipProvider key="">{parts.Button}</ui.TooltipProvider>, (part) => part],
};

function inMenu(part: ReactElement): ReactElement {
  return (
    <ui.Menu defaultOpen trigger={<ui.Button>Actions</ui.Button>}>
      {part}
    </ui.Menu>
  );
}
