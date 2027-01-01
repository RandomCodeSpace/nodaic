// The compiler checks this file with `pnpm types`. Nothing runs here. Each rule has a correct use and a wrong one, and
// `@ts-expect-error` is a fault itself if the wrong use compiles.
import type { ReactNode, RefObject } from 'react';
import * as ui from '../src/index.ts';

type Props<Component> = Component extends (props: infer P) => ReactNode ? P : never;

type Components = {
  [
    Name in keyof typeof ui as (typeof ui)[Name] extends (props: never) => ReactNode
      ? Name extends Capitalize<Name & string>
        ? Name
        : never
      : never
  ]: Props<(typeof ui)[Name]>;
};

/** The parts of a union that accept something for both names. */
type Both<P, First extends string, Second extends string> = P extends Record<First, infer A> &
  Record<Second, infer B>
  ? [NonNullable<A>] extends [never]
    ? never
    : [NonNullable<B>] extends [never]
      ? never
      : P
  : never;

type Filled<P> = P extends unknown ? { [Name in keyof P]-?: P[Name] } : never;

/** The components that the application and the component could control at the same time. */
type Twice<First extends string, Second extends string> = {
  [Name in keyof Components]: [Both<Filled<Components[Name]>, First, Second>] extends [never] ? never : Name;
}[keyof Components];

type Nothing<Names extends never> = Names;

/** TypeScript can read the properties of each component, so an application can wrap it, and the rules here see it. */
export type AllHaveProperties = Nothing<
  { [Name in keyof Components]: [Components[Name]] extends [never] ? Name : never }[keyof Components]
>;

export type NoValueIsControlledTwice = [
  Nothing<Twice<'value', 'defaultValue'>>,
  Nothing<Twice<'checked', 'defaultChecked'>>,
  Nothing<Twice<'pressed', 'defaultPressed'>>,
  Nothing<Twice<'open', 'defaultOpen'>>,
  Nothing<Twice<'expanded', 'defaultExpanded'>>,
];

// The types above must find this one.
interface Wrong {
  value?: string;
  defaultValue?: string;
}
// @ts-expect-error -- it accepts both
export type TheRuleWorks = Nothing<Both<Filled<Wrong>, 'value', 'defaultValue'>>;

const run = (): void => undefined;
const field = { current: null };
const folders = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B', group: 'More' },
] as const;
const sizes = [
  { value: 's', label: 'Small' },
  { value: 'l', label: 'Large' },
] as const;
const tabs = [
  { value: 'a', label: 'A', content: 'A' },
  { value: 'b', label: 'B', content: 'B' },
] as const;
const files = [{ value: 'src', label: 'Source', children: [{ value: 'main', label: 'Main' }] }] as const;
const button = <ui.Button>Open</ui.Button>;
declare const text: string;
declare const box: RefObject<HTMLDivElement | null>;
declare const file: ui.DiffFile;
declare const maybe: 's' | undefined;
declare const on: boolean;
declare const amount: number | undefined;

/** A name of an entry has the type of the list. The user writes no type. */
export const names = [
  <ui.Select key="" options={sizes} value="s" onValueChange={(size: 's' | 'l') => size} />,
  <ui.Select key="" options={[{ value: 's', label: 'S' }, 'line']} defaultValue="s" />,
  // @ts-expect-error -- no option has this value
  <ui.Select key="" options={sizes} defaultValue="m" />,
  // @ts-expect-error -- no option has this value
  <ui.Select key="" options={[{ value: 's', label: 'S' }]} defaultValue="m" />,
  <ui.RadioGroup key="" options={sizes} defaultValue="s" />,
  // @ts-expect-error -- no option has this value
  <ui.RadioGroup key="" options={sizes} defaultValue="m" />,
  <ui.RadioGroup key="" options={[{ value: 's', label: <b>S</b> }]} defaultValue="s" columns letters={24} />,
  <ui.AnswerButtons
    key=""
    aria-label="Size?"
    options={sizes}
    onAnswer={(size: 's' | 'l') => size}
    busy="s"
  />,
  // @ts-expect-error -- no option has this value
  <ui.AnswerButtons key="" aria-label="Size?" options={sizes} onAnswer={run} busy="m" />,
  // @ts-expect-error -- the group needs the question as its name
  <ui.AnswerButtons key="" options={sizes} onAnswer={run} />,
  <ui.Segmented key="" options={sizes} defaultValue="s" />,
  // @ts-expect-error -- no option has this value
  <ui.Segmented key="" options={sizes} defaultValue="m" />,
  <ui.ChoiceCards key="" options={sizes} defaultValue="s" />,
  // @ts-expect-error -- no option has this value
  <ui.ChoiceCards key="" options={sizes} defaultValue="m" />,
  <ui.ChoiceCards key="" multiple options={sizes} defaultValue={['s', 'l']} />,
  // @ts-expect-error -- no option has this value
  <ui.ChoiceCards key="" multiple options={sizes} defaultValue={['m']} />,
  // @ts-expect-error -- with `multiple`, the value is a list
  <ui.ChoiceCards key="" multiple options={sizes} defaultValue="s" />,
  <ui.Combobox key="" options={sizes} defaultValue="s" />,
  <ui.Combobox key="" options={sizes} value={null} onValueChange={(size: 's' | 'l' | null) => size} />,
  // @ts-expect-error -- no option has this value
  <ui.Combobox key="" options={sizes} defaultValue="m" />,
  <ui.MenuRadioGroup key="" label="Size" options={sizes} defaultValue="s" />,
  // @ts-expect-error -- no option has this value
  <ui.MenuRadioGroup key="" label="Size" options={sizes} defaultValue="m" />,
  <ui.Tabs key="" label="Parts" options={tabs} defaultValue="b" />,
  // @ts-expect-error -- no tab has this value
  <ui.Tabs key="" label="Parts" options={tabs} defaultValue="c" />,
  <ui.Tree key="" label="Files" options={files} defaultValue={['main']} defaultExpanded={['src']} />,
  // @ts-expect-error -- no item has this value
  <ui.Tree key="" label="Files" options={files} defaultValue={['test']} />,
  // @ts-expect-error -- no item has this value
  <ui.Tree key="" label="Files" options={files} defaultExpanded={['test']} />,
  <ui.Table key="" caption="Sizes" rows={sizes} rowKey={(row) => row.value} columns={[]} current="s" />,
  // @ts-expect-error -- no row has this key
  <ui.Table key="" caption="Sizes" rows={sizes} rowKey={(row) => row.value} columns={[]} current="m" />,
  <ui.Table
    key=""
    caption="Sizes"
    rows={sizes}
    rowKey={(row) => row.value}
    columns={[{ key: 'a', header: 'Name', cell: (row) => row.value, sum: 'All' }]}
  />,
  // @ts-expect-error -- a step has one of four states
  <ui.Steps key="" options={[{ label: 'Build', state: 'ready' }]} />,
];

/** The application controls something, and gets each change, or it does not control it. */
export const controlled = [
  <ui.Select key="" options={sizes} value={maybe} onValueChange={run} />,
  // @ts-expect-error -- nobody could change this value
  <ui.Select key="" options={sizes} value="s" />,
  // @ts-expect-error -- the application or the component has the value, not both
  <ui.Select key="" options={sizes} value="s" defaultValue="l" onValueChange={run} />,
  <ui.NumberInput key="" value={amount} onValueChange={run} />,
  <ui.NumberInput key="" value={4} readOnly />,
  // @ts-expect-error -- nobody could change this value
  <ui.NumberInput key="" value={4} />,
  <ui.TextInput key="" value={text} onChange={run} />,
  <ui.TextInput key="" value={text} readOnly />,
  // @ts-expect-error -- nobody could change this value
  <ui.TextInput key="" value={text} />,
  // @ts-expect-error -- the application or the browser has the value, not both
  <ui.TextArea key="" value={text} defaultValue={text} onChange={run} />,
  // @ts-expect-error -- nobody could change this value
  <ui.SearchInput key="" label="Search" value={text} />,
  // @ts-expect-error -- nobody could change this value
  <ui.PasswordInput key="" value={text} />,
  <ui.Checkbox key="" checked={on} onCheckedChange={run}>
    All
  </ui.Checkbox>,
  // @ts-expect-error -- nobody could change this value
  <ui.Checkbox key="" checked={on}>
    All
  </ui.Checkbox>,
  // @ts-expect-error -- nobody could change this value
  <ui.Switch key="" checked>
    Retry
  </ui.Switch>,
  // @ts-expect-error -- nobody could change this value
  <ui.MenuCheckboxItem key="" checked>
    Grid
  </ui.MenuCheckboxItem>,
  <ui.ToggleButton key="" pressed={on} onPressedChange={run}>
    Bold
  </ui.ToggleButton>,
  // @ts-expect-error -- nobody could change this value
  <ui.ToggleButton key="" pressed={on}>
    Bold
  </ui.ToggleButton>,
  <ui.FileUpload key="" value={[]} onValueChange={run} />,
  // @ts-expect-error -- nobody could change this value
  <ui.FileUpload key="" value={[]} />,
  // @ts-expect-error -- nobody could open this folder
  <ui.Tree key="" label="Files" options={files} expanded={['src']} />,
  <ui.Banner key="" open={on} onOpenChange={run} />,
  // @ts-expect-error -- the button of the message would do nothing
  <ui.Banner key="" open />,
  // @ts-expect-error -- the menu could not close
  <ui.Menu key="" open trigger={button}>
    Copy
  </ui.Menu>,
  // @ts-expect-error -- the popover could not close
  <ui.Popover key="" open trigger={button} title="Filter" />,
  // @ts-expect-error -- nobody could open it
  <ui.Disclosure key="" open={on} summary="More" />,
  // @ts-expect-error -- it could not close
  <ui.ShowMore key="" label="Show more" lines={2} open={on} />,
  // @ts-expect-error -- a number of lines is its height
  <ui.ShowMore key="" label="Show more" lines={2} height={200} />,
  <ui.Dialog key="" trigger={button} title="Rename" />,
  <ui.Dialog key="" open={on} onOpenChange={run} title="Rename" />,
  <ui.Dialog key="" defaultOpen title="Welcome" />,
  // @ts-expect-error -- the dialog could not close
  <ui.Dialog key="" open title="Rename" />,
  // @ts-expect-error -- nothing opens the dialog
  <ui.Dialog key="" title="Rename" />,
  // @ts-expect-error -- nothing opens the drawer
  <ui.Drawer key="" title="Details" />,
  // @ts-expect-error -- nothing opens the dialog
  <ui.ConfirmDialog key="" title="Stop?" confirmLabel="Stop" onConfirm={run} />,
];

declare const element: { current: HTMLDivElement | null };
declare const range: Range | null;

