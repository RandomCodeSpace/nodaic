import type { ReactElement, RefAttributes } from 'react';
import * as ui from '../src/index.ts';

const rows = [{ id: 'a', size: 1 }];

/** One example of each component. The server test fails if a component is not in this list. */
export const parts: Partial<Record<keyof typeof ui, ReactElement<RefAttributes<Element>>>> = {
  Avatar: <ui.Avatar name="Ada Lovelace" />,
  AvatarGroup: (
    <ui.AvatarGroup label="Members" max={2}>
      <ui.Avatar name="Ada Lovelace" />
      <ui.Avatar name="Alan Turing" />
      <ui.Avatar name="Grace Hopper" />
    </ui.AvatarGroup>
  ),
  Banner: (
    <ui.Banner tone="warning" title="Maintenance" actions={<ui.Link href="/plan">See the plan</ui.Link>}>
      The service stops on Sunday.
    </ui.Banner>
  ),
  Button: <ui.Button busy>Save</ui.Button>,
  ButtonGroup: (
    <ui.ButtonGroup label="Zoom">
      <ui.Button>In</ui.Button>
      <ui.Button>Out</ui.Button>
    </ui.ButtonGroup>
  ),
  ButtonLink: <ui.ButtonLink href="/start">Start</ui.ButtonLink>,
  Carousel: (
    <ui.Carousel label="Reports">
      <p>Daily report</p>
      <p>Monthly report</p>
    </ui.Carousel>
  ),
  Checkbox: (
    <ui.Checkbox mixed detail={3}>
      All
    </ui.Checkbox>
  ),
  Code: <ui.Code>pnpm build</ui.Code>,
  CodeBlock: (
    <ui.CodeBlock title="example.ts" code={'const size = 12;\nprint(size);'} marked={[2]} lineNumbers />
  ),
  CommandPalette: (
    <ui.CommandPalette
      label="Find a command"
      options={[{ id: 'save', label: 'Save', run: () => undefined }]}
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
  Dot: <ui.Dot tone="danger" label="Failed" />,
  Field: (
    <ui.Field label="Name" hint="As in your passport" error="Write a name">
      <ui.TextInput />
    </ui.Field>
  ),
  Grid: (
    <ui.Grid min="xs" gap="s">
      <ui.Text>One</ui.Text>
      <ui.Text>Two</ui.Text>
    </ui.Grid>
  ),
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
  Lightbox: <ui.Lightbox label="View image" images={[{ src: '/photo.jpg', alt: 'Bridge' }]} />,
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
  Meter: <ui.Meter label="Budget" value={124} max={200} valueText="124 of 200 minutes" />,
  Note: (
    <ui.Note tone="warning" title="Almost full">
      Delete old files.
    </ui.Note>
  ),
  Pagination: <ui.Pagination label="Pages" count={12} defaultValue={3} />,
  Progress: <ui.Progress label="Upload" value={3} max={4} />,
  ProgressCircle: (
    <ui.ProgressCircle label="Upload" value={3} max={4}>
      75%
    </ui.ProgressCircle>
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
  ScrollArea: <ui.ScrollArea label="History">Recent changes</ui.ScrollArea>,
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
            <p>Text</p>
          </ui.Group>
          <ui.Actions>
            <ui.Button variant="primary">Save</ui.Button>
          </ui.Actions>
        </>
      }
    >
      <h1>Home</h1>
    </ui.Shell>
  ),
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
  Tag: <ui.Tag tone="success">Passed</ui.Tag>,
  Text: (
    <ui.Text size="s" tone="neutral" lines={2} numeric strong>
      Two lines at most.
    </ui.Text>
  ),
  TextArea: <ui.TextArea aria-label="Text" defaultValue="One line" />,
  TextInput: <ui.TextInput aria-label="Name" defaultValue="Ada" />,
  Theme: <ui.Theme look="transit" scheme="dark" />,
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
  ToggleButton: <ui.ToggleButton defaultPressed>Bold</ui.ToggleButton>,
  Toolbar: (
    <ui.Toolbar
      label="Edit"
      options={[
        { label: 'Undo', onClick: () => undefined },
        { label: 'Redo', onClick: () => undefined },
      ]}
    />
  ),
  Tour: (
    <ui.Tour
      label="Start tour"
      steps={[{ title: 'Files', description: 'Open a file.', target: () => document.body }]}
    />
  ),
  Tree: (
    <ui.Tree
      label="Files"
      options={[{ value: 'src', label: 'Source', children: [{ value: 'main', label: 'Main' }] }]}
      defaultExpanded={['src']}
    />
  ),
  VisuallyHidden: <ui.VisuallyHidden>Only for a screen reader</ui.VisuallyHidden>,
};

/** Components that an example above contains, because they do not work alone. */
export const inside = {
  Actions: 'Shell',
  Bar: 'Shell',
  Group: 'Shell',
  ListItem: 'List',
  NavItem: 'Shell',
  NavList: 'Shell',
  NavTabs: 'Shell',
  RailButton: 'Shell',
  Spacer: 'Shell',
  TimelineItem: 'Timeline',
} as const;
