import './rooms.css';
import { useState, type ReactElement, type ReactNode } from 'react';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Combobox,
  ConfirmDialog,
  ContextMenu,
  CopyButton,
  Dialog,
  DialogClose,
  Disclosure,
  Drawer,
  Field,
  IconButton,
  CloseIcon,
  Menu,
  MenuCheckboxItem,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuSeparator,
  MenuSubmenu,
  Popover,
  RailButton,
  Shell,
  Tabs,
  TextInput,
  Theme,
  toast,
  Toaster,
  Tooltip,
  TooltipProvider,
  Translation,
  type ComboboxOption,
} from '../src/index.ts';
import { onPageAll, stopForAll } from '../src/components/page-events.ts';
import { because, expectNoFaults, setLook } from './setup.ts';

const branches: readonly ComboboxOption[] = [
  { value: 'main', label: 'main', detail: 'Updated today' },
  { value: 'next', label: 'next', detail: 'Release candidate' },
  { value: 'old', label: 'legacy', disabled: true },
];

const sorts = [
  { value: 'name', label: 'Name' },
  { value: 'date', label: 'Date' },
] as const;

/** One of each popup, with the props that show it open. */
const popups: Record<string, ReactNode> = {
  Menu: (
    <Menu defaultOpen trigger={<Button>Actions</Button>}>
      <MenuItem hint="Ctrl D">Duplicate</MenuItem>
      <MenuItem disabled>Move</MenuItem>
      <MenuSeparator />
      <MenuGroup label="View">
        <MenuCheckboxItem defaultChecked>Grid</MenuCheckboxItem>
      </MenuGroup>
      <MenuRadioGroup label="Sort" defaultValue="name" options={sorts} />
      <MenuSubmenu label="Share">
        <MenuItem>Copy link</MenuItem>
      </MenuSubmenu>
      <MenuItem tone="danger">Delete</MenuItem>
    </Menu>
  ),
  Dialog: (
    <Dialog
      defaultOpen
      title="Rename the pipeline"
      description="Other people see this name."
      actions={<DialogClose>Cancel</DialogClose>}
    >
      <p>Text</p>
    </Dialog>
  ),
  Drawer: (
    <Drawer defaultOpen title="Details">
      <p>Text</p>
    </Drawer>
  ),
  ConfirmDialog: (
    <ConfirmDialog
      defaultOpen
      variant="danger"
      title="Delete the file?"
      description="You cannot get it back."
      confirmLabel="Delete"
      onConfirm={() => {}}
    />
  ),
  Popover: (
    <Popover defaultOpen trigger={<Button>Filter</Button>} title="Filter">
      <p>Show only failed runs.</p>
    </Popover>
  ),
};

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('%s %s, open', (look, scheme) => {
  test.each(Object.entries(popups))('%s has no accessibility fault', async (name, part) => {
    setLook(look, scheme);
    await render(part);
    const role = name === 'Menu' ? 'menu' : name === 'ConfirmDialog' ? 'alertdialog' : 'dialog';
    await expect.element(page.getByRole(role)).toBeVisible();
    await settle();
    await expectNoFaults();
  });

  test('a combobox and a tooltip have no accessibility fault', async () => {
    setLook(look, scheme);
    await render(
      <>
        <Combobox aria-label="Branch" options={branches} defaultValue="main" />
        <Tooltip text="Run it again">
          <Button>Run</Button>
        </Tooltip>
      </>,
    );
    await page.getByRole('combobox').click();
    await expect.element(page.getByRole('option', { name: /next/ })).toBeVisible();
    await settle();
    // Base UI hides the page behind an open list, and axe reports the controls in it. Tab closes the
    // list before the focus can go there, which the next steps show.
    await expectNoFaults(document.body, { 'aria-hidden-focus': { enabled: false } });
    await userEvent.tab();
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
    await expect.element(page.getByRole('tooltip')).toBeVisible();
    await settle();
    await expectNoFaults();
  });

  test('a context menu has no accessibility fault', async () => {
    setLook(look, scheme);
    await render(
      <ContextMenu trigger={<Button>Area</Button>}>
        <MenuItem>Copy</MenuItem>
      </ContextMenu>,
    );
    await page.getByRole('button', { name: 'Area' }).click({ button: 'right' });
    await expect.element(page.getByRole('menu')).toBeVisible();
    await settle();
    await expectNoFaults();
  });

  test('a toast has no accessibility fault', async () => {
    setLook(look, scheme);
    await render(<Toaster />);
    const close = toast({ title: 'Saved', description: 'All changes are safe.', tone: 'success' });
    await expect.element(page.getByText('Saved')).toBeVisible();
    await settle();
    await expectNoFaults();
    close();
    await expect.element(page.getByText('Saved')).not.toBeInTheDocument();
  });
});

async function settle(): Promise<void> {
  await Promise.allSettled(
    document.getAnimations().flatMap((animation) => {
      const { iterations } = animation.effect?.getTiming() ?? {};
      return iterations === Infinity ? [] : [animation.finished];
    }),
  );
}