/** What a popup stands at, and its name. */
export const places = [
  <ui.Popover key="" anchor={element} open={on} onOpenChange={run} title="Filter" side="left" />,
  <ui.Popover key="" anchor={range} open={on} onOpenChange={run} aria-label="Marks" side="right" />,
  <ui.Popover key="" anchor={{ x: 4, y: 8 }} open={on} onOpenChange={run} title="Place" description="Here" />,
  // @ts-expect-error -- nothing opens the popover
  <ui.Popover key="" title="Filter" />,
  // @ts-expect-error -- nothing opens it, because the anchor is no button
  <ui.Popover key="" anchor={element} title="Filter" />,
  <ui.Popover key="" anchor={element} trigger={button} title="Filter" />,
  <ui.Menu key="" anchor={element} trigger={button}>
    <ui.MenuItem>Copy</ui.MenuItem>
  </ui.Menu>,
  <ui.Popover key="" anchor={element} trigger={button} open={on} onOpenChange={run} title="Filter" />,
  <ui.Popover key="" trigger={button} title="Rooms" openOnHover openDelay={100} closeDelay={400} />,
  // @ts-expect-error -- without `openOnHover`, the time has no effect
  <ui.Popover key="" trigger={button} title="Rooms" openDelay={100} />,
  // @ts-expect-error -- the code of the application opens it, and not the pointer
  <ui.Popover key="" anchor={element} open={on} onOpenChange={run} title="Rooms" openOnHover />,
  // @ts-expect-error -- this is no side
  <ui.Popover key="" trigger={button} title="Filter" side="start" />,
  // @ts-expect-error -- a rectangle has numbers
  <ui.Popover key="" anchor={{ x: '4', y: 8 }} open={on} onOpenChange={run} title="Filter" />,
  // @ts-expect-error -- it has no name
  <ui.Popover key="" trigger={button} />,
  // @ts-expect-error -- it has two names
  <ui.Popover key="" trigger={button} title="Filter" aria-label="Filter" />,
  <ui.Dialog key="" trigger={button} aria-label="A map" size="full" />,
  <ui.Dialog key="" trigger={button} title="A map" size="content" shade="strong" before="Find" />,
  // @ts-expect-error -- a search is no picture
  <ui.Dialog
    key=""
    trigger={button}
    aria-label="Search"
    search={<ui.SearchInput label="Find" />}
    shade="strong"
  />,
  <ui.Dialog key="" trigger={button} header={false} aria-label="Settings" closeOnBack={false}>
    {(close) => close}
  </ui.Dialog>,
  <ui.Drawer key="" trigger={button} title="Run" closeOnBack={false} unsaved={false} />,
  <ui.Popover key="" trigger={button} title="Note" unsaved />,
  // @ts-expect-error -- a question has no text to keep
  <ui.ConfirmDialog key="" trigger={button} title="Stop?" confirmLabel="Stop" onConfirm={run} unsaved />,
  // @ts-expect-error -- it has no name
  <ui.Dialog key="" trigger={button} />,
  // @ts-expect-error -- it has two names
  <ui.Drawer key="" trigger={button} title="Details" aria-label="Details" />,
  <ui.Dialog key="" trigger={button} header={false} aria-label="Settings" size="large" keepMounted>
    {(close) => <header>{close}</header>}
  </ui.Dialog>,
  // @ts-expect-error -- without a head, the content must have a place for the button that closes it
  <ui.Dialog key="" trigger={button} header={false} aria-label="Settings">
    Text
  </ui.Dialog>,
  // @ts-expect-error -- it has no name
  <ui.Dialog key="" trigger={button} header={false}>
    {(close: ReactNode) => close}
  </ui.Dialog>,
  // @ts-expect-error -- without a head, nobody sees the title
  <ui.Dialog key="" trigger={button} header={false} title="Settings" aria-label="Settings">
    {(close: ReactNode) => close}
  </ui.Dialog>,
  // @ts-expect-error -- without a head, the size is fixed
  <ui.Dialog key="" trigger={button} header={false} aria-label="Settings" size="content">
    {(close: ReactNode) => close}
  </ui.Dialog>,
  // @ts-expect-error -- nothing opens it
  <ui.Dialog key="" header={false} aria-label="Settings">
    {(close: ReactNode) => close}
  </ui.Dialog>,
  // @ts-expect-error -- this is no size
  <ui.Dialog key="" trigger={button} title="Map" size="huge" />,
  <ui.ConfirmDialog
    key=""
    anchor={element}
    open={on}
    onOpenChange={run}
    title="Stop?"
    confirmLabel="Stop"
    cancelLabel="Go on"
    disabled
    onConfirm={run}
    extraAction={{ label: 'Stop later', onClick: run }}
  >
    Text
  </ui.ConfirmDialog>,
  // @ts-expect-error -- it stands at its anchor, so nothing else opens it
  <ui.ConfirmDialog
    key=""
    anchor={element}
    trigger={button}
    title="Stop?"
    confirmLabel="Stop"
    onConfirm={run}
  />,
  // @ts-expect-error -- a question always has a visible title
  <ui.ConfirmDialog key="" trigger={button} aria-label="Stop?" confirmLabel="Stop" onConfirm={run} />,
  <ui.Reader key="" anchor={null} open={on} onOpenChange={run} title="report.pdf" />,
  <ui.Reader
    key=""
    anchor={null}
    open={on}
    onOpenChange={run}
    title="report.pdf"
    aside="3 of 12"
    hints={[{ keys: 'J', label: 'Next' }]}
    showAnchor={false}
  />,
  <ui.Dialog key="" trigger={button} title="Files" aside="3" hints={[{ keys: 'J', label: 'Next' }]} />,
  <ui.Dialog key="" trigger={button} aria-label="Files" search={<ui.SearchInput label="Search" />}>
    Files
  </ui.Dialog>,
  <ui.Popover key="" trigger={button} title="Files" aside="3" />,
  // @ts-expect-error -- without a title, there is no head with a place for it
  <ui.Popover key="" trigger={button} aria-label="Files" aside="3" />,
  <ui.Dialog
    key=""
    trigger={button}
    aria-label="Files"
    size="large"
    search={
      <ui.SearchInput
        label="Search"
        filter={<ui.SearchFilter label="Website" mark={<ui.Dot />} onRemove={run} />}
      />
    }
    results={{ id: 'results', onKeyDown: (event) => event.preventDefault() }}
    hints={[{ keys: 'Enter', label: 'Open' }]}
  />,
  // @ts-expect-error -- a filter must be removable
  <ui.SearchFilter key="" label="Website" />,
  // @ts-expect-error -- the height comes from the content, so it never fills the window
  <ui.Dialog
    key=""
    trigger={button}
    aria-label="Files"
    size="full"
    search={<ui.SearchInput label="Search" />}
  />,
  // @ts-expect-error -- only a dialog with a search has results
  <ui.Dialog key="" trigger={button} title="Files" results={{ id: 'results' }} />,
  <ui.Dialog
    key=""
    trigger={button}
    aria-label="A"
    search={<ui.SearchInput label="S" />}
    // @ts-expect-error -- the design of the box is closed
    results={{ style: {} }}
  />,
  // @ts-expect-error -- the search is the head, so there is no title
  <ui.Dialog key="" trigger={button} title="Files" search={<ui.SearchInput label="Search" />} />,
  // @ts-expect-error -- a screen reader needs the name of the window
  <ui.Dialog key="" trigger={button} search={<ui.SearchInput label="Search" />} />,
  // @ts-expect-error -- without a title, there is no head with a place for it
  <ui.Dialog key="" trigger={button} aria-label="Files" aside="3" />,
  // @ts-expect-error -- a key needs a text that says what it does
  <ui.Dialog key="" trigger={button} title="Files" hints={[{ keys: 'J' }]} />,
  // @ts-expect-error -- the reader must know its row
  <ui.Reader key="" open={on} onOpenChange={run} title="report.pdf" />,
  // @ts-expect-error -- the application opens a reader
  <ui.Reader key="" anchor={element} defaultOpen title="report.pdf" />,
  <ui.SearchDialog
    key=""
    trigger={button}
    label="Search"
    query=""
    onQueryChange={run}
    options={[
      { value: 'a', label: 'One' },
      { value: 'b', label: 'Two' },
    ]}
    onTake={(value) => value === 'a'}
  />,
  <ui.SearchDialog
    key=""
    trigger={button}
    label="Search"
    query=""
    onQueryChange={run}
    options={[{ value: 'a', label: 'One' }]}
    // @ts-expect-error -- no option has this value
    onTake={(value) => value === 'c'}
  />,
  // @ts-expect-error -- the application must know the text of the field
  <ui.SearchDialog key="" trigger={button} label="Search" options={[]} onTake={run} />,
  <ui.SearchDialog
    key=""
    trigger={button}
    label="Search"
    query=""
    onQueryChange={run}
    options={[{ value: 'a', label: 'One' }]}
    // @ts-expect-error -- no option has this value
    start="c"
    onTake={run}
  />,
];

/** Why a part opens or closes, and what happens then. */
export const opening = [
  <ui.Menu key="" trigger={button} onOpenChange={(open: boolean) => open}>
    Copy
  </ui.Menu>,
  <ui.Menu
    key=""
    trigger={button}
    onOpenChange={(open, { reason, cancel }) => {
      if (!open && reason === 'escape') cancel();
    }}
    onClosed={run}
    finalFocus={element}
  >
    Copy
  </ui.Menu>,
  <ui.Popover
    key=""
    trigger={button}
    title="Filter"
    onOpenChange={(_, details) => {
      // @ts-expect-error -- this is no reason
      if (details.reason === 'escape-key') details.cancel();
      // @ts-expect-error -- an application gets only the reason and a way to refuse
      details.event.preventDefault();
    }}
  />,
  <ui.Popover key="" trigger={button} title="Filter" initialFocus={element} finalFocus={false} />,
  <ui.Popover key="" trigger={button} title="Filter" finalFocus={() => document.querySelector('a')} />,
  <ui.Menu key="" trigger={button} finalFocus={() => null}>
    Copy
  </ui.Menu>,
  // @ts-expect-error -- the function gives an element, and not its name
  <ui.Dialog key="" trigger={button} title="Rename" finalFocus={() => '#name'} />,
  // @ts-expect-error -- the content is there when it opens, so a ref is sufficient
  <ui.Dialog key="" trigger={button} title="Rename" initialFocus={() => element.current} />,
  // @ts-expect-error -- it is a ref or `false`
  <ui.Popover key="" trigger={button} title="Filter" initialFocus />,
  // @ts-expect-error -- it is a ref, and not the element
  <ui.Popover key="" trigger={button} title="Filter" finalFocus={element.current} />,
  <ui.Dialog
    key=""
    trigger={button}
    title="Rename"
    initialFocus={element}
    finalFocus={element}
    onClosed={run}
  />,
  // @ts-expect-error -- it is a ref, and not a name
  <ui.Dialog key="" trigger={button} title="Rename" initialFocus="#name" />,
  <ui.Drawer
    key=""
    trigger={button}
    title="Details"
    initialFocus={false}
    finalFocus={element}
    onClosed={run}
  />,
  <ui.ConfirmDialog
    key=""
    trigger={button}
    title="Stop?"
    confirmLabel="Stop"
    onConfirm={run}
    initialFocus={element}
    finalFocus={element}
    onClosed={run}
    onOpenChange={(open, details) => open || details.reason === 'done'}
  />,
  // @ts-expect-error -- the arrow keys move the focus in a menu, so it always starts in the list
  <ui.Menu key="" trigger={button} initialFocus={element}>
    Copy
  </ui.Menu>,
  <ui.ContextMenu key="" trigger={button} open={on} onOpenChange={run} onClosed={run} finalFocus={element}>
    Copy
  </ui.ContextMenu>,
  // @ts-expect-error -- the menu could not open or close
  <ui.ContextMenu key="" trigger={button} open={on}>
    Copy
  </ui.ContextMenu>,
  // @ts-expect-error -- a press of the user gives the menu its place
  <ui.ContextMenu key="" trigger={button} defaultOpen>
    Copy
  </ui.ContextMenu>,
  <ui.Combobox key="" options={sizes} open={on} onOpenChange={run} onClosed={run} />,
  <ui.Combobox key="" options={sizes} value="s" onValueChange={run} defaultOpen />,
  // @ts-expect-error -- the list could not close
  <ui.Combobox key="" options={sizes} open />,
  // @ts-expect-error -- the focus stays in the field
  <ui.Combobox key="" options={sizes} finalFocus={element} />,
  <ui.HoverCard key="" href="/" preview="Files" open={on} onOpenChange={run} onClosed={run} />,
  // @ts-expect-error -- the preview could not close
  <ui.HoverCard key="" href="/" preview="Files" open />,
  // @ts-expect-error -- a preview never has the focus
  <ui.HoverCard key="" href="/" preview="Files" initialFocus={element} />,
  <ui.CommandPalette key="" label="Find" options={[]} onClosed={run} finalFocus={element} />,
  // @ts-expect-error -- the focus always starts in the search
  <ui.CommandPalette key="" label="Find" options={[]} initialFocus={element} />,
  // @ts-expect-error -- the browser opens the list, and tells nobody
  <ui.Select key="" options={sizes} onOpenChange={run} />,
];

