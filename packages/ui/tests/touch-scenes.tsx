// Parts in a form that only a touch, a long list or a long name shows. See `after-touch.ts`.
import { useState, type ComponentProps, type ReactElement } from 'react';
import './touch-scenes.css';
import * as ui from '../src/index.ts';

const nothing = (): void => undefined;
interface Entry {
  value: string;
  label: string;
}
const many = (count: number, name: string): Entry[] =>
  Array.from({ length: count }, (_, at) => ({ value: `v${String(at)}`, label: `${name} ${String(at + 1)}` }));
/** The same entries, each with more. */
const manyWith = <More extends object>(
  count: number,
  name: string,
  more: (entry: Entry) => More,
): (Entry & More)[] => many(count, name).map((entry) => Object.assign(entry, more(entry)));
const items = (count: number): ReactElement[] =>
  many(count, 'Entry').map(({ value, label }) => (
    <ui.MenuItem key={value} icon={<ui.CopyIcon />} hint="Ctrl C">
      {label}
    </ui.MenuItem>
  ));
const row = {
  detail: 'Changed today by Ada',
  end: '2 MB',
  actions: [
    { label: 'Keep', icon: <ui.CopyIcon />, onClick: nothing },
    { label: 'Remove', icon: <ui.CloseIcon />, onClick: nothing },
  ],
  onClick: nothing,
};

function Tabs({ count }: { count: number }): ReactElement {
  const [value, setValue] = useState('v2');
  return (
    <ui.DocumentTabs
      id="scene"
      label="Open files"
      value={value}
      onValueChange={setValue}
      onClose={nothing}
      options={manyWith(count, 'component-list-of-the-invoices', (each) => ({
        tooltip: each.label,
        detail: '3/7',
      }))}
    />
  );
}

function Shared(): ReactElement {
  const menu = ui.useMenu();
  return (
    <>
      <ui.RowList label="Files">
        {['report.pdf', 'plan.md', 'notes.txt'].map((name) => (
          <ui.Row key={name} {...row} {...menu.area(name)}>
            {name}
          </ui.Row>
        ))}
      </ui.RowList>
      <ui.SharedMenu menu={menu}>{() => items(3)}</ui.SharedMenu>
    </>
  );
}

function Read(): ReactElement {
  const [anchor, setAnchor] = useState<Element | null>(null);
  return (
    <>
      <ui.Button onClick={(event) => setAnchor(event.currentTarget)}>Read it</ui.Button>
      <ui.Reader
        open={anchor !== null}
        onOpenChange={() => setAnchor(null)}
        anchor={anchor}
        title="report.pdf"
        description="Changed today"
        actions={<ui.Button>Open</ui.Button>}
      >
        <ui.RowList label="Lines">
          {many(30, 'Line').map(({ value, label }) => (
            <ui.Row key={value} {...row}>
              {label}
            </ui.Row>
          ))}
        </ui.RowList>
      </ui.Reader>
    </>
  );
}

function Toasts(): ReactElement {
  return (
    <>
      <ui.Button
        onClick={() =>
          void ui.toast({
            title: 'The file is gone',
            description: 'You can bring it back for 30 days.',
            action: { label: 'Bring it back', onClick: nothing },
          })
        }
      >
        Show
      </ui.Button>
      <ui.Toaster />
    </>
  );
}

function Field({ part }: { part: ComponentProps<typeof ui.Field>['children'] }): ReactElement {
  return (
    <ui.Field label="Name" hint="As in your passport" error="Write a name">
      {part}
    </ui.Field>
  );
}

const long = (text: string, times = 8): string => `${text} `.repeat(times).trim();
const bottom = (part: ReactElement): ReactElement => <div className="test-at-the-end">{part}</div>;