function Actions(props: {
  onCopy?: () => void;
  onGrid?: (on: boolean) => void;
  onSort?: (by: string) => void;
  onOpenChange?: (open: boolean) => void;
}): ReactElement {
  return (
    <Menu trigger={<Button>Actions</Button>} onOpenChange={props.onOpenChange}>
      <MenuItem onClick={props.onCopy}>Copy</MenuItem>
      <MenuItem>Rename</MenuItem>
      <MenuCheckboxItem onCheckedChange={props.onGrid}>Grid</MenuCheckboxItem>
      <MenuRadioGroup label="Sort" defaultValue="name" options={sorts} onValueChange={props.onSort} />
      <MenuSubmenu label="Share">
        <MenuItem>Copy link</MenuItem>
      </MenuSubmenu>
    </Menu>
  );
}

describe('Menu', () => {
  test('works with the arrow keys and typing, and gives the focus back', async () => {
    const copy = vi.fn<() => void>();
    const change = vi.fn<(open: boolean) => void>();
    const screen = await render(<Actions onCopy={copy} onOpenChange={change} />);
    const button = screen.getByRole('button', { name: 'Actions' });
    button.element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(page.getByRole('menuitem', { name: 'Rename' })).toHaveFocus();
    await userEvent.keyboard('s');
    await expect.element(page.getByRole('menuitem', { name: 'Share' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(page.getByRole('menuitem', { name: 'Copy link' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    // Escape closes only the list on top.
    await expect.element(page.getByRole('menuitem', { name: 'Copy link' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('menuitem', { name: 'Share' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
    expect(change.mock.calls).toEqual([
      [true, because('press')],
      [false, because('escape')],
    ]);
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(copy).toHaveBeenCalledOnce();
  });

  test('gives the state of checkbox and radio items', async () => {
    const grid = vi.fn<(on: boolean) => void>();
    const sort = vi.fn<(by: string) => void>();
    const screen = await render(<Actions onGrid={grid} onSort={sort} />);
    await screen.getByRole('button', { name: 'Actions' }).click();
    await page.getByRole('menuitemcheckbox', { name: 'Grid' }).click();
    await page.getByRole('menuitemradio', { name: 'Date' }).click();
    expect(grid).toHaveBeenCalledExactlyOnceWith(true);
    expect(sort).toHaveBeenCalledExactlyOnceWith('date');
    // These items keep the menu open.
    await expect.element(page.getByRole('menuitemcheckbox', { name: 'Grid' })).toBeChecked();
  });

  test('a submenu goes the other way in a right-to-left page', async () => {
    const screen = await render(
      <div dir="rtl">
        <Actions />
      </div>,
    );
    screen.getByRole('button', { name: 'Actions' }).element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toHaveFocus();
    await userEvent.keyboard('s');
    await expect.element(page.getByRole('menuitem', { name: 'Share' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(page.getByRole('menuitem', { name: 'Copy link' })).toHaveFocus();
  });

  test('is controlled by the application', async () => {
    const change = vi.fn<(open: boolean) => void>();
    await render(
      <Menu open trigger={<Button>Actions</Button>} onOpenChange={change}>
        <MenuItem>Copy</MenuItem>
      </Menu>,
    );
    await expect.element(page.getByRole('menu')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenLastCalledWith(false, because('escape'));
    await expect.element(page.getByRole('menu')).toBeVisible();
  });

  test('keeps the look of the theme around it', async () => {
    setLook('paper', 'light');
    await render(
      <Theme look="transit" scheme="dark">
        <Menu defaultOpen trigger={<Button>Actions</Button>}>
          <MenuItem>Copy</MenuItem>
        </Menu>
      </Theme>,
    );
    const menu = page.getByRole('menu');
    await expect.element(menu).toBeVisible();
    await expect.poll(() => menu.element().closest('.nd-theme-popups')).not.toBeNull();
    await expect.element(menu).toHaveStyle({ backgroundColor: 'rgb(38, 43, 47)' });
  });
});

describe('ContextMenu', () => {
  test('opens with a right click and closes with Escape', async () => {
    const copy = vi.fn<() => void>();
    const screen = await render(
      <ContextMenu trigger={<button type="button">Area</button>}>
        <MenuItem onClick={copy}>Copy</MenuItem>
      </ContextMenu>,
    );
    const area = screen.getByRole('button', { name: 'Area' });
    await area.click({ button: 'right' });
    await expect.element(page.getByRole('menu')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
    await area.click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Copy' }).click();
    expect(copy).toHaveBeenCalledOnce();
  });
});

describe('Dialog', () => {
  test('takes the focus and gives it back', async () => {
    const change = vi.fn<(open: boolean) => void>();
    const screen = await render(
      <Dialog
        trigger={<Button>Rename</Button>}
        title="Rename"
        onOpenChange={change}
        actions={<DialogClose>Cancel</DialogClose>}
      >
        <Field label="Name">
          <TextInput />
        </Field>
      </Dialog>,
    );
    const button = screen.getByRole('button', { name: 'Rename' });
    await button.click();
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
    await button.click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    await button.click();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(change.mock.calls).toEqual([
      [true, because('press')],
      [false, because('escape')],
      [true, because('press')],
      [false, because('close-button')],
      [true, because('press')],
      [false, because('close-button')],
    ]);
  });

  test('Escape closes only the layer on top', async () => {
    await render(
      <Dialog defaultOpen title="Settings">
        <Menu trigger={<Button>More</Button>}>
          <MenuItem>Copy</MenuItem>
        </Menu>
        <Combobox aria-label="Branch" options={branches} />
      </Dialog>,
    );
    await page.getByRole('button', { name: 'More' }).click();
    await expect.element(page.getByRole('menu')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('combobox').click();
    await page.getByRole('option', { name: /next/ }).click();
    await expect.element(page.getByRole('combobox')).toHaveValue('next');
    await page.getByRole('combobox').click();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  });

  test('Escape on a closed combobox keeps its choice', async () => {
    const change = vi.fn<(value: string | null) => void>();
    await render(
      <Combobox aria-label="Branch" options={branches} defaultValue="main" onValueChange={change} />,
    );
    page.getByRole('combobox').element().focus();
    await userEvent.keyboard('{Escape}{Escape}');
    await expect.element(page.getByRole('combobox')).toHaveValue('main');
    expect(change).not.toHaveBeenCalled();
  });

  test('a long body scrolls and the keyboard can reach it', async () => {
    await page.viewport(320, 480);
    await render(
      <Dialog defaultOpen title="Terms">
        {Array.from({ length: 30 }, (_, line) => (
          <p key={line}>Line {line}</p>
        ))}
      </Dialog>,
    );
    await expect.poll(() => document.querySelector<HTMLElement>('.nd-modal-body .nd-body')?.tabIndex).toBe(0);
    const box = page.getByRole('dialog').element().getBoundingClientRect();
    expect(box.height).toBeLessThanOrEqual(480 - 32);
    expect([box.left, box.width, box.bottom].map(Math.round)).toEqual([0, 320, 480]);
    await page.viewport(1024, 768);
  });

  test('a drawer is at the end, and at the bottom on a narrow screen', async () => {
    await page.viewport(1024, 700);
    await render(
      <Drawer defaultOpen title="Details">
        Text
      </Drawer>,
    );
    const drawer = page.getByRole('dialog').element();
    await settle();
    expect(Math.round(drawer.getBoundingClientRect().right)).toBe(document.documentElement.clientWidth);
    await page.viewport(320, 700);
    await settle();
    const box = drawer.getBoundingClientRect();
    expect([box.left, box.width, box.bottom].map(Math.round)).toEqual([0, 320, 700]);
    await page.viewport(1024, 768);
  });
});

describe('ConfirmDialog', () => {
  test('waits for the promise, stays open if it fails and closes if it works', async () => {
    let settlePromise: { resolve: () => void; reject: (reason: Error) => void } | undefined;
    const confirm = vi.fn<() => Promise<void>>(
      () =>
        new Promise((resolve, reject) => {
          settlePromise = { resolve, reject };
        }),
    );
    const screen = await render(
      <ConfirmDialog
        trigger={<Button>Delete file</Button>}
        title="Delete the file?"
        confirmLabel="Delete"
        variant="danger"
        errorText="The file is still there."
        onConfirm={confirm}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Delete file' });
    await trigger.click();
    // The safe answer has the focus.
    await expect.element(page.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    const action = page.getByRole('button', { name: 'Delete', exact: true });
    await action.click();
    await expect.element(action).toHaveAttribute('aria-busy', 'true');
    await expect.element(page.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await userEvent.keyboard('{Escape}{Enter}');
    await expect.element(page.getByRole('alertdialog')).toBeVisible();
    expect(confirm).toHaveBeenCalledOnce();
    settlePromise?.reject(new Error('no'));
    await expect.element(page.getByRole('alert')).toHaveTextContent('The file is still there.');
    await expect.element(action).not.toHaveAttribute('aria-busy');
    await action.click();
    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
    settlePromise?.resolve();
    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
    // The next time starts clean.
    await trigger.click();
    await expect.element(action).not.toHaveAttribute('aria-busy');
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('is controlled by the application', async () => {
    const change = vi.fn<(open: boolean) => void>();
    await render(
      <ConfirmDialog open title="Stop?" confirmLabel="Stop" onConfirm={() => {}} onOpenChange={change} />,
    );
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect.poll(() => change.mock.calls).toEqual([[false, because('done')]]);
    await expect.element(page.getByRole('alertdialog')).toBeVisible();
  });
});

describe('ConfirmDialog, a second opening', () => {
  test('the end of an old action does not remove the protection of a new one', async () => {
    const ends: (() => void)[] = [];
    const change = vi.fn<(open: boolean) => void>();
    const dialog = (open: boolean): ReactElement => (
      <ConfirmDialog
        open={open}
        title="Stop?"
        confirmLabel="Stop"
        onOpenChange={change}
        onConfirm={() => new Promise<void>((resolve) => ends.push(resolve))}
      />
    );
    const screen = await render(dialog(true));
    const action = page.getByRole('button', { name: 'Stop' });
    await action.click();
    await expect.element(action).toHaveAttribute('aria-busy', 'true');
    // The old window is still in view when the new one opens.
    await screen.rerender(dialog(false));
    await screen.rerender(dialog(true));
    await expect.element(action).not.toHaveAttribute('aria-busy');
    await action.click();
    await expect.poll(() => ends.length).toBe(2);
    ends[0]?.();
    await settle();
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    await expect.element(action).toHaveAttribute('aria-busy', 'true');
    ends[1]?.();
    await expect.poll(() => change.mock.calls).toEqual([[false, because('done')]]);
  });

  test('the same is true after the old window is gone', async () => {
    const ends: (() => void)[] = [];
    const change = vi.fn<(open: boolean) => void>();
    const dialog = (open: boolean): ReactElement => (
      <ConfirmDialog
        open={open}
        title="Stop?"
        confirmLabel="Stop"
        onOpenChange={change}
        onConfirm={() => new Promise<void>((resolve) => ends.push(resolve))}
      />
    );
    const screen = await render(dialog(true));
    const action = page.getByRole('button', { name: 'Stop' });
    await action.click();
    await screen.rerender(dialog(false));
    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
    await screen.rerender(dialog(true));
    await action.click();
    await expect.poll(() => ends.length).toBe(2);
    ends[0]?.();
    await settle();
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
  });

  test('the buttons work again if the application keeps it open after a success', async () => {
    const confirm = vi.fn<() => Promise<void>>(() => Promise.resolve());
    await render(
      <ConfirmDialog open onOpenChange={() => {}} title="Stop?" confirmLabel="Stop" onConfirm={confirm} />,
    );
    const action = page.getByRole('button', { name: 'Stop' });
    await action.click();
    await expect.element(action).not.toHaveAttribute('aria-busy');
    await expect.element(page.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    await action.click();
    await expect.poll(() => confirm.mock.calls.length).toBe(2);
  });
});

describe('Popover', () => {
  test('takes the focus, closes with Escape and gives the focus back', async () => {
    const screen = await render(
      <Popover trigger={<Button>Filter</Button>} title="Filter" hideTitle>
        <Button>Apply</Button>
      </Popover>,
    );
    const button = screen.getByRole('button', { name: 'Filter' });
    await button.click();
    await expect.element(page.getByRole('dialog', { name: 'Filter' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Apply' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
  });
});

const far = { x: 5, y: 5 };
const tip = page.getByRole('tooltip');
const two = (props: { openOnPress?: boolean } = {}): ReactElement => (
  <TooltipProvider delay={0}>
    <div className="test-tips">
      <Tooltip text="First tip" {...props}>
        <Button>One</Button>
      </Tooltip>
      <Tooltip text="Second tip" side="right">
        <Button>Two</Button>
      </Tooltip>
    </div>
  </TooltipProvider>
);
function block(event: Event): void {
  if (event.isTrusted) stopForAll(event);
}

/** Keeps the real pointer away. It lies where a different test left it, and the page moves below it. */
function onlyOwnPointer(): void {
  // The page has one listener for all parts, and it is there already. So this must be a part of it.
  onTestFinished(onPageAll(['pointerover', 'pointermove', 'pointerout'], block, 'first'));
}

/** A move as the pointer of a mouse makes it. */
const point = (target: Element, type: string, x: number, y: number): boolean =>
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerType: 'mouse' }),
  );

const moreButton = (props: { text?: string | null; disabled?: boolean }): ReactElement => (
  <TooltipProvider delay={0}>
    <Tooltip text={props.text === undefined ? 'More actions' : props.text} disabled={props.disabled ?? false}>
      <Button>More</Button>
    </Tooltip>
  </TooltipProvider>
);

describe('Tooltip', () => {
  test('shows for the keyboard and describes the control', async () => {
    // The pointer of an earlier test can lie on the button, and then it opens the tooltip again.
    await userEvent.hover(document.documentElement, { position: { x: innerWidth - 2, y: innerHeight - 2 } });
    await render(
      <TooltipProvider delay={0}>
        <Tooltip text="Run it again">
          <Button>Run</Button>
        </Tooltip>
      </TooltipProvider>,
    );
    await userEvent.tab();
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Run it again');
    await expect
      .element(page.getByRole('button', { name: 'Run' }))
      .toHaveAccessibleDescription('Run it again');
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  });

  test('a button that is off can say why, and does nothing', async () => {
    const press = vi.fn<() => void>();
    await render(
      <Tooltip text="You have no right to publish">
        <Button disabled onClick={press}>
          Publish
        </Button>
      </Tooltip>,
    );
    const button = page.getByRole('button', { name: 'Publish' });
    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await expect.element(button).toHaveAttribute('aria-disabled', 'true');
    await expect.element(page.getByRole('tooltip')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await button.click({ force: true });
    expect(press).not.toHaveBeenCalled();
  });

  test('only one is open, beside its control, and the pointer can go to it', async () => {
    onlyOwnPointer();
    await render(two());
    const [one, second] = [
      page.getByRole('button', { name: 'One' }),
      page.getByRole('button', { name: 'Two' }),
    ];
    point(one.element(), 'pointerover', 130, 130);
    await expect.element(tip).toHaveTextContent('First tip');
    const [box, control] = [tip.element().getBoundingClientRect(), one.element().getBoundingClientRect()];
    // The place of the box is a whole pixel.
    expect(Math.abs(control.top - box.bottom - 6)).toBeLessThanOrEqual(1);
    const middle = box.left + box.width / 2;
    expect(Math.abs(middle - control.left - control.width / 2)).toBeLessThanOrEqual(1);
    point(document.body, 'pointerover', 140, 100);
    point(tip.element(), 'pointerover', 140, 90);
    await new Promise((done) => setTimeout(done, 200));
    await expect.element(tip).toHaveTextContent('First tip');
    point(second.element(), 'pointerover', 260, 130);
    await expect.element(tip).toHaveTextContent('Second tip');
    expect(tip.element().getBoundingClientRect().left).toBeGreaterThan(
      second.element().getBoundingClientRect().right,
    );
    point(document.body, 'pointerover', far.x, far.y);
    await expect.element(tip).not.toBeInTheDocument();
  });

  test('closes with the wheel, and does not open below a pointer that did not move', async () => {
    onlyOwnPointer();
    await render(two());
    const one = page.getByRole('button', { name: 'One' }).element();
    point(one, 'pointerover', 130, 130);
    await expect.element(tip).toBeVisible();
    one.dispatchEvent(new WheelEvent('wheel', { bubbles: true, clientX: 130, clientY: 130 }));
    await expect.element(tip).not.toBeInTheDocument();
    point(document.body, 'pointerover', 130, 130);
    point(one, 'pointerover', 130, 130);
    await new Promise((done) => setTimeout(done, 100));
    await expect.element(tip).not.toBeInTheDocument();
    point(one, 'pointermove', 131, 130);
    await expect.element(tip).toBeVisible();
    point(document.body, 'pointerover', far.x, far.y);
  });

  test('does not open when code gives the focus back', async () => {
    await render(two());
    const one = page.getByRole('button', { name: 'One' }).element();
    await userEvent.keyboard('{Escape}');
    if (one instanceof HTMLElement) one.focus();
    await new Promise((done) => setTimeout(done, 100));
    await expect.element(tip).not.toBeInTheDocument();
  });

  test('opens with a press if the control only explains', async () => {
    onlyOwnPointer();
    await render(two({ openOnPress: true }));
    const one = page.getByRole('button', { name: 'One' });
    await one.click();
    await expect.element(tip).toHaveTextContent('First tip');
    await one.click();
    await expect.element(tip).not.toBeInTheDocument();
    point(one.element(), 'pointerover', 150, 140);
    await new Promise((done) => setTimeout(done, 100));
    await expect.element(tip).not.toBeInTheDocument();
    await page.getByRole('button', { name: 'Two' }).click();
    await expect.element(tip).not.toBeInTheDocument();
  });

  test('does not say the name of the control a second time', async () => {
    await render(
      <Tooltip text="Close">
        <IconButton label="Close">
          <CloseIcon />
        </IconButton>
      </Tooltip>,
    );
    await userEvent.tab();
    await expect.element(tip).toHaveTextContent('Close');
    await expect.element(page.getByRole('button')).not.toHaveAttribute('aria-describedby');
  });

  test('Escape closes only a tooltip that a press opened, and not the dialog', async () => {
    onlyOwnPointer();
    await render(
      <Dialog defaultOpen title="Settings">
        <Tooltip openOnPress text="It is deleted each night">
          <Button>About</Button>
        </Tooltip>
      </Dialog>,
    );
    await page.getByRole('button', { name: 'About' }).click();
    await expect.element(tip).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(tip).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  });

  test('a press goes through a plain tooltip, and the pointer on its place keeps it open', async () => {
    onlyOwnPointer();
    await render(two());
    const one = page.getByRole('button', { name: 'One' }).element();
    point(one, 'pointerover', 130, 130);
    await expect.element(tip).toBeVisible();
    const { left, top, width, height } = tip.element().getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    expect(tip.element().contains(document.elementFromPoint(x, y))).toBe(false);
    point(document.body, 'pointerover', x, y);
    await new Promise((done) => setTimeout(done, 200));
    await expect.element(tip).toBeVisible();
    // The element below can be the same there, so only a move tells that the pointer left.
    point(document.body, 'pointermove', far.x, far.y);
    await expect.element(tip).not.toBeInTheDocument();
  });

  test('can be off for a time, and the control stays the same element', async () => {
    onlyOwnPointer();
    const screen = await render(moreButton({}));
    const element = page.getByRole('button').element();
    point(element, 'pointerover', 20, 20);
    await expect.element(tip).toBeVisible();
    await screen.rerender(moreButton({ disabled: true }));
    await expect.element(tip).not.toBeInTheDocument();
    expect(page.getByRole('button').element()).toBe(element);
    expect(element.getAttributeNames().filter((name) => name.startsWith('data-nd'))).toEqual([]);
    await screen.rerender(moreButton({ text: null }));
    expect(page.getByRole('button').element()).toBe(element);
    point(document.body, 'pointerover', far.x, far.y);
    await screen.rerender(moreButton({}));
    point(element, 'pointerover', 21, 20);
    await expect.element(tip).toBeVisible();
  });

  test('opens again after a press if the pointer leaves the control without a move in it', async () => {
    onlyOwnPointer();
    await render(two());
    const one = page.getByRole('button', { name: 'One' });
    await one.click();
    point(document.body, 'pointerover', far.x, far.y);
    point(one.element(), 'pointerover', 130, 130);
    await expect.element(tip).toHaveTextContent('First tip');
  });

  test('works on the trigger of a menu, without the title of the browser', async () => {
    await render(
      <Menu
        trigger={
          <Tooltip text="More actions">
            <IconButton label="More">
              <CloseIcon />
            </IconButton>
          </Tooltip>
        }
      >
        <MenuItem>Copy</MenuItem>
      </Menu>,
    );
    const button = page.getByRole('button', { name: 'More' });
    await expect.element(button).not.toHaveAttribute('title');
    await userEvent.tab();
    await expect.element(page.getByRole('tooltip')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toBeVisible();
  });
});

describe('a popup in the rail of the Shell', () => {
  test('is above the open drawer on a narrow screen', async () => {
    await page.viewport(390, 700);
    const copy = vi.fn<() => void>();
    await render(
      <Shell
        bar={<RailButton />}
        rail={
          <Menu trigger={<Button>Actions</Button>}>
            <MenuItem onClick={copy}>Copy</MenuItem>
          </Menu>
        }
      >
        Page
      </Shell>,
    );
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('button', { name: 'Actions' }).click();
    // Escape closes the menu, and the drawer stays. The menu takes the focus a moment after it opens.
    await expect.element(page.getByRole('menu')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
    await page.getByRole('button', { name: 'Actions' }).click();
    await page.getByRole('menuitem', { name: 'Copy' }).click();
    expect(copy).toHaveBeenCalledOnce();
    await expect.element(page.getByRole('button', { name: 'Actions' })).toBeVisible();
    await page.viewport(1024, 768);
  });
});

describe('Tabs', () => {
  const tabs = [
    { value: 'a', label: 'Overview', content: 'First part' },
    { value: 'b', label: 'Log', content: 'Second part' },
    { value: 'c', label: 'Files', content: 'Third part' },
  ] as const;

  test.each([
    ['ltr', '{ArrowLeft}', 'a'],
    ['ltr', '{ArrowRight}', 'c'],
    ['rtl', '{ArrowLeft}', 'c'],
    ['rtl', '{ArrowRight}', 'a'],
  ])('the arrow keys move and select, %s %s', async (direction, key, next) => {
    const change = vi.fn<(value: 'a' | 'b' | 'c') => void>();
    const screen = await render(
      <div dir={direction}>
        <Tabs label="Sections" options={tabs} defaultValue="b" onValueChange={change} />
      </div>,
    );
    await userEvent.tab();
    await expect.element(screen.getByRole('tab', { name: 'Log' })).toHaveFocus();
    await userEvent.keyboard(key);
    expect(change).toHaveBeenCalledExactlyOnceWith(next);
  });

  test('shows the value of the application', async () => {
    const screen = await render(<Tabs label="Sections" options={tabs} value="b" onValueChange={() => {}} />);
    await screen.getByRole('tab', { name: 'Overview' }).click();
    await expect.element(screen.getByRole('tabpanel')).toHaveTextContent('Second part');
  });
});

describe('Toast', () => {
  test('an empty place costs no listeners of its own', async () => {
    // React adds about 140 listeners to each container of a portal, and this one is there from the start of each page.
    const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
    onTestFinished(() => add.mockRestore());
    await render(<Toaster />);
    const place = document.querySelector('.nd-toaster');
    expect(place?.parentElement?.parentElement).toBe(document.body);
    const on = add.mock.contexts.filter((target) => target === place || target === place?.parentElement);
    expect(on).toEqual([]);
  });

  test('a call from anywhere shows a message with an action', async () => {
    const undo = vi.fn<() => void>();
    await render(<Toaster />);
    toast({ title: 'File deleted', action: { label: 'Undo', onClick: undo }, timeout: 0 });
    await page.getByRole('button', { name: 'Undo' }).click();
    expect(undo).toHaveBeenCalledOnce();
    await expect.element(page.getByText('File deleted')).not.toBeInTheDocument();
  });

  test('waits while `paused` is on, and has its full time after it', async () => {
    // The mouse of an earlier test can be on the place of a message, and hold it.
    await userEvent.hover(document.documentElement, { position: { x: 5, y: 5 } });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    onTestFinished(() => void vi.useRealTimers());
    const screen = await render(<Toaster />);
    toast({ title: 'Before', timeout: 5000 });
    await expect.element(page.getByText('Before')).toBeVisible();
    await vi.advanceTimersByTimeAsync(3000);
    await screen.rerender(<Toaster paused />);
    toast({ title: 'In it', timeout: 5000 });
    await expect.element(page.getByText('In it')).toBeVisible();
    const own = page.getByText('Before').element();
    // A screen reader says each change of its place.
    const changes = vi.fn<() => void>();
    const watch = new MutationObserver(changes);
    watch.observe(own.closest('.nd-toast') ?? own, { subtree: true, childList: true, characterData: true });
    await vi.advanceTimersByTimeAsync(20_000);
    await expect.element(page.getByText('In it')).toBeVisible();
    await screen.rerender(<Toaster />);
    await vi.advanceTimersByTimeAsync(4000);
    expect(page.getByText('Before').element()).toBe(own);
    expect(changes).not.toHaveBeenCalled();
    watch.disconnect();
    await expect.element(page.getByText('In it')).toBeVisible();
    await vi.advanceTimersByTimeAsync(2000);
    await expect.element(page.getByText('Before')).not.toBeInTheDocument();
    await expect.element(page.getByText('In it')).not.toBeInTheDocument();
  });

  test('a press on a message does not close the dialog below it', async () => {
    const undo = vi.fn<() => void>();
    await render(
      <>
        <Dialog defaultOpen title="Settings">
          Text
        </Dialog>
        <Toaster />
      </>,
    );
    await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    toast({ title: 'File deleted', action: { label: 'Undo', onClick: undo }, timeout: 0 });
    await page.getByText('Undo').click();
    expect(undo).toHaveBeenCalledOnce();
    await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  });

  test('goes away after its time and keeps three in view', async () => {
    const screen = await render(
      <>
        <p>Page</p>
        <Toaster />
      </>,
    );
    // A pointer over the messages stops their time.
    await screen.getByText('Page').hover();
    toast({ title: 'Short', timeout: 100 });
    await expect.element(page.getByText('Short')).toBeVisible();
    await expect.element(page.getByText('Short')).not.toBeInTheDocument();
    for (const title of ['One', 'Two', 'Three', 'Four']) toast({ title, timeout: 0 });
    await expect.element(page.getByText('Four')).toBeVisible();
    await expect.element(page.getByText('One')).not.toBeVisible();
    const buttons = [...document.querySelectorAll<HTMLElement>('.nd-toast button[aria-label="Close"]')];
    for (const close of buttons.slice(0, 3)) close.click();
    await expect.element(page.getByText('One')).toBeVisible();
  });
});

const branchField = (options: readonly ComboboxOption[], value: string | null): ReactElement => (
  <form aria-label="Form">
    <Combobox
      aria-label="Branch"
      name="branch"
      options={options}
      value={value}
      onValueChange={() => {}}
      onSearch={() => undefined}
    />
  </form>
);

const sentBranch = (): string | undefined =>
  document.querySelector<HTMLInputElement>('input[name="branch"]')?.value;

describe('Combobox', () => {
  test('searches the label and the second line, and gives the value', async () => {
    const change = vi.fn<(value: string | null) => void>();
    await render(<Combobox aria-label="Branch" options={branches} onValueChange={change} name="branch" />);
    const input = page.getByRole('combobox');
    await input.click();
    await userEvent.keyboard('candidate');
    await expect.element(page.getByRole('option', { name: /next/ })).toBeVisible();
    expect(page.getByRole('option').elements()).toHaveLength(1);
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(change).toHaveBeenLastCalledWith('next');
    await expect.element(input).toHaveValue('next');
    expect(document.querySelector<HTMLInputElement>('input[name="branch"]')?.value).toBe('next');
    await input.click();
    // With a choice made, the list shows all options again.
    await expect.poll(() => page.getByRole('option').elements().length).toBe(3);
    await userEvent.keyboard('{Escape}');
    await userEvent.fill(input, 'zzz');
    await expect.element(page.getByText('No match.')).toBeVisible();
  });

  test('shows the value of the application', async () => {
    const screen = await render(
      <Combobox aria-label="Branch" options={branches} value="main" onValueChange={() => {}} />,
    );
    await expect.element(screen.getByRole('combobox')).toHaveValue('main');
    await screen.rerender(
      <Combobox aria-label="Branch" options={branches} value="next" onValueChange={() => {}} />,
    );
    await expect.element(screen.getByRole('combobox')).toHaveValue('next');
    await screen.rerender(
      <Combobox aria-label="Branch" options={branches} value={null} onValueChange={() => {}} />,
    );
    await expect.element(screen.getByRole('combobox')).toHaveValue('');
  });

  test('the application can search, and the choice stays', async () => {
    const searched = vi.fn<(text: string) => void>();
    function Search(): ReactElement {
      const [options, setOptions] = useState<readonly ComboboxOption[]>([]);
      const [loading, setLoading] = useState(false);
      return (
        <>
          <Combobox
            aria-label="Branch"
            options={options}
            loading={loading}
            onSearch={(text) => {
              searched(text);
              setLoading(text === 'wait');
              setOptions(text === 'x' ? [{ value: 'x1', label: 'Found by the server' }] : []);
            }}
          />
          <Button>Next</Button>
        </>
      );
    }
    await render(<Search />);
    const input = page.getByRole('combobox');
    await userEvent.fill(input, 'wait');
    await expect.element(page.getByText('Loading…')).toBeVisible();
    await expect.element(page.getByText('No match.')).not.toBeInTheDocument();
    await userEvent.fill(input, 'x');
    // The label does not contain the text, so the component does not filter.
    await page.getByRole('option', { name: 'Found by the server' }).click();
    await expect.element(input).toHaveValue('Found by the server');
    expect(searched).toHaveBeenLastCalledWith('x');
    await userEvent.tab();
    await expect.element(input).toHaveValue('Found by the server');
  });

  test('a search does not remove the label and the form value of the application', async () => {
    const screen = await render(branchField(branches, 'main'));
    const input = page.getByRole('combobox');
    await expect.poll(sentBranch).toBe('main');
    await screen.rerender(branchField([], 'main'));
    await expect.element(input).toHaveValue('main');
    expect(sentBranch()).toBe('main');
    // The user takes another option, and the application does not permit it.
    await screen.rerender(branchField(branches.slice(1), 'main'));
    await input.click();
    await page.getByRole('option', { name: /next/ }).click();
    await expect.element(input).toHaveValue('main');
    expect(sentBranch()).toBe('main');
    await screen.rerender(branchField([], null));
    await expect.element(input).toHaveValue('');
    expect(sentBranch()).toBe('');
  });

  test.each([undefined, 'outside'])('a reset of the form gives back the first choice, %s', async (form) => {
    await render(
      <>
        <form id="outside" aria-label="Outside" />
        <form aria-label="Around">
          <Combobox aria-label="Branch" name="branch" options={branches} defaultValue="main" form={form} />
        </form>
      </>,
    );
    const input = page.getByRole('combobox');
    await input.click();
    await page.getByRole('option', { name: /next/ }).click();
    await expect.element(input).toHaveValue('next');
    const hidden = document.querySelector<HTMLInputElement>('input[name="branch"]');
    expect(hidden?.value).toBe('next');
    hidden?.form?.reset();
    await expect.element(input).toHaveValue('main');
    expect(hidden?.value).toBe('main');
  });

  test('gets the label of a field', async () => {
    await render(
      <Field label="Branch" error="Select a branch">
        <Combobox options={branches} />
      </Field>,
    );
    const input = page.getByRole('combobox', { name: 'Branch' });
    await expect.element(input).toHaveAttribute('aria-invalid', 'true');
    await expect.element(input).toHaveAccessibleDescription('Select a branch');
  });
});

describe('the own texts of the popups', () => {
  test('come from a translation', async () => {
    await render(
      <Translation words={{ close: 'Schließen', cancel: 'Abbrechen', noMatch: 'Nichts gefunden.' }}>
        <Combobox aria-label="Branch" options={branches} />
        <ConfirmDialog defaultOpen title="Stoppen?" confirmLabel="Stoppen" onConfirm={() => {}} />
      </Translation>,
    );
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await userEvent.fill(page.getByRole('combobox'), 'zzz');
    await expect.element(page.getByText('Nichts gefunden.')).toBeVisible();
  });
});

describe('Disclosure', () => {
  test('a press opens it, and only one of a name stays open', async () => {
    const change = vi.fn<(open: boolean) => void>();
    const screen = await render(
      <>
        <Disclosure summary="First" name="faq" defaultOpen onOpenChange={change}>
          First text
        </Disclosure>
        <Disclosure summary="Second" name="faq">
          Second text
        </Disclosure>
      </>,
    );
    await expect.element(screen.getByText('First text')).toBeVisible();
    await screen.getByText('Second', { exact: true }).click();
    await expect.element(screen.getByText('Second text')).toBeVisible();
    await expect.element(screen.getByText('First text')).not.toBeVisible();
    await expect.poll(() => change.mock.calls).toEqual([[false]]);
  });

  test('stays as the application says', async () => {
    const change = vi.fn<(open: boolean) => void>();
    const screen = await render(
      <Disclosure summary="Locked" open={false} onOpenChange={change}>
        Hidden text
      </Disclosure>,
    );
    await screen.getByText('Locked').click();
    await expect.poll(() => change.mock.calls).toEqual([[true]]);
    await expect.element(screen.getByText('Hidden text')).not.toBeVisible();
  });
});

describe('CopyButton', () => {
  test('copies the text and says the result', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValueOnce();
    const screen = await render(<CopyButton text="abc" />);
    await screen.getByRole('button', { name: 'Copy' }).click();
    await expect.element(screen.getByRole('status')).toHaveTextContent('Copied');
    expect(write).toHaveBeenCalledExactlyOnceWith('abc');
    write.mockRejectedValueOnce(new Error('denied'));
    const old = vi.spyOn(document, 'execCommand').mockReturnValue(false);
    await screen.getByRole('button', { name: 'Copy' }).click();
    await expect.element(screen.getByRole('status')).toHaveTextContent('Copy failed');
    write.mockRestore();
    old.mockRestore();
  });

  // A long conversation has some hundred copy buttons, and nearly nobody presses one.
  test('has no element for a screen reader before a press, and then all buttons have one', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    document.querySelector('[role="status"]')?.remove();
    const screen = await render(
      <>
        <CopyButton text="a" label="Copy A" />
        <CopyButton text="b" label="Copy B" />
      </>,
    );
    expect(document.querySelectorAll('output, [role="status"]')).toHaveLength(0);
    expect(screen.container.childElementCount).toBe(2);
    const said = new Set<Element | null>();
    for (const name of ['Copy A', 'Copy B']) {
      await screen.getByRole('button', { name }).click();
      await expect.element(screen.getByRole('status')).toHaveTextContent('Copied');
      said.add(screen.getByRole('status').element().firstElementChild);
    }
    // A new element for the second one, or a screen reader stays quiet.
    expect(said.size).toBe(2);
    // The words go away, and the place for them stays.
    await expect.poll(() => screen.getByRole('status').element().textContent, { timeout: 4000 }).toBe('');
    write.mockRestore();
  });

  test('copies in a modal dialog of a page without a secure address, and keeps the focus', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    try {
      await render(
        <Dialog title="Key" defaultOpen trigger={<Button>Open</Button>}>
          <CopyButton text="one two" label="Copy the key" />
          <TextInput aria-label="Paste it here" />
        </Dialog>,
      );
      const button = page.getByRole('button', { name: 'Copy the key' });
      await button.click();
      await expect.element(page.getByRole('status')).toHaveTextContent('Copied');
      await expect.element(button).toHaveFocus();
      expect(document.querySelector('textarea')).toBeNull();
      const field = page.getByRole('textbox', { name: 'Paste it here' });
      await field.click();
      await userEvent.paste();
      await expect.element(field).toHaveValue('one two');
    } finally {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });
});