/** Two properties that make no sense together, or one that needs a second one. */
export const together = [
  <ui.Rating key="" value={4.3} readOnly />,
  // @ts-expect-error -- a rating that nobody can change has no change
  <ui.Rating key="" value={4.3} readOnly onValueChange={run} />,
  <ui.Count key="" label="3 new" count={3} max={9} />,
  <ui.Count key="" label="New" dot />,
  // @ts-expect-error -- a dot has no number, so it has no highest one
  <ui.Count key="" label="New" dot max={9} />,
  // @ts-expect-error -- it needs a number or a dot
  <ui.Count key="" label="New" />,
  <ui.Stat key="" label="Runs" value={3} change="2 more" direction="up" tone="success" />,
  // @ts-expect-error -- a direction needs a change
  <ui.Stat key="" label="Runs" value={3} direction="up" />,
  // @ts-expect-error -- the word needs a direction
  <ui.Stat key="" label="Runs" value={3} change="2 more" directionLabel="More" />,
  <ui.Card key="" title="Release" aside="New" />,
  <ui.Card key="" title="Release" href="/release" />,
  <ui.Card key="" title="Release" onClick={() => undefined} />,
  // @ts-expect-error -- without a title, a screen reader has no name for the press
  <ui.Card key="" onClick={() => undefined} />,
  // @ts-expect-error -- a block has no lines
  <ui.Skeleton key="" size="block" lines={2} />,
  // @ts-expect-error -- `aside` is in the line of the title
  <ui.Card key="" aside="New" />,
  <ui.Link key="" href="/" external={on} externalLabel="(other site)" />,
  // @ts-expect-error -- only a link to another site has this text
  <ui.Link key="" href="/" externalLabel="(other site)" />,
  <ui.CopyButton key="" text="a" showLabel label="Copy code" variant="secondary" />,
  <ui.CopyButton key="" text="a" variant="quiet" tone="danger" />,
  // @ts-expect-error -- a button with only an icon is not in a sentence
  <ui.CopyButton key="" text="a" variant="link" />,
  <ui.Link key="" onClick={() => undefined} />,
  <ui.Link key="" quiet tone="info" href="/" />,
  <ui.Link key="" tone="danger" onClick={() => undefined} />,
  // @ts-expect-error -- a tone is a meaning, and not a color
  <ui.Link key="" quiet tone="blue" href="/" />,
  // @ts-expect-error -- a link must do something
  <ui.Link key="" />,
  // @ts-expect-error -- an action has no new tab
  <ui.Link key="" onClick={() => undefined} target="_blank" />,
  <ui.Shell key="" rail="Pages" railLabel="Pages" />,
  // @ts-expect-error -- a name needs its rail
  <ui.Shell key="" railLabel="Pages" />,
  // @ts-expect-error -- a name needs its panel
  <ui.Shell key="" panelLabel="Details" />,
  <ui.Workspace
    key=""
    storageKey="mail"
    resize="line"
    sidebar={{ label: 'Folders', content: 'Inbox', rail: button, defaultOpen: false }}
    panel={{
      id: 'a',
      label: 'Mail',
      content: 'Text',
      open: on,
      onOpenChange: run,
      wide: on,
      onWideChange: run,
    }}
    bottom={{ label: 'Output', content: 'Lines', open: on }}
  />,
  <ui.Workspace
    key=""
    sidebar={{
      label: 'Folders',
      content: 'Inbox',
      open: on,
      onOpenChange: (_, { reason }) => reason === 'window',
    }}
  />,
  <ui.Workspace
    key=""
    panel={{ id: 'a', label: 'Mail', content: button, header: false, open: on, onOpenChange: run }}
  />,
  <ui.Workspace
    key=""
    sidebar={{ label: 'Folders', content: 'Inbox', defaultSize: 400, closeOnBack: false }}
    bottom={{ label: 'Output', content: 'Lines', defaultSize: 200 }}
  />,
  <ui.Workspace
    key=""
    sidebar={{ label: 'Folders', content: 'Inbox', size: 400, onSizeChange: (size: number) => size }}
  />,
  // @ts-expect-error -- the user could not change the width
  <ui.Workspace key="" sidebar={{ label: 'Folders', content: 'Inbox', size: 400 }} />,
  <ui.Workspace
    key=""
    // @ts-expect-error -- the application or the component has the width, not both
    sidebar={{ label: 'Folders', content: 'Inbox', size: 400, defaultSize: 400, onSizeChange: run }}
  />,
  <ui.ResizeHandle key="" label="Folders" value={320} onValueChange={run} min={240} max={560} normal={320} />,
  // @ts-expect-error -- Enter and a double press need a size
  <ui.ResizeHandle key="" label="Folders" value={320} onValueChange={run} min={240} max={560} />,
  // @ts-expect-error -- a size is a number of pixels
  <ui.Workspace key="" sidebar={{ label: 'Folders', content: 'Inbox', defaultSize: '25rem' }} />,
  <ui.RailButton key="" size="large" label="Harbor" tone="neutral">
    <ui.MoonIcon />
  </ui.RailButton>,
  // @ts-expect-error -- a button for the sidebar has a picture, and its text is the label
  <ui.RailButton key="">Menu</ui.RailButton>,
  // @ts-expect-error -- there is no such size
  <ui.RailButton key="" size="huge" />,
  // @ts-expect-error -- the sidebar could not close
  <ui.Workspace key="" sidebar={{ label: 'Folders', content: 'Inbox', open: on }} />,
  <ui.Workspace
    key=""
    // @ts-expect-error -- the application or the component has the state, not both
    sidebar={{ label: 'Folders', content: 'Inbox', open: on, defaultOpen: on, onOpenChange: run }}
  />,
  // @ts-expect-error -- the panel could not close
  <ui.Workspace key="" panel={{ id: 'a', label: 'Mail', content: 'Text', open: on }} />,
  <ui.Workspace
    key=""
    // @ts-expect-error -- a drag ends this state, so the application must hear of it
    panel={{ id: 'a', label: 'Mail', content: 'Text', open: on, onOpenChange: run, wide: on }}
  />,
  // @ts-expect-error -- without an id, the panel cannot keep its place of reading
  <ui.Workspace key="" panel={{ label: 'Mail', content: 'Text', open: on, onOpenChange: run }} />,
  // @ts-expect-error -- there are two ways to drag
  <ui.Workspace key="" resize="slow" />,
  // @ts-expect-error -- there are two ways to drag
  <ui.Splitter key="" panes={[{ label: 'A', content: 'A' }]} resize="slow" />,
  <ui.EdgeBar key="" side="bottom" aria-label="Actions" />,
  <ui.EdgeBar key="" side="top" of={box} />,
  <ui.EdgeBar key="" side="top" of={[box, box]} />,
  // @ts-expect-error -- a box is a ref, because an element can come later
  <ui.EdgeBar key="" side="top" of="list" />,
  // @ts-expect-error -- it is a head or a foot
  <ui.EdgeBar key="" />,
  // @ts-expect-error -- it is a head or a foot
  <ui.EdgeBar key="" side="start" />,
  <ui.FileUpload key="" multiple maxFiles={3} />,
  // @ts-expect-error -- without `multiple`, it is always one file
  <ui.FileUpload key="" maxFiles={3} />,
  <ui.CodeFiles key="" label="Files" files={[{ path: 'a.ts', code: text }]} />,
  <ui.CodeFiles
    key=""
    label="Files"
    files={[file, { path: 'a.ts', hunks: [] }]}
    variant="plain"
    statusTag={false}
    sideBySide
  />,
  // @ts-expect-error -- only a `well` has a ground beside its cards
  <ui.CodeFiles key="" label="Files" files={[]} variant="sheet" flush />,
  // @ts-expect-error -- only a `well` has a ground beside its cards
  <ui.CodeFiles key="" label="Files" files={[]} variant="plain" flush />,
  // @ts-expect-error -- the files are no card
  <ui.CodeFiles key="" label="Files" files={[]} variant="card" />,
  // @ts-expect-error -- it needs a name
  <ui.CodeFiles key="" files={[]} />,
  // @ts-expect-error -- it needs the files
  <ui.CodeFiles key="" label="Files" />,
  <ui.CodeFiles
    key=""
    label="Files"
    files={[
      {
        path: 'a.ts',
        code: [text],
        addedLines: [2, [3, 5]],
        removedLines: [1],
        gone: [{ before: 1, lines: [text] }],
      },
      { path: 'b.ts', state: 'waiting' },
      { path: 'c.ts', state: 'large', added: 3, removed: 1, viewed: true },
      { path: 'd.ts', state: 'failed', message: text },
      { path: 'e.ts', state: 'loading', code: text },
      { path: 'f.ts', state: 'loading' },
      { path: 'g.ts', state: 'cut', hunks: [] },
      { path: 'h.ts', oldPath: 'i.ts', status: 'renamed', state: 'unchanged' },
    ]}
    onNeedLines={(path: string) => path}
    onMoreLines={(path: string, from: number, to: number) => path + String(from + to)}
    defaultGoneOpen
    onGoneOpenChange={(isOpen: boolean, path: string, before: number) =>
      path + String(isOpen) + String(before)
    }
    hunkBars
    flush
    search="keys"
  />,
  <ui.CodeFiles
    key=""
    label="Files"
    groups={[
      { id: 'a', files: [] },
      { id: 'b', title: text, detail: text, content: <ui.Button>{text}</ui.Button>, files: [file] },
    ]}
    selected={{ path: 'a.ts', group: 'a', side: 'new', line: 5 }}
    start={{ path: 'a.ts', group: 'a' }}
    onNeedLines={(path: string, group: string | undefined) => path + String(group)}
  />,
  // @ts-expect-error -- it has files or groups
  <ui.CodeFiles key="" label="Files" files={[]} groups={[]} />,
  // @ts-expect-error -- a group needs a name of its own
  <ui.CodeFiles key="" label="Files" groups={[{ title: text, files: [] }]} />,
  // @ts-expect-error -- a file needs its lines, or a state that says why there are none
  <ui.CodeFiles key="" label="Files" files={[{ path: 'a.ts' }]} />,
  // @ts-expect-error -- a part of the lines is there
  <ui.CodeFiles key="" label="Files" files={[{ path: 'a.ts', state: 'cut' }]} />,
  // @ts-expect-error -- a binary file has no lines
  <ui.CodeFiles key="" label="Files" files={[{ path: 'a.ts', state: 'binary', code: text }]} />,
  // @ts-expect-error -- it is a change or a complete file
  <ui.CodeFiles key="" label="Files" files={[{ path: 'a.ts', code: text, hunks: [] }]} />,
  <ui.CodeFiles
    key=""
    label="Files"
    // @ts-expect-error -- a line has one of four kinds
    files={[{ path: 'a.ts', hunks: [{ oldStart: 1, newStart: 1, lines: [{ kind: 'moved', text }] }] }]}
  />,
  <ui.CodeFiles
    key=""
    label="Files"
    files={[]}
    // @ts-expect-error -- an icon is an element
    hunkActions={() => [{ label: 'a', icon: 'a', onClick: run }]}
  />,
  <ui.CodeFiles
    key=""
    label="Files"
    files={[]}
    onLinesPress={run}
    selected={{ path: 'a.ts', side: 'new', line: 5, from: { side: 'old', line: 2 } }}
    places={[{ id: 'a', path: 'a.ts', side: 'new', line: 2 }]}
    renderPlace={({ id }, isLost: boolean) => (isLost ? null : id)}
    colors={({ text: own }) => [{ text: own, kind: 'keyword' }]}
    memory="review"
    start={{ path: 'a.ts', lines: [1, 3], side: 'old' }}
    onSeen={run}
    control={{ current: null }}
  />,
  <ui.CodeFiles
    key=""
    label="Files"
    files={[]}
    colors={({ line, side }, { path }) => path + side + String(line)}
  />,
  // @ts-expect-error -- a line is in the old or in the new file
  <ui.CodeFiles key="" label="Files" files={[]} selected={{ path: 'a.ts', side: 'left', line: 5 }} />,
  // @ts-expect-error -- a place needs a name of its own
  <ui.CodeFiles key="" label="Files" files={[]} places={[{ path: 'a.ts', side: 'new', line: 2 }]} />,
  <ui.CodeFiles key="" label="Files" files={[]} size="small" />,
  // @ts-expect-error -- the small form is in a text and does not scroll
  <ui.CodeFiles key="" label="Files" files={[]} size="small" onSeen={run} />,
  <ui.CodeFiles
    key=""
    label="Files"
    files={[]}
    reverted={[{ id: 'a', path: 'a.ts', line: 3, added: 1, removed: 0 }]}
    onUndoRevert={({ id }) => id}
  />,
  <ui.CodeFiles
    key=""
    label="Files"
    files={[]}
    reverted={[
      { id: 'a', path: 'a.ts', added: 1, removed: 0 },
      { id: 'b', path: 'b.ts', after: 'a.ts', added: 1, removed: 0 },
      // @ts-expect-error -- a part of a file has its line, and not a file before it
      { id: 'c', path: 'c.ts', line: 3, after: 'a.ts', added: 1, removed: 0 },
    ]}
  />,
  <ui.LineRemark key="" text={text} detail={text} reason={text} onEdit={run} onRemove={run} />,
  // @ts-expect-error -- a remark has a text
  <ui.LineRemark key="" />,
  <ui.LineRemarkField
    key=""
    label="Remark"
    value={text}
    onValueChange={run}
    onAdd={run}
    onCancel={run}
    busy
  />,
  // @ts-expect-error -- an empty text is no name
  <ui.LineRemarkField key="" label="" value={text} onValueChange={run} onAdd={run} onCancel={run} />,
  // @ts-expect-error -- nobody could save it
  <ui.LineRemarkField key="" label="Remark" value={text} onValueChange={run} onCancel={run} />,
  <ui.Pagination key="" label="Pages" count={3} value={2} href={(page) => `/${String(page)}`} />,
  // @ts-expect-error -- with links, the address says which page it is
  <ui.Pagination key="" label="Pages" count={3} href={(page: number) => `/${String(page)}`} />,
  <ui.Button key="" variant="link" size="tiny">
    Show all
  </ui.Button>,
  <ui.Button key="" variant="primary" tone="danger">
    Delete all
  </ui.Button>,
  <ui.IconButton key="" label="More" tone="neutral">
    x
  </ui.IconButton>,
  <ui.Banner key="" lasting title="No connection" />,
  // @ts-expect-error -- the application takes a lasting banner away
  <ui.Banner key="" lasting defaultOpen={false} title="No connection" />,
  <ui.Row key="" opens="dialog" expanded={false} onClick={run}>
    Settings
  </ui.Row>,
  // @ts-expect-error -- a row that opens a dialog does not fold
  <ui.Row key="" opens="dialog" expanded={false} onExpandedChange={run} onClick={run}>
    Settings
  </ui.Row>,
  // @ts-expect-error -- a link cannot be busy
  <ui.Row key="" onClick={run} actions={[{ label: 'Open', icon: <ui.CloseIcon />, href: '/a', busy: true }]}>
    plan.md
  </ui.Row>,
  // @ts-expect-error -- a main button is only red, for a loss
  <ui.Button key="" variant="primary" tone="success">
    Save
  </ui.Button>,
  <ui.Button key="" tone="warning">
    Allow all files
  </ui.Button>,
  <ui.Button key="" tone="danger" round>
    Stop
  </ui.Button>,
  <ui.Button key="" variant="quiet" flush tone="info">
    Open
  </ui.Button>,
  <ui.Button key="" variant="quiet" flush="end">
    Refresh
  </ui.Button>,
  // @ts-expect-error -- only `start` and `end`
  <ui.Button key="" variant="quiet" flush="both">
    Refresh
  </ui.Button>,
  // @ts-expect-error -- only a quiet button has no ground at rest
  <ui.Button key="" variant="primary" flush>
    Save
  </ui.Button>,
  // @ts-expect-error -- only a button with a text can stand in a sentence
  <ui.IconButton key="" label="Close" variant="link">
    x
  </ui.IconButton>,
  // @ts-expect-error -- a button has no address: use `ButtonLink`
  <ui.Button key="" href="/" />,
  // @ts-expect-error -- a card has no value
  <ui.Card key="" defaultValue="a" />,
];