export const scenes: Record<string, ReactElement> = {
  'tabs that scroll': (
    <ui.Tabs label="Sections" options={manyWith(9, 'Section', () => ({ content: <p>Text</p> }))} />
  ),
  'tabs with a long text': (
    <ui.Tabs label="Sections" options={manyWith(3, 'Section', () => ({ content: <p>{long('Text')}</p> }))} />
  ),
  'one document': <Tabs count={1} />,
  documents: <Tabs count={9} />,
  segments: <ui.Segmented aria-label="View" defaultValue="v1" options={many(4, 'View')} />,
  'wide segments': <ui.Segmented wide aria-label="View" defaultValue="v1" options={many(3, 'View')} />,
  'a long menu': <ui.Menu trigger={<ui.Button>Actions</ui.Button>}>{items(40)}</ui.Menu>,
  'a menu at the end': bottom(<ui.Menu trigger={<ui.Button>Actions</ui.Button>}>{items(5)}</ui.Menu>),
  'a long sheet': (
    <ui.Menu phone="sheet" title="Model" trigger={<ui.Button>Model</ui.Button>}>
      <ui.MenuRadioGroup
        label="Large"
        defaultValue="v1"
        options={manyWith(30, 'Model', () => ({ detail: 'For long work' }))}
      />
      <ui.MenuSubmenu label="Older" detail="Two more">
        {items(20)}
      </ui.MenuSubmenu>
    </ui.Menu>
  ),
  'a choice with values': (
    <ui.ChoiceMenu
      label="Model"
      searchLabel="Search models"
      trigger={<ui.Button>Model</ui.Button>}
      defaultValue="v1"
      groups={[{ label: 'Large', options: manyWith(20, 'Model', () => ({ hint: 'For long work' })) }]}
      values={() => [
        { label: 'Time', options: many(5, 'Step'), value: 'v1', onValueChange: nothing },
        { label: 'Size', options: many(2, 'Size'), value: 'v1', onValueChange: nothing },
      ]}
      settings={[
        {
          label: 'Reads',
          options: many(2, 'Folder'),
          value: 'v1',
          onValueChange: nothing,
          note: long('Text'),
        },
        { label: 'Quick', detail: long('Text', 4), checked: true, onCheckedChange: nothing },
        { text: 'Three may read', actions: <ui.Button variant="link">Change</ui.Button> },
      ]}
      foot={<ui.Button variant="link">Add a model</ui.Button>}
    />
  ),
  'a menu with a submenu': (
    <ui.Menu trigger={<ui.Button>Actions</ui.Button>}>
      <ui.MenuGroup label="File">{items(2)}</ui.MenuGroup>
      <ui.MenuSubmenu label="Share">{items(3)}</ui.MenuSubmenu>
      <ui.MenuCheckboxItem mark="switch" detail="Shows the lines">
        Grid
      </ui.MenuCheckboxItem>
      <ui.MenuItem disabled reason="You have no text.">
        Copy
      </ui.MenuItem>
    </ui.Menu>
  ),
  'a menu after a hold': (
    <ui.ContextMenu trigger={<p className="test-area">{long('An area with words.')}</p>}>
      {items(4)}
    </ui.ContextMenu>
  ),
  'rows with a menu after a hold': <Shared />,
  'rows with a menu': (
    <ui.RowList label="Files">
      <ui.Row {...row} more={{ text: '+3', label: '+3 people', hint: 'Ada, Alan and Grace' }}>
        report.pdf
      </ui.Row>
      <ui.Row size="small" {...row} arrow>
        plan.md
      </ui.Row>
      <ui.Row
        {...row}
        wrap
        foldLabel="Show it"
        expanded
        onExpandedChange={nothing}
        below={<p>{long('Text')}</p>}
      >
        notes.txt
      </ui.Row>
    </ui.RowList>
  ),
  'a tip at the start': (
    <ui.Tooltip text={long('Run it again with all of the tests.', 3)}>
      <ui.Button>Run</ui.Button>
    </ui.Tooltip>
  ),
  'a tip at the end': bottom(
    <ui.Tooltip text={long('Run it again with all of the tests.', 3)}>
      <ui.IconButton label="Run">
        <ui.CopyIcon />
      </ui.IconButton>
    </ui.Tooltip>,
  ),
  'a tip that explains': (
    <p>
      The price{' '}
      <ui.Tooltip openOnPress text={long('It is the price without the tax.', 3)}>
        <ui.IconButton size="tiny" label="About the price">
          <ui.InfoIcon />
        </ui.IconButton>
      </ui.Tooltip>
    </p>
  ),
  'a card of a link': (
    <p>
      See{' '}
      <ui.HoverCard href="#a" preview={<p>{long('The first lines of the page.', 12)}</p>}>
        the page
      </ui.HoverCard>
      .
    </p>
  ),
  'a popover with fields': (
    <ui.Popover trigger={<ui.Button>Filter</ui.Button>} title="Filter">
      <ui.Stack>
        <Field part={<ui.TextInput defaultValue="Ada" />} />
        <Field part={<ui.Combobox options={many(20, 'Branch')} />} />
      </ui.Stack>
    </ui.Popover>
  ),
  'a popover at the end': bottom(
    <ui.Popover trigger={<ui.Button>Filter</ui.Button>} title="Filter">
      <p>{long('Text')}</p>
    </ui.Popover>,
  ),
  'a list of choices': (
    <Field part={<ui.Combobox options={manyWith(30, 'Branch', () => ({ detail: 'Updated today' }))} />} />
  ),
  'choices at the end': bottom(<ui.Combobox aria-label="Branch" options={many(30, 'Branch')} />),
  'a list of commands': (
    <ui.CommandPalette
      label="Find a command"
      options={many(30, 'Command').map(({ value, label }) => ({
        id: value,
        label,
        detail: 'In all files',
        group: 'Files',
        run: nothing,
      }))}
    />
  ),
  'a reader with a list': <Read />,
  'a dialog with a form': (
    <ui.Dialog
      trigger={<ui.Button>Rename</ui.Button>}
      title="Rename the file"
      description="The old name stays."
      actions={
        <>
          <ui.DialogClose>Cancel</ui.DialogClose>
          <ui.Button>Copy</ui.Button>
          <ui.Button variant="primary">Save</ui.Button>
        </>
      }
    >
      <ui.Stack>
        <Field part={<ui.TextInput />} />
        <Field part={<ui.PasswordInput />} />
        <Field part={<ui.NumberInput />} />
        <Field part={<ui.TagsInput defaultValue={['web', 'api']} />} />
      </ui.Stack>
    </ui.Dialog>
  ),
  'a drawer with a list': (
    <ui.Drawer trigger={<ui.Button>Files</ui.Button>} title="Files">
      <ui.RowList label="Files">
        {many(30, 'File').map(({ value, label }) => (
          <ui.Row key={value} {...row}>
            {label}
          </ui.Row>
        ))}
      </ui.RowList>
    </ui.Drawer>
  ),
  'a question': (
    <ui.ConfirmDialog
      trigger={<ui.Button>Delete</ui.Button>}
      title="Delete the file?"
      description="It is gone for all."
      confirmLabel="Delete"
      variant="danger"
      extraAction={{ label: 'Keep a copy', onClick: nothing }}
      onConfirm={nothing}
    />
  ),
  'fields with buttons': (
    <ui.Stack>
      <ui.InputGroup
        start="https://"
        end={
          <>
            <ui.Button>Test</ui.Button>
            <ui.CopyButton text="a" />
          </>
        }
      >
        <ui.TextInput aria-label="Address" />
      </ui.InputGroup>
      <ui.SearchInput
        label="Search"
        defaultValue="abc"
        filter={<ui.SearchFilter label="Website" onRemove={nothing} />}
      />
      <ui.TagsInput
        aria-label="Labels"
        defaultValue={['web', 'a-label-with-a-long-name-of-forty-letters', 'api']}
      />
      <ui.PinInput aria-label="Code" length={8} />
      <ui.NumberInput aria-label="Runners" defaultValue={4} />
      <ui.Editable aria-label="Title" defaultValue={long('Release 12', 6)} />
    </ui.Stack>
  ),
  'a track of steps': (
    <ui.StopTrack
      label="Effort"
      options={many(6, 'Step')}
      defaultValue="v2"
      action={{ label: 'Default', onClick: nothing }}
    />
  ),
  'a track with names': (
    <ui.StopTrack names="title" label="Effort" options={many(4, 'Step')} defaultValue="v2" />
  ),
  'many icons': (
    <ui.IconChoice
      label="Icon"
      defaultValue="v1"
      options={manyWith(24, 'Icon', () => ({ icon: <ui.FileIcon /> }))}
    />
  ),
  'many colors': (
    <ui.ColorChoice
      label="Color"
      defaultValue="v1"
      options={manyWith(14, 'Color', () => ({ color: '#e8dcc0' }))}
    />
  ),
  'stars and a slider': (
    <ui.Stack>
      <ui.Rating aria-label="Quality" defaultValue={3} />
      <ui.Slider
        aria-label="Volume"
        defaultValue={40}
        showValue
        marks={[
          { value: 0, label: 'Off' },
          { value: 100, label: 'Full' },
        ]}
      />
    </ui.Stack>
  ),
  'the head of a code block': (
    <ui.CodeBlock
      title="src/components/example.ts"
      aside={
        <>
          <ui.Tag>Draft</ui.Tag>
          <ui.Button size="small">Open</ui.Button>
        </>
      }
      code={long('const size = 12;', 12)}
      lineNumbers
    />
  ),
  'a code block that folds': <ui.CodeBlock title="log" code={long('Line\n', 60)} />,
  'pictures in a strip': (
    <ui.ImageStrip
      label="Pictures"
      images={many(9, 'Chart').map(({ label }) => ({
        src: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>',
        alt: label,
        width: 40,
        height: 20,
      }))}
    />
  ),
  'many pages': <ui.Pagination label="Pages" count={120} defaultValue={60} />,
  'a path': (
    <ui.Breadcrumbs items={many(6, 'Folder').map(({ value, label }) => ({ href: `#${value}`, label }))} />
  ),
  'many tools': (
    <ui.Toolbar label="Edit" options={many(9, 'Tool').map(({ label }) => ({ label, onClick: nothing }))} />
  ),
  'a message above the page': <Toasts />,
  'a tree': (
    <ui.Tree
      label="Files"
      defaultExpanded={['a', 'b', 'c']}
      options={[
        {
          value: 'a',
          label: 'Source',
          children: [
            {
              value: 'b',
              label: 'Parts',
              children: [{ value: 'c', label: 'Deep', children: [{ value: 'd', label: 'Main' }] }],
            },
          ],
        },
      ]}
    />
  ),
  'a text that folds': <ui.Disclosure summary="More about it">{long('Text')}</ui.Disclosure>,
};