/** What a screen reader needs. */
export const accessible = [
  <ui.IconButton key="" label="Close">
    <ui.CloseIcon />
  </ui.IconButton>,
  <ui.IconButton key="" label={text}>
    <ui.CloseIcon />
  </ui.IconButton>,
  // @ts-expect-error -- it needs a name
  <ui.IconButton key="">
    <ui.CloseIcon />
  </ui.IconButton>,
  // @ts-expect-error -- an empty text is no name
  <ui.IconButton key="" label="">
    <ui.CloseIcon />
  </ui.IconButton>,
  <ui.Switch key="" aria-label="Retry" />,
  <ui.Switch key="" aria-label={text} />,
  <ui.Switch key="" aria-label={`Retry ${text}`} />,
  <ui.Switch key="" aria-labelledby={`retry-${text}`} />,
  <ui.Switch key="" aria-labelledby="retry" checked={on} onCheckedChange={run} />,
  <ui.Switch key="" detail="12 EUR" aria-label={text}>
    Large machines
  </ui.Switch>,
  <ui.Switch key="">
    <b>Retry</b> after {amount} minutes
  </ui.Switch>,
  <ui.Switch key="">{text}</ui.Switch>,
  // @ts-expect-error -- it needs a text or a name
  <ui.Switch key="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Switch key="" aria-label="" />,
  // @ts-expect-error -- nothing is no text
  <ui.Switch key="">{null}</ui.Switch>,
  // @ts-expect-error -- a value beside a text needs the text
  <ui.Switch key="" aria-label="Large machines" detail="12 EUR" />,
  // @ts-expect-error -- a screen reader reads only one of the two
  <ui.Switch key="" aria-label="Retry" aria-labelledby="retry" />,
  // @ts-expect-error -- it needs a text or a name, also with other properties
  <ui.Switch key="" defaultChecked disabled />,
  <ui.Checkbox key="" aria-label="All" mixed />,
  <ui.Checkbox key="" aria-label={`Select ${text}`} checked={on} onCheckedChange={run} />,
  <ui.Checkbox key="" aria-labelledby="all" />,
  <ui.Checkbox key="">{maybe}</ui.Checkbox>,
  // @ts-expect-error -- it needs a text or a name
  <ui.Checkbox key="" />,
  // @ts-expect-error -- it needs a text or a name
  <ui.Checkbox key="" mixed checked={on} onCheckedChange={run} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Checkbox key="" aria-label="" />,
  <ui.Lightbox key="" label="Pictures" images={[{ src: '/a.jpg', alt: 'A bridge' }]} />,
  // @ts-expect-error -- a picture needs a text
  <ui.Lightbox key="" label="Pictures" images={[{ src: '/a.jpg' }]} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Lightbox key="" label="Pictures" images={[{ src: '/a.jpg', alt: '' }]} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Avatar key="" name="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.AvatarGroup key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.ButtonGroup key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Carousel key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.CommandPalette key="" label="" options={[]} />,
  // @ts-expect-error -- an empty text is no name
  <ui.ConfirmDialog key="" trigger={button} title="" confirmLabel="Stop" onConfirm={run} />,
  // @ts-expect-error -- an empty text is no name
  <ui.ConfirmDialog key="" trigger={button} title="Stop?" confirmLabel="" onConfirm={run} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Count key="" label="" count={3} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Dialog key="" trigger={button} title="" />,
  <ui.Dialog key="" trigger={button} title={<b>Rename</b>} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Disclosure key="" summary="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Drawer key="" trigger={button} title="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.EmptyState key="" title="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Field key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Fieldset key="" legend="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Group key="" title="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.ListItem key="" title="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Meter key="" label="" value={3} />,
  // @ts-expect-error -- an empty text is no name
  <ui.NavList key="" title="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.NavTabs key="" aria-label="" />,
  // @ts-expect-error -- it needs a name
  <ui.NavTabs key="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Pagination key="" label="" count={3} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Popover key="" trigger={button} title="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Progress key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.ProgressCircle key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.ScrollArea key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.SearchInput key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Splitter key="" panes={[{ label: '', content: 'A' }]} />,
  // @ts-expect-error -- an empty text is no name
  <ui.ResizeHandle key="" label="" value={320} onValueChange={run} min={240} max={560} normal={320} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Workspace key="" sidebar={{ label: '', content: 'Inbox' }} />,
  <ui.Workspace
    key=""
    // @ts-expect-error -- an empty text is no name
    panel={{ id: 'a', label: '', content: 'Text', open: on, onOpenChange: run }}
  />,
  // @ts-expect-error -- an empty text is no name
  <ui.Workspace key="" bottom={{ label: '', content: 'Lines' }} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Table key="" caption="" rows={sizes} rowKey={(row) => row.value} columns={[]} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Tabs key="" label="" options={tabs} />,
  // @ts-expect-error -- an empty text is no name
  <ui.TimelineItem key="" title="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.Toolbar key="" label="" options={[]} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Toolbar key="" label="Edit" options={[{ label: '', onClick: run }]} />,
  <ui.RowLinks key="" rows={['a', 'b']} links={[{ from: 'a', to: 'b', tone: 'warning' }]}>
    text
  </ui.RowLinks>,
  <ui.RowLinks key="" rows={[1, 2]} links={[{ from: 1, to: 2 }]}>
    text
  </ui.RowLinks>,
  // @ts-expect-error -- there is no row with this key
  <ui.RowLinks key="" rows={['a', 'b']} links={[{ from: 'a', to: 'c' }]}>
    text
  </ui.RowLinks>,
  // @ts-expect-error -- a key of a different type is no key of a row
  <ui.RowLinks key="" rows={[1, 2]} links={[{ from: '1', to: 2 }]}>
    text
  </ui.RowLinks>,
  // @ts-expect-error -- a link has one of three tones
  <ui.RowLinks key="" rows={['a', 'b']} links={[{ from: 'a', to: 'b', tone: 'danger' }]}>
    text
  </ui.RowLinks>,
  // @ts-expect-error -- without the order of the rows, the server does not know the lanes
  <ui.RowLinks key="" links={[]}>
    text
  </ui.RowLinks>,
  <ui.Row key="" onClick={run} expanded={false} onExpandedChange={run} foldLabel="The files in src" level={2}>
    src
  </ui.Row>,
  <ui.Row key="" expanded={false} onExpandedChange={run}>
    src
  </ui.Row>,
  // @ts-expect-error -- the press opens something else, so the arrow is a button and needs a name
  <ui.Row key="" onClick={run} expanded={false} onExpandedChange={run}>
    src
  </ui.Row>,
  <ui.Row key="" href="/a" chosen chosenAs="page">
    Home
  </ui.Row>,
  <ui.Row key="">Only a text</ui.Row>,
  // @ts-expect-error -- without `onExpandedChange`, the row could not open
  <ui.Row key="" onClick={run} expanded={false}>
    src
  </ui.Row>,
  // @ts-expect-error -- a link cannot be off
  <ui.Row key="" href="/a" disabled>
    Home
  </ui.Row>,
  // @ts-expect-error -- an empty text is no name
  <ui.Row key="" onClick={run} actions={[{ label: '', icon: <ui.CloseIcon />, onClick: run }]}>
    report.pdf
  </ui.Row>,
  // @ts-expect-error -- an empty text is no name
  <ui.RowList key="" label="" />,
  // @ts-expect-error -- an empty text is no name
  <ui.RowGroup key="" title="">
    {button}
  </ui.RowGroup>,
  <ui.ChoiceList key="" label="Folders" options={folders} onTake={(value: 'a' | 'b') => value} arrow />,
  <ui.ChoiceList key="" label="Folders" options={folders} onTake={run} defaultValue="b" onConfirm={run} />,
  <ui.ChoiceList key="" label="Folders" options={folders} onTake={run} value={null} onValueChange={run} />,
  <ui.ChoiceList
    key=""
    label="Results"
    options={folders}
    onTake={run}
    field={field}
    onClear={run}
    numbered
  />,
  <ui.ChoiceList
    key=""
    label="Off"
    onTake={run}
    options={[{ value: 'a', label: 'A', disabled: true, reason: 'Old' }]}
  />,
  // @ts-expect-error -- the list needs a name
  <ui.ChoiceList key="" options={folders} onTake={run} />,
  // @ts-expect-error -- an empty text is no name
  <ui.ChoiceList key="" label="" options={folders} onTake={run} />,
  // @ts-expect-error -- an empty text is no name
  <ui.ChoiceList key="" label="Folders" options={[{ value: 'a', label: '' }]} onTake={run} />,
  <ui.ChoiceList
    key=""
    label="Folders"
    // @ts-expect-error -- a row that is off must say why
    options={[{ value: 'a', label: 'A', disabled: true }]}
    onTake={run}
  />,
  // @ts-expect-error -- a reason is only for a row that is off
  <ui.ChoiceList key="" label="Folders" options={[{ value: 'a', label: 'A', reason: 'Old' }]} onTake={run} />,
  // @ts-expect-error -- no option has this value
  <ui.ChoiceList key="" label="Folders" options={folders} onTake={run} defaultValue="c" />,
  // @ts-expect-error -- without `onValueChange`, the highlight could not move
  <ui.ChoiceList key="" label="Folders" options={folders} onTake={run} value="a" />,
  // @ts-expect-error -- a field always highlights the first row
  <ui.ChoiceList key="" label="Results" options={folders} onTake={run} field={field} defaultValue="a" />,
  // @ts-expect-error -- the digits are for a field, because the list jumps to a name
  <ui.ChoiceList key="" label="Folders" options={folders} onTake={run} numbered />,
  <ui.ChoiceMenu
    key=""
    label="Printer"
    searchLabel="Search printers"
    trigger={button}
    anchor={element}
    groups={[{ label: 'All', options: sizes }]}
    defaultValue="s"
    values={(size) => [
      {
        label: 'Paper',
        value: size,
        onValueChange: (paper: 's' | 'l') => paper,
        options: [
          { value: 's', label: 'Small', hint: 'Default' },
          { value: 'l', label: 'Large', disabled: on, reason: why },
        ],
      } satisfies ui.ChoiceMenuValues<'s' | 'l'>,
    ]}
    settings={[
      {
        label: 'Color',
        value: 'a',
        onValueChange: run,
        options: [{ value: 'a', label: 'All' }],
        note: 'All',
      },
      {
        label: 'Who',
        hideLabel: true,
        showIcons: true,
        value: 'a',
        onValueChange: run,
        options: [{ value: 'a', label: 'All', icon: button, iconTone: 'attention' }],
      },
      { label: 'Two sides', beside: true, checked: on, onCheckedChange: run },
      { text: '2 jobs wait', actions: button },
    ]}
  />,
  <ui.ChoiceMenu
    key=""
    label="Printer"
    searchLabel="Search printers"
    trigger={button}
    groups={[{ options: sizes }]}
    // @ts-expect-error -- this is no option
    defaultValue="m"
  />,
  // @ts-expect-error -- without `onValueChange`, the user could not change the value
  <ui.ChoiceMenu key="" label="Printer" searchLabel="Search" trigger={button} groups={[]} value="s" />,
  <ui.ChoiceMenu
    key=""
    label="Printer"
    searchLabel="Search"
    trigger={button}
    groups={[]}
    values={() => [
      {
        label: 'Paper',
        value: 's',
        // @ts-expect-error -- with its type, it knows only its own values
        options: [{ value: 'm', label: 'Medium' }],
        onValueChange: run,
      } satisfies ui.ChoiceMenuValues<'s' | 'l'>,
    ]}
  />,
  // @ts-expect-error -- nothing opens it
  <ui.ChoiceMenu key="" label="Printer" searchLabel="Search" groups={[]} />,
  <ui.ChoiceButton key="" variant="quiet" round detail="A4" marks={[]}>
    Office printer
  </ui.ChoiceButton>,
  // @ts-expect-error -- it has no name
  <ui.ChoiceButton key="" detail="A4" />,
  <ui.CutText key="" end={8}>
    main
  </ui.CutText>,
  // @ts-expect-error -- only a text can be cut
  <ui.CutText key="">{button}</ui.CutText>,
  <ui.ChoicePopup
    key=""
    label="Files"
    options={folders}
    onTake={run}
    field={field}
    open
    onClose={run}
    side="top"
  />,
  // @ts-expect-error -- without `onClose`, Escape could not close it
  <ui.ChoicePopup key="" label="Files" options={folders} onTake={run} field={field} open />,
  // @ts-expect-error -- a popup needs its field
  <ui.ChoicePopup key="" label="Files" options={folders} onTake={run} open onClose={run} />,
  <ui.ChoicePopup
    key=""
    label="Files"
    options={folders}
    onTake={run}
    field={field}
    open
    onClose={run}
    // @ts-expect-error -- it is above or below the field
    side="left"
  />,
  // @ts-expect-error -- an empty text is no name
  <ui.Tooltip key="" text="">
    {button}
  </ui.Tooltip>,
  // @ts-expect-error -- an empty text is no name
  <ui.Tour key="" label="" steps={[]} />,
  // @ts-expect-error -- an empty text is no name
  <ui.Tree key="" label="" options={files} />,
];

const open = [
  { value: 'a', label: 'Overview', fixed: true },
  { value: 'b', label: 'App.tsx', tooltip: 'src/App.tsx', detail: '3/7', shrinks: true },
] as const;
const see = (value: 'a' | 'b'): string => value;
declare const dynamic: ui.DocumentTab[];

/** The tabs that the user can close. The application keeps the list and the chosen one. */
export const documents = [
  <ui.DocumentTabs key="" id="f" label="Open" options={open} value="b" onValueChange={see} onClose={see} />,
  <ui.DocumentTabs
    key=""
    id="f"
    label="Open"
    options={dynamic}
    value={text}
    onValueChange={run}
    onClose={run}
  />,
  <ui.DocumentTabs
    key=""
    id="f"
    label="Open"
    options={[]}
    value={undefined}
    onValueChange={run}
    onClose={run}
  />,
  // @ts-expect-error -- no tab has this value
  <ui.DocumentTabs key="" id="f" label="Open" options={open} value="c" onValueChange={see} onClose={see} />,
  // @ts-expect-error -- it needs the answer to a closed tab
  <ui.DocumentTabs key="" id="f" label="Open" options={open} value="a" onValueChange={see} />,
  // @ts-expect-error -- it needs the answer to a choice
  <ui.DocumentTabs key="" id="f" label="Open" options={open} value="a" onClose={see} />,
  // @ts-expect-error -- it needs an id for its panel
  <ui.DocumentTabs key="" label="Open" options={open} value="a" onValueChange={see} onClose={see} />,
  <ui.DocumentTabs
    key=""
    id="f"
    label="Open"
    options={open}
    value="a"
    // @ts-expect-error -- the application keeps the chosen tab
    defaultValue="a"
    onValueChange={run}
    onClose={run}
  />,
  // @ts-expect-error -- an empty text is no name
  <ui.DocumentTabs key="" id="f" label="" options={open} value="a" onValueChange={see} onClose={see} />,
  <ui.DocumentTabs
    key=""
    id="f"
    label="Open"
    // @ts-expect-error -- an empty text is no name
    options={[{ value: 'a', label: '' }]}
    value="a"
    onValueChange={run}
    onClose={run}
  />,
  <ui.DocumentTabPanel key="" tabs="f" value="a" />,
  // @ts-expect-error -- it needs the id of the tabs
  <ui.DocumentTabPanel key="" value="a" />,
  // @ts-expect-error -- it needs the chosen tab
  <ui.DocumentTabPanel key="" tabs="f" />,
  // @ts-expect-error -- it has its own id
  <ui.DocumentTabPanel key="" id="p" tabs="f" value="a" />,
];

const states = [
  { value: 'passed', label: 'passed', tone: 'success' },
  { value: 'open', label: 'open' },
] as const;
const two = [
  { label: 'a', value: 1 },
  { label: 'b', value: 2 },
] as const;
const five = [
  { label: 'a', value: 1, shade: 5 },
  { label: 'b', value: 1, shade: 4 },
  { label: 'c', value: 1, shade: 3 },
  { label: 'd', value: 1, shade: 2 },
  { label: 'e', value: 1, shade: 1 },
] as const;
declare const some: ui.SharePart[];

/** Meters with more than one part need a name, or are only decoration. */
export const meters = [
  <ui.SegmentMeter key="" label="Steps" states={states} items={['passed', 'open']} />,
  <ui.SegmentMeter key="" decorative states={states} items={[]} />,
  // @ts-expect-error -- it needs a name
  <ui.SegmentMeter key="" states={states} items={[]} />,
  // @ts-expect-error -- an empty text is no name
  <ui.SegmentMeter key="" label="" states={states} items={[]} />,
  // @ts-expect-error -- a decoration has no name
  <ui.SegmentMeter key="" decorative label="Steps" states={states} items={[]} />,
  // @ts-expect-error -- no state has this value
  <ui.SegmentMeter key="" label="Steps" states={states} items={['failed']} />,
  <ui.GroupMeter key="" label="Checks" states={states} items={['open']} />,
  // @ts-expect-error -- no state has this value
  <ui.GroupMeter key="" label="Checks" states={states} items={['failed']} />,
  // @ts-expect-error -- it needs a name
  <ui.GroupMeter key="" states={states} items={[]} />,
  // @ts-expect-error -- a color is a tone, or the place in the list
  <ui.GroupMeter key="" label="Checks" states={[{ value: 'a', label: 'a', color: 'red' }]} items={[]} />,
  <ui.ShareMeter key="" label="Storage" parts={two} />,
  <ui.ShareMeter
    key=""
    label="Storage"
    parts={[
      { label: 'a', value: 1 },
      { label: 'b', value: 2 },
      { label: 'c', value: 3 },
    ]}
    tone="info"
  />,
  <ui.ShareMeter key="" decorative parts={some} />,
  // @ts-expect-error -- one part is no share
  <ui.ShareMeter key="" label="Storage" parts={[{ label: 'a', value: 1 }]} />,
  // @ts-expect-error -- six parts are too many
  <ui.ShareMeter key="" label="Storage" parts={[...two, ...two, ...two]} />,
  <ui.ShareMeter key="" label="Context" tone="neutral" parts={five} limit={9} limitTone="attention" />,
  // @ts-expect-error -- the sixth part must be free
  <ui.ShareMeter key="" label="Context" parts={[...five, { label: 'f', value: 1 }]} />,
  <ui.ShareMeter key="" label="Context" parts={[...five, { label: 'f', value: 1, free: true }]} />,
  // @ts-expect-error -- there are five shades
  <ui.ShareMeter key="" label="Context" parts={[...two, { label: 'c', value: 1, shade: 6 }]} />,
  // @ts-expect-error -- a part has a tone or a shade
  <ui.ShareMeter key="" label="Context" parts={[...two, { label: 'c', value: 1, shade: 1, tone: 'info' }]} />,
  // @ts-expect-error -- a mark in a cell would need a limit for each row
  <ui.ShareMeter key="" label="Context" whole={9} parts={two} limitTone="attention" />,
  <ui.MeterColor key="" shade={5} />,
  // @ts-expect-error -- the color is the one of a place, or a shade
  <ui.MeterColor key="" shade={5} part={1} />,
  // @ts-expect-error -- it needs a name
  <ui.ShareMeter key="" parts={two} />,
  <ui.ForecastMeter key="" label="Budget" used={1} forecast={2} expected={1} max={4} tone="warning" />,
  <ui.ForecastMeter key="" decorative used={1} forecast={2} />,
  // @ts-expect-error -- it needs a forecast
  <ui.ForecastMeter key="" label="Budget" used={1} />,
  // @ts-expect-error -- it needs a name
  <ui.ForecastMeter key="" used={1} forecast={2} />,
  // @ts-expect-error -- a decoration has no words
  <ui.ForecastMeter key="" decorative valueText="1 of 4" used={1} forecast={2} />,
  <ui.DiffCount key="" added={1} removed={0} />,
  // @ts-expect-error -- it needs both numbers
  <ui.DiffCount key="" added={1} />,
  // @ts-expect-error -- its text comes from the numbers
  <ui.DiffCount key="" added={1} removed={2}>
    3
  </ui.DiffCount>,
  <ui.DiffMeter key="" label="report.ts" added={1} removed={2} />,
  // @ts-expect-error -- it needs both numbers
  <ui.DiffMeter key="" label="report.ts" added={1} />,
  // @ts-expect-error -- its tones are fixed
  <ui.DiffMeter key="" label="report.ts" added={1} removed={2} tone="info" />,
  // @ts-expect-error -- it needs a name
  <ui.DiffMeter key="" added={1} removed={2} />,
  <ui.Meter key="" label="Budget" value={1} size="small" />,
  // @ts-expect-error -- there is no such height
  <ui.Meter key="" label="Budget" value={1} size="tiny" />,
  // @ts-expect-error -- a task has no size
  <ui.Progress key="" label="Upload" value={1} size="small" />,
];

declare const why: string | undefined;
declare const items: ReactNode;
declare const runMenu: ui.MenuLink<'build' | 'test'>;

/** The items of a menu, and the menu itself. */
export const menus = [
  <ui.MenuItem key="" icon={<ui.CopyIcon />} detail="With all files" hint={12} end={<ui.Dot label="New" />}>
    Copy
  </ui.MenuItem>,
  <ui.MenuItem key="" tone="attention" movesFocus onClick={run}>
    Rename {text}
  </ui.MenuItem>,
  // @ts-expect-error -- an item needs a text
  <ui.MenuItem key="" />,
  // @ts-expect-error -- an item has one of three tones
  <ui.MenuItem key="" tone="success">
    Copy
  </ui.MenuItem>,
  <ui.MenuItem key="" disabled={on} reason="You are offline.">
    Copy
  </ui.MenuItem>,
  <ui.MenuItem key="" disabled={why !== undefined} reason={why}>
    Copy
  </ui.MenuItem>,
  // @ts-expect-error -- the item is not off, so nobody sees the reason
  <ui.MenuItem key="" reason="You are offline.">
    Copy
  </ui.MenuItem>,
  // @ts-expect-error -- the item is not off, so nobody sees the reason
  <ui.MenuCheckboxItem key="" reason="You are offline.">
    Grid
  </ui.MenuCheckboxItem>,
  <ui.MenuCheckboxItem key="" mark="switch" checked={on} onCheckedChange={run}>
    Sounds
  </ui.MenuCheckboxItem>,
  <ui.MenuRadioGroup
    key=""
    label="Size"
    closeOnChoice
    options={[
      { value: 's', label: 'Small', detail: 'For a list' },
      { value: 'l', label: 'Large', disabled: true, reason: 'No room' },
    ]}
    defaultValue="s"
  />,
  // @ts-expect-error -- an option needs a text
  <ui.MenuRadioGroup key="" label="Size" options={[{ value: 's', label: '' }]} />,
  <ui.MenuRadioGroup
    key=""
    label="Size"
    columns={['Read', 'Write']}
    columnsNote="Credits"
    options={[
      { value: 's', label: 'S', cells: ['1', <b key="">2</b>] },
      { value: 'm', label: 'M', cells: ['1', null] },
      { value: 'l', label: 'L' },
    ]}
    defaultValue="m"
  />,
  <ui.MenuRadioGroup
    key=""
    label="Size"
    columns={['Read', 'Write']}
    // @ts-expect-error -- there are two columns
    options={[{ value: 's', label: 'S', cells: ['1'] }]}
  />,
  <ui.MenuRadioGroup
    key=""
    label="Size"
    // @ts-expect-error -- the columns have no names
    options={[{ value: 's', label: 'S', cells: ['1'] }]}
  />,
  // @ts-expect-error -- a note of no columns
  <ui.MenuRadioGroup key="" label="Size" options={sizes} columnsNote="Credits" />,
  // @ts-expect-error -- the option is not off, so nobody sees the reason
  <ui.MenuRadioGroup key="" label="Size" options={[{ value: 's', label: 'S', reason: 'No room' }]} />,
  // @ts-expect-error -- a group needs a title
  <ui.MenuGroup key="" label="">
    {items}
  </ui.MenuGroup>,
  // @ts-expect-error -- a control needs a title
  <ui.MenuContent key="">{items}</ui.MenuContent>,
  <ui.MenuSubmenu key="" label="Share" open={on} onOpenChange={run} disabled={on} reason={why}>
    {() => items}
  </ui.MenuSubmenu>,
  // @ts-expect-error -- the submenu could not close
  <ui.MenuSubmenu key="" label="Share" open>
    {items}
  </ui.MenuSubmenu>,
  // @ts-expect-error -- the row of a submenu needs a text
  <ui.MenuSubmenu key="" label="">
    {items}
  </ui.MenuSubmenu>,
  <ui.Menu key="" trigger={button} side="top" align="end">
    {() => items}
  </ui.Menu>,
  // @ts-expect-error -- a menu opens above or below its button
  <ui.Menu key="" trigger={button} side="left">
    {items}
  </ui.Menu>,
  <ui.ContextMenu key="" trigger={button}>
    {() => items}
  </ui.ContextMenu>,
  <ui.SharedMenu key="" menu={runMenu} align="end" onOpenChange={run}>
    {(name) => (name === 'build' ? items : null)}
  </ui.SharedMenu>,
  <ui.SharedMenu key="" menu={runMenu}>
    {/* @ts-expect-error -- no button gives this key */}
    {(name) => (name === 'deploy' ? items : null)}
  </ui.SharedMenu>,
  // @ts-expect-error -- a press gives the menu its place and its key
  <ui.SharedMenu key="" menu={runMenu} defaultOpen>
    {() => items}
  </ui.SharedMenu>,
  <ui.IconButton key="" label="More" {...runMenu.button('build')}>
    <ui.MoreIcon />
  </ui.IconButton>,
  // @ts-expect-error -- the menu does not know this key
  <ui.Card key="" {...runMenu.area('deploy')} />,
  <ui.Row
    key=""
    {...runMenu.area('test')}
    onClick={run}
    actions={[{ label: 'More', icon: <ui.MoreIcon />, ...runMenu.button('test') }]}
  >
    Test
  </ui.Row>,
  <ui.Row
    key=""
    onClick={run}
    // @ts-expect-error -- the button would do nothing
    actions={[{ label: 'More', icon: <ui.MoreIcon /> }]}
  >
    Test
  </ui.Row>,
];

/** A length of time counts, or it is complete. */
export const times = [
  <ui.Duration key="" value={1200} />,
  <ui.Duration key="" since={new Date()} short />,
  // @ts-expect-error -- it needs a length or a start
  <ui.Duration key="" />,
  // @ts-expect-error -- it cannot have both
  <ui.Duration key="" value={1} since={2} />,
  // @ts-expect-error -- the length is a number of milliseconds
  <ui.Duration key="" value="28m" />,
  <ui.RelativeTime key="" date="2026-03-02T09:14:00Z" locale="de" />,
  // @ts-expect-error -- it needs a moment
  <ui.RelativeTime key="" />,
  // @ts-expect-error -- the component writes the text
  <ui.RelativeTime key="" date={0}>
    Today
  </ui.RelativeTime>,
  <ui.Spinner key="" size="medium" tone="info" label="Runs" late />,
  // @ts-expect-error -- there is one spinner, and it has three sizes
  <ui.Spinner key="" size="xl" />,
  // @ts-expect-error -- the time is always the same
  <ui.Spinner key="" late={500} />,
];

/** The parts of a rich text. */
export const rich = [
  <ui.Prose key="" compact quiet />,
  <ui.Prose key="" compact strong size="large" />,
  // @ts-expect-error -- a title is not quiet
  <ui.Prose key="" strong quiet />,
  // @ts-expect-error -- the form is on or off
  <ui.Prose key="" compact="yes" />,
  <ui.List key="" compact marks="word" />,
  // @ts-expect-error -- this width does not exist
  <ui.List key="" marks="wide" />,
  <ui.DescriptionList key="" compact items={[]} />,
  <ui.Note key="" title="Tip" icon={<ui.ImageIcon />} />,
  // @ts-expect-error -- the icon stands at the title
  <ui.Note key="" icon={<ui.ImageIcon />} />,
  <ui.Text key="" caption />,
  // @ts-expect-error -- a caption has its own size
  <ui.Text key="" caption size="l" />,
  <ui.Text key="" caption tone="danger" />,
  <ui.Heading key="" level={3} size="caption" />,
  <ui.FileLink key="" path="src/app.ts" href="/src/app.ts" />,
  <ui.FileLink key="" path="src/app.ts" onClick={run} busy={on} />,
  <ui.FileLink key="" path="src/app.ts" missing />,
  // @ts-expect-error -- a file has a name
  <ui.FileLink key="" path="" />,
  // @ts-expect-error -- a link does not wait
  <ui.FileLink key="" path="a.ts" href="/a.ts" busy />,
  // @ts-expect-error -- nothing can press a file that is not there
  <ui.FileLink key="" path="a.ts" href="/a.ts" missing />,
  <ui.ProseImage key="" src="/a.png" alt="A chart" width={640} height={320} />,
  // @ts-expect-error -- a picture needs a text
  <ui.ProseImage key="" src="/a.png" />,
];

const stops = [
  { value: 'low', label: 'Low' },
  { value: 'high', label: 'High', disabled: true, reason: 'Not in this plan' },
] as const;

/** A track with stops. */
export const tracks = [
  <ui.StopTrack key="" label="Effort" options={stops} defaultValue="low" name="effort" />,
  <ui.StopTrack
    key=""
    label="Effort"
    options={stops}
    value="low"
    onValueChange={(stop: 'low' | 'high') => stop}
    action={{ label: 'Default', onClick: run }}
  />,
  <ui.StopTrack key="" label="Effort" options={stops} names="title" />,
  <ui.StopTrack
    key=""
    label="Effort"
    options={stops}
    emptyText="Automatic"
    action={{ label: 'Default', 'aria-label': 'Default effort', onClick: run }}
  />,
  <ui.StopTrack
    key=""
    label="Effort"
    options={stops}
    // @ts-expect-error -- a person says the words that they see
    action={{ label: 'Default', 'aria-label': 'Normal effort', onClick: run }}
  />,
  // @ts-expect-error -- there is no such place
  <ui.StopTrack key="" label="Effort" options={stops} names="head" />,
  // @ts-expect-error -- no stop has this value
  <ui.StopTrack key="" label="Effort" options={stops} defaultValue="medium" />,
  // @ts-expect-error -- nobody could change this value
  <ui.StopTrack key="" label="Effort" options={stops} value="low" />,
  // @ts-expect-error -- a track needs a title
  <ui.StopTrack key="" label="" options={stops} />,
  // @ts-expect-error -- a stop needs a name
  <ui.StopTrack key="" label="Effort" options={[{ value: 'low', label: '' }]} />,
  // @ts-expect-error -- the stop is not off, so nobody sees the reason
  <ui.StopTrack key="" label="Effort" options={[{ value: 'low', label: 'Low', reason: 'No' }]} />,
  // @ts-expect-error -- the action needs a text
  <ui.StopTrack key="" label="Effort" options={stops} action={{ label: '', onClick: run }} />,
];

/** The text of a copy button, the place of the messages, and a note that a person can take away. */
export const details = [
  <ui.CopyButton key="" text={async () => 'abc'} />,
  // @ts-expect-error -- only a press can start the work for a text
  <ui.CopyButton key="" text={Promise.resolve('abc')} />,
  // @ts-expect-error -- it is no text
  <ui.CopyButton key="" text={() => 12} />,
  <ui.Toaster key="" place="top" className="distance" />,
  // @ts-expect-error -- there are two places
  <ui.Toaster key="" place="bottom" />,
  <ui.Note key="" title="New" defaultOpen />,
  <ui.Note key="" title="New" onOpenChange={run} />,
  <ui.Note key="" title="New" open={on} onOpenChange={run} />,
  // @ts-expect-error -- the button of the note would do nothing
  <ui.Note key="" title="New" open />,
  // @ts-expect-error -- the application or the note has the state, not both
  <ui.Note key="" title="New" open={on} defaultOpen onOpenChange={run} />,
  <ui.SkipLink key="" href="#content" />,
  <ui.SkipLink key="" onClick={run}>
    To the text
  </ui.SkipLink>,
  // @ts-expect-error -- it goes nowhere
  <ui.SkipLink key="" />,
  // @ts-expect-error -- the content is in this page
  <ui.SkipLink key="" href="/content" />,
];

const chart = { src: '/a.png', alt: 'A chart' };

/** The attributes of a picture go to the picture. */
export const pictures = [
  <ui.ProseImage
    key=""
    {...chart}
    size="small"
    referrerPolicy="no-referrer"
    crossOrigin="anonymous"
    loading="eager"
    decoding="sync"
    fetchPriority="high"
    srcSet="/a.png 1x, /b.png 2x"
    sizes="100vw"
  />,
  // @ts-expect-error -- this policy does not exist
  <ui.ProseImage key="" {...chart} referrerPolicy="none" />,
  // @ts-expect-error -- there are two sizes
  <ui.ProseImage key="" {...chart} size="large" />,
  <ui.ImageStrip key="" label="Pictures" images={[{ ...chart, referrerPolicy: 'no-referrer' }]} />,
  // @ts-expect-error -- a picture needs a text
  <ui.ImageStrip key="" label="Pictures" images={[{ src: '/a.png', alt: '' }]} />,
  // @ts-expect-error -- the list needs a name
  <ui.ImageStrip key="" images={[chart]} />,
  <ui.Lightbox key="" label="Pictures" images={[{ ...chart, referrerPolicy: 'no-referrer' }]} />,
];

/** A name of a file without a press, and the name of a block of code. */
export const quietNames = [
  <ui.FileLink key="" path="src/app.ts" lines="25" plain />,
  <ui.FileLink key="" path="src/app.ts" lines="25" waiting />,
  <ui.FileLink key="" path="src/app.ts" waiting href="/src/app.ts" />,
  // @ts-expect-error -- nobody knows yet if there is a file to open
  <ui.FileLink key="" path="src/app.ts" waiting onClick={run} />,
  // @ts-expect-error -- it is one of the two
  <ui.FileLink key="" path="src/app.ts" waiting plain />,
  // @ts-expect-error -- a link in a button does not work
  <ui.FileLink key="" path="src/app.ts" plain href="/src/app.ts" />,
  // @ts-expect-error -- there is nothing to press
  <ui.FileLink key="" path="src/app.ts" plain onClick={run} />,
  // @ts-expect-error -- it cannot open
  <ui.FileLink key="" path="src/app.ts" plain busy />,
  <ui.CodeBlock key="" code="ls" label="The command" />,
  <ui.CodeBlock key="" code="ls" title="Command" />,
  // @ts-expect-error -- the title is the name already
  <ui.CodeBlock key="" code="ls" title="Command" label="The command" />,
  <ui.ShellBlock
    key=""
    entries={[{ command: 'ls' }, { command: 'pwd', output: '/home' }]}
    height="small"
    follow
  />,
  // @ts-expect-error -- an output has a command
  <ui.ShellBlock key="" entries={[{ output: '/home' }]} />,
  // @ts-expect-error -- the look has the prompt
  <ui.ShellBlock key="" entries={[]} prompt=">" />,
];

/** A code for the camera of a phone. */
export const codes = [
  <ui.QrCode key="" value={text} label="Open this page" size="small" />,
  <ui.QrCode key="" value={text} label="Open this page" size="fill" />,
  // @ts-expect-error -- an empty code says nothing
  <ui.QrCode key="" value="" label="Open this page" />,
  // @ts-expect-error -- a screen reader needs a name
  <ui.QrCode key="" value={text} />,
  // @ts-expect-error -- there are three sizes
  <ui.QrCode key="" value={text} label="Open this page" size={200} />,
];

const hues = [
  { value: 'blue', label: 'Blue', series: 1 },
  { value: 'sand', label: 'Sand', color: '#e8dcc0' },
] as const;

/** One color from a few. */
export const hueChoices = [
  <ui.ColorChoice key="" label="Color" options={hues} defaultValue="sand" name="color" />,
  <ui.ColorChoice key="" options={hues} value="blue" onValueChange={(hue: 'blue' | 'sand') => hue} />,
  // @ts-expect-error -- no option has this value
  <ui.ColorChoice key="" options={hues} defaultValue="red" />,
  // @ts-expect-error -- nobody could change this value
  <ui.ColorChoice key="" options={hues} value="blue" />,
  // @ts-expect-error -- a color needs a name
  <ui.ColorChoice key="" options={[{ value: 'a', label: '', series: 1 }]} />,
  // @ts-expect-error -- the look has 8 colors of data
  <ui.ColorChoice key="" options={[{ value: 'a', label: 'A', series: 9 }]} />,
  // @ts-expect-error -- it is one color, not two
  <ui.ColorChoice key="" options={[{ value: 'a', label: 'A', series: 1, color: '#000000' }]} />,
  // @ts-expect-error -- a mark needs a color
  <ui.ColorChoice key="" options={[{ value: 'a', label: 'A' }]} />,
];

/** A result at a control. */
export function results(control: Element | null): (() => void)[] {
  return [
    ui.say(control, 'Nothing to do'),
    ui.say(control, text),
    // @ts-expect-error -- it says nothing
    ui.say(control, ''),
    // @ts-expect-error -- it is an element, and not its name
    ui.say('#save', 'Saved'),
  ];
}

/** Old content that loads again. */
export const veils = [
  <ui.Veil key="" loading={on} label="Loading the runs">
    {text}
  </ui.Veil>,
  // @ts-expect-error -- it must know if something loads
  <ui.Veil key="">{text}</ui.Veil>,
  // @ts-expect-error -- it lies over something
  <ui.Veil key="" loading />,
];

const free = [
  { label: 'Used', value: 40 },
  { label: 'Free', value: 60, free: true },
] as const;

/** The calm forms of controls and lists. */
export const calm = [
  <ui.Select key="" wide options={[{ value: 'a', label: 'One' }]} defaultValue="a" />,
  <ui.Link key="" quiet href="/a">
    {text}
  </ui.Link>,
  <ui.Button key="" variant="link" quiet tone="info" />,
  // @ts-expect-error -- only a button that looks as a link has a line
  <ui.Button key="" variant="primary" quiet />,
  // @ts-expect-error -- the words of a link start at the edge already
  <ui.Button key="" variant="link" quiet flush />,
  <ui.ButtonLink key="" variant="link" quiet tone="info" href="/a" />,
  // @ts-expect-error -- a button with a ground has no line
  <ui.ButtonLink key="" quiet href="/a" />,
  <ui.List key="" dense />,
  // @ts-expect-error -- a list is dense or compact
  <ui.List key="" dense compact />,
  <ui.TimelineItem key="" title="Deployed" time="12:04" state={<ui.Tag>Done</ui.Tag>} />,
  <ui.Meter key="" label="Space" value={40} mark={80} markText="Limit" />,
  <ui.ShareMeter key="" label="Space" parts={free} limit={80} limitText="Limit" />,
  <ui.QrCode key="" size="fill" value={[text, text]} columns={2} label="Two parts" />,
  // @ts-expect-error -- some codes need the place, and not a size for one
  <ui.QrCode key="" size="small" value={[text, text]} label="Two parts" />,
  // @ts-expect-error -- one code has no columns
  <ui.QrCode key="" size="fill" value={text} columns={2} label="One" />,
];

/** The ground of a row with columns of the application. */
export const grounds = [
  <ui.RowGround key="" as="li" chosen off className="columns">
    <ui.RowPress onClick={run}>{text}</ui.RowPress>
  </ui.RowGround>,
  <ui.RowPress key="" href="/a" target="_blank">
    {text}
  </ui.RowPress>,
  // @ts-expect-error -- a row is a part of a list or of the page
  <ui.RowGround key="" as="tr" />,
  // @ts-expect-error -- a link cannot be off
  <ui.RowPress key="" href="/a" disabled>
    {text}
  </ui.RowPress>,
  // @ts-expect-error -- the button needs a name
  <ui.RowPress key="" onClick={run} />,
  <ui.ProgressCircle key="" label="Copy" size="xs" value={40} />,
];

const marks = [
  { value: '', label: 'No icon' },
  { value: 'file', label: 'File', icon: <ui.FileIcon /> },
  { value: 'ab', label: 'The letters AB', text: 'AB' },
] as const;

/** One icon from a few. */
export const iconChoices = [
  <ui.IconChoice key="" label="Icon" options={marks} defaultValue="" name="icon" required />,
  <ui.IconChoice key="" options={marks} value="ab" onValueChange={(icon: '' | 'file' | 'ab') => icon} />,
  // @ts-expect-error -- no option has this value
  <ui.IconChoice key="" options={marks} defaultValue="folder" />,
  // @ts-expect-error -- nobody could change this value
  <ui.IconChoice key="" options={marks} value="ab" />,
  // @ts-expect-error -- an icon needs a name
  <ui.IconChoice key="" options={[{ value: 'a', label: '', text: 'A' }]} />,
  // @ts-expect-error -- it is an icon or a text, not both
  <ui.IconChoice key="" options={[{ value: 'a', label: 'A', text: 'A', icon: <ui.FileIcon /> }]} />,
  // A list that is made while the program runs
  <ui.IconChoice
    key=""
    options={[
      { value: '', label: 'No icon' },
      ...marks.slice(1).map(({ label }) => ({ value: label.toLowerCase(), label, text: 'A' })),
    ]}
  />,
  // @ts-expect-error -- only the empty value has a mark of its own
  <ui.IconChoice key="" options={[{ value: 'a', label: 'A' }]} />,
];

/** A menu that is a sheet on a phone. */
export const sheets = [
  <ui.Menu key="" phone="sheet" title="Model" trigger={<ui.Button />}>
    {text}
  </ui.Menu>,
  // @ts-expect-error -- a sheet has a title
  <ui.Menu key="" phone="sheet" trigger={<ui.Button />}>
    {text}
  </ui.Menu>,
  // @ts-expect-error -- the title is not empty
  <ui.Menu key="" phone="sheet" title="" trigger={<ui.Button />}>
    {text}
  </ui.Menu>,
  // @ts-expect-error -- only the sheet shows a title
  <ui.Menu key="" title="Model" trigger={<ui.Button />}>
    {text}
  </ui.Menu>,
  <ui.ContextMenu key="" phone="sheet" title="Area" trigger={<p />}>
    {text}
  </ui.ContextMenu>,
];

/** The button that finds a name can be off, and only then it says why. */
const name = { label: 'Name', value: 'a', open: true, onOpen: run, onDone: run };
const find = { label: 'Find a name', icon: <ui.CloseIcon />, run: () => Promise.resolve(null) };
export const suggestions = [
  <ui.Row key="" rename={{ ...name, suggest: { ...find, disabled: true, reason: 'It is on its way' } }}>
    {text}
  </ui.Row>,
  <ui.Row key="" rename={{ ...name, suggest: { ...find, disabled: on } }}>
    {text}
  </ui.Row>,
  // @ts-expect-error -- a reason is for a button that is off
  <ui.Row key="" rename={{ ...name, suggest: { ...find, reason: 'It is on its way' } }}>
    {text}
  </ui.Row>,
];

/** An icon button that is off can say why. */
export const reasons = [
  <ui.IconButton key="" label="Edit" disabled reason="The answer still grows">
    <ui.CloseIcon />
  </ui.IconButton>,
  <ui.IconButton key="" label="Edit" disabled={on} reason={on ? 'The answer still grows' : undefined}>
    <ui.CloseIcon />
  </ui.IconButton>,
  <ui.IconButton key="" label="Edit" variant={on ? 'danger' : 'quiet'} disabled={on}>
    <ui.CloseIcon />
  </ui.IconButton>,
  // @ts-expect-error -- a reason is for a button that is off
  <ui.IconButton key="" label="Edit" reason="The answer still grows">
    <ui.CloseIcon />
  </ui.IconButton>,
  // @ts-expect-error -- a reason is a text
  <ui.IconButton key="" label="Edit" disabled reason={3}>
    <ui.CloseIcon />
  </ui.IconButton>,
];

export const itemActions: ui.ItemAction[] = [
  { value: 'pin', label: 'Pin', icon: <ui.PinIcon />, inRow: true },
  { value: 'page', label: 'Page', href: '/page', hint: 'P', detail: 'In a new tab', group: true },
  { value: 'name', label: 'New name', movesFocus: true },
  { value: 'move', label: 'Move', items: [{ value: 'move-a', label: 'Project A' }] },
  // @ts-expect-error A button in the row has only an icon.
  { value: 'pin', label: 'Pin', inRow: true },
  // @ts-expect-error An action that opens a list goes to no page.
  { value: 'move', label: 'Move', href: '/page', items: [] },
];

/** A row opens in its place, or it opens something else. */
const card = (id: string): string => id;
const both = { label: 'List', rows: [] };
export const inPlace = [
  <ui.Rows key="" {...both} contentOf={card} />,
  <ui.Rows key="" {...both} contentOf={card} defaultOpened="a" onOpenedChange={(id: string | null) => id} />,
  <ui.Rows key="" {...both} contentOf={card} multiple opened={['a']} onOpenedChange={run} />,
  <ui.TaskList key="" label="Tasks" tasks={[]} contentOf={card} opened={null} onOpenedChange={run} />,
  <ui.Row key="" expanded={on} onExpandedChange={run} contentOf={() => text}>
    {text}
  </ui.Row>,
  <ui.Rows key="" {...both} onOpen={run} contentOf={card} opened={null} onOpenedChange={run} />,
  // @ts-expect-error -- a press on the row goes to `onOpen`, so only the application can open the content
  <ui.Rows key="" {...both} contentOf={card} onOpen={run} />,
  // @ts-expect-error -- with `multiple`, it is a list
  <ui.Rows key="" {...both} contentOf={card} multiple defaultOpened="a" />,
  // @ts-expect-error -- it could never change
  <ui.Rows key="" {...both} contentOf={card} opened="a" />,
  // @ts-expect-error -- nothing says what is in the open row
  <ui.TaskList key="" label="Tasks" tasks={[]} defaultOpened="a" />,
  <ui.TaskList key="" label="Tasks" tasks={[]} order="given" contentOf={card} />,
  // @ts-expect-error -- with the order that it gets, no line opens the tasks that are done
  <ui.TaskList key="" label="Tasks" tasks={[]} order="given" defaultOpen />,
  // @ts-expect-error -- only a row that opens has something in it
  <ui.Row key="" onClick={run} contentOf={() => text}>
    {text}
  </ui.Row>,
];

export const wideRows = [
  <ui.Rows
    key=""
    label="Threads"
    wide={320}
    marks={['queue']}
    rows={[{ id: 'a', title: 'A', wide: { lines: ['One', [{ text: 'two', tone: 'danger' }]] } }]}
    buttonsOf={() => [{ value: 'a', label: 'Answer', off: 'Not now' }]}
    onAction={run}
  />,
  <ui.Rows key="" label="Threads" rows={[]} wide={320} buttonsOf={() => 'Allowed once'} />,
  // @ts-expect-error -- a row has two lines
  <ui.Rows key="" label="Threads" rows={[{ id: 'a', title: 'A', wide: { lines: ['1', '2', '3'] } }]} />,
  // @ts-expect-error -- a button needs a name
  <ui.Rows key="" label="Threads" rows={[]} wide={320} buttonsOf={() => [{ value: 'a' }]} />,
  // @ts-expect-error -- the buttons stand beside the rows only with `wide`
  <ui.Rows key="" label="Threads" rows={[]} buttonsOf={() => 'Allowed once'} />,
];

export const cardSections: readonly ui.RowSection[] = [
  {
    id: 'a',
    title: 'A',
    look: 'card',
    count: '1 works',
    countTone: 'work',
    action: <ui.Button>Edit</ui.Button>,
    rows: [{ id: 'b', title: 'B', point: { tone: 'neutral', label: 'Done' } }],
  },
  // @ts-expect-error -- the count says only that something waits or works
  { id: 'c', title: 'C', rows: [], count: '1', countTone: 'danger' },
  // @ts-expect-error -- a color alone says nothing
  { id: 'd', title: 'D', rows: [{ id: 'e', title: 'E', point: { tone: 'work' } }] },
  // @ts-expect-error -- it is not one of the looks
  { id: 'f', title: 'F', rows: [], look: 'group' },
];

const counts = [{ value: 'a', label: 'running', count: 1 }] as const;
export const inColumn = [
  <ui.PanePage key="" title="Agents" onBack={run} />,
  <ui.PanePage key="" title="Agents" above="Write the notes" onBack={run} />,
  // @ts-expect-error -- a page needs a way back
  <ui.PanePage key="" title="Agents" />,
  <ui.CountFilter key="" label="Show" options={counts} value={null} onValueChange={run} />,
  // @ts-expect-error -- it is not one of the values
  <ui.CountFilter key="" label="Show" options={counts} defaultValue="b" />,
  // @ts-expect-error -- a number needs its word
  <ui.CountFilter key="" label="Show" options={[{ value: 'a', label: '', count: 1 }]} />,
  <ui.ChangedFiles key="" label="Files" groups={[]} currentGroup="a" />,
  // @ts-expect-error -- files are in groups, or not
  <ui.ChangedFiles key="" label="Files" files={[]} groups={[]} />,
  <ui.PaneFoot key="" start={text} note={text} />,
  <ui.PaneQuestion key="" trigger={<b />} title="Publish?" confirmLabel="Publish" onConfirm={run} />,
  // @ts-expect-error -- nothing opens it
  <ui.PaneQuestion key="" title="Publish?" confirmLabel="Publish" onConfirm={run} />,
  // @ts-expect-error -- the question needs its words
  <ui.PaneQuestion key="" trigger={<b />} title="" confirmLabel="Publish" onConfirm={run} />,
  // @ts-expect-error -- it could not close
  <ui.PaneQuestion key="" open trigger={<b />} title="Publish?" confirmLabel="Publish" onConfirm={run} />,
];

/** Rows of settings and forms. */
export const settings = [
  <ui.Setting key="" title="Backups" defaultChecked help="Each night" answer={null} />,
  <ui.Setting
    key=""
    title="Backups"
    checked
    onCheckedChange={(next: boolean) => next}
    answer={{ kind: 'saved' }}
  />,
  <ui.Setting key="" title="Prefix" answer={{ kind: 'refused', text: 'Not saved.' }}>
    <ui.TextInput />
  </ui.Setting>,
  // @ts-expect-error -- nobody could change this value
  <ui.Setting key="" title="Backups" checked />,
  // @ts-expect-error -- it has one control
  <ui.Setting key="" title="Backups" defaultChecked>
    <ui.TextInput />
  </ui.Setting>,
  // @ts-expect-error -- a refusal needs its reason
  <ui.Setting key="" title="Backups" answer={{ kind: 'refused' }} />,
  // @ts-expect-error -- a setting needs a name
  <ui.Setting key="" title="" />,
  <ui.Field key="" row label="Name" action={<ui.Button size="tiny">Find it</ui.Button>} answer={null} />,
  // @ts-expect-error -- a compact list has no columns
  <ui.List key="" compact columns />,
  <ui.ShareMeter key="" decorative whole={9} parts={[{ label: 'Input', value: 1 }]} />,
  // @ts-expect-error -- one part needs something that it is a part of
  <ui.ShareMeter key="" decorative parts={[{ label: 'Input', value: 1 }]} />,
  // @ts-expect-error -- a path has a name
  <ui.PathField key="" label="" value="/" onValueChange={(path: string) => path} />,
];

/** An application can have its own row around the one of the list. */
function OwnItem({ title, mark }: { title: ReactNode; mark?: ReactNode }): ReactNode {
  return <ui.ListItem title={title} mark={mark} actions={button} answer={null} />;
}

export const listItems = [
  <OwnItem key="" title="Build" />,
  <ui.ListItem key="" title="Build" mark={button} actions={button} answer={{ kind: 'saving' }} />,
  <ui.ListItem key="" title={text ? <b>Build</b> : null} mark={button} />,
  <ui.ListItem key="" title={null} mark={undefined}>
    {button}
  </ui.ListItem>,
  // @ts-expect-error -- without a title, the children have the complete row
  <ui.ListItem key="" title={null} mark={button} />,
  // @ts-expect-error -- without a title, the children have the complete row
  <ui.ListItem key="" title={null} actions={button} />,
  // @ts-expect-error -- without a title, the children have the complete row
  <ui.ListItem key="" title={null} answer={null} />,
];

export const facts = [
  <ui.DescriptionList key="" items={[]} orientation="vertical" compact />,
  <ui.DescriptionList
    key=""
    items={[{ key: 'a', label: 'Tools', value: 3, detail: '2 runs' }]}
    orientation="between"
  />,
  // @ts-expect-error -- its rows are low without it
  <ui.DescriptionList key="" items={[]} orientation="between" compact />,
];

export const separators = [
  <ui.Separator key="" />,
  <ui.Separator key="" orientation="vertical" />,
  <ui.Separator key="" orientation={text ? 'vertical' : 'horizontal'} align="center" />,
  <ui.Separator key="" align={text ? 'start' : 'center'}>
    Today
  </ui.Separator>,
  // @ts-expect-error -- only a text has a place on the line
  <ui.Separator key="" align="start" />,
  // @ts-expect-error -- a vertical line has no text
  <ui.Separator key="" orientation="vertical" align="start">
    Today
  </ui.Separator>,
];

export const commands = [
  <ui.CommandLog
    key=""
    label="Terminal"
    entries={[
      { id: 'a', command: 'ls', output: text, state: 'running' },
      { id: 'b', command: 'ls', output: [text], result: text },
    ]}
    control={{ current: null }}
  />,
  // @ts-expect-error -- it needs a name
  <ui.CommandLog key="" entries={[]} />,
  // @ts-expect-error -- a command has one of four states
  <ui.CommandLog key="" label="Terminal" entries={[{ id: 'a', command: 'ls', state: 'ok' }]} />,
  // @ts-expect-error -- a command keeps its id while it runs
  <ui.CommandLog key="" label="Terminal" entries={[{ command: 'ls' }]} />,
  <ui.CommandPrompt key="" label="Command" value={text} onValueChange={run} onRun={run} />,
  // @ts-expect-error -- the application keeps the text
  <ui.CommandPrompt key="" label="Command" onRun={run} />,
];
