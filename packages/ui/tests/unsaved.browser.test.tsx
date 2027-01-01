// A person never loses the words that they wrote in a window.
import { useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DatePicker } from '../../dates/src/index.ts';
import '../../dates/src/styles.css';
import {
  BackProvider,
  Button,
  Combobox,
  Dialog,
  DialogClose,
  Drawer,
  Menu,
  MenuItem,
  Popover,
  Reader,
  SearchInput,
  Select,
  TextArea,
  TextInput,
  Toaster,
  toast,
} from '../src/index.ts';
import { popup, wait } from './popups.tsx';
import { expectNoFaults, setLook } from './setup.ts';

const options = ['One', 'Two', 'Three'].map((label) => ({ value: label, label }));

interface Around {
  children: ReactNode;
  unsaved?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function Read({ children, unsaved, onOpenChange }: Around): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <Reader
      open={open}
      onOpenChange={(next) => {
        onOpenChange?.(next);
        setOpen(next);
      }}
      unsaved={unsaved}
      anchor={{ x: 40, y: 40, width: 60, height: 20 }}
      title="File"
    >
      {children}
    </Reader>
  );
}

const windows: Record<string, (props: Around) => ReactElement> = {
  Dialog: ({ children, ...rest }) => (
    <Dialog defaultOpen title="Edit" {...rest}>
      {children}
    </Dialog>
  ),
  'Dialog with buttons': ({ children, ...rest }) => (
    <Dialog defaultOpen title="Edit" actions={<Button variant="primary">Save</Button>} {...rest}>
      {children}
    </Dialog>
  ),
  'Dialog without a head': ({ children, ...rest }) => (
    <Dialog defaultOpen header={false} aria-label="Edit" {...rest}>
      {(close) => (
        <div>
          {close}
          {children}
        </div>
      )}
    </Dialog>
  ),
  Drawer: ({ children, ...rest }) => (
    <Drawer defaultOpen title="Edit" {...rest}>
      {children}
    </Drawer>
  ),
  Reader: Read,
  Popover: ({ children, ...rest }) => (
    <Popover defaultOpen title="Edit" trigger={<Button>Open</Button>} {...rest}>
      {children}
    </Popover>
  ),
};

const isThere = (): boolean => document.querySelector('[data-nd-popup]') !== null;
const question = () => page.getByRole('group', { name: 'Your text is not saved.' });
const asks = (): boolean => document.querySelector('.nd-unsaved') !== null;
const field = (): HTMLInputElement | HTMLTextAreaElement => {
  const element = document.querySelector('[aria-label="Written"]');
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement))
    throw new Error('No field');
  return element;
};
const isSeen = (element: Element): boolean => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return document.elementFromPoint(left + width / 2, top + height / 2) === element;
};
const box = (): string => {
  const { x, y, width, height } = document.querySelector('[data-nd-popup]')?.getBoundingClientRect() ?? {};
  return [x, y, width, height].join(' ');
};

/** Writes with real keys, and puts the caret behind the first word. */
async function write(text = 'A long text'): Promise<void> {
  await expect
    .poll(() => document.querySelector('[data-nd-popup]')?.contains(document.activeElement))
    .toBe(true);
  await wait(50);
  field().focus();
  await userEvent.keyboard(text);
  expect(field().value).toBe(text);
  field().setSelectionRange(2, 6);
}

function expectCaret(): void {
  expect(document.activeElement).toBe(field());
  expect([field().selectionStart, field().selectionEnd]).toEqual([2, 6]);
  expect(field().value).toBe('A long text');
}

const pressBeside = (): Promise<void> =>
  userEvent.click(document.body, { position: { x: 4, y: 690 }, force: true });

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

const form = (open: boolean): ReactElement => (
  <Dialog open={open} onOpenChange={() => {}} title="Edit">
    <TextInput aria-label="Written" />
  </Dialog>
);

function Loads(): ReactElement {
  const [value, setValue] = useState('');
  return (
    <Dialog defaultOpen title="Edit">
      <TextInput aria-label="Written" value={value} onChange={(event) => setValue(event.target.value)} />
      <Button onClick={() => setValue('Loaded')}>Load</Button>
    </Dialog>
  );
}

function Form({ answer }: { answer: (event: FormEvent<HTMLFormElement>) => void }): ReactElement {
  return (
    <Dialog defaultOpen title="Edit">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          answer(event);
        }}
      >
        <TextInput aria-label="Written" />
        <Button type="submit">Send</Button>
      </form>
    </Dialog>
  );
}

function Inline(): ReactElement {
  const [edits, setEdits] = useState(true);
  return edits ? (
    <TextInput
      aria-label="Written"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        setEdits(false);
      }}
    />
  ) : (
    <p>Done</p>
  );
}

describe.each(Object.entries(windows))('%s', (name, Window) => {
  const input = <TextInput aria-label="Written" />;

  test('a press outside does nothing', async () => {
    const change = vi.fn();
    await render(<Window onOpenChange={change}>{input}</Window>);
    await write();
    const before = box();
    await pressBeside();
    await wait(100);
    expect(isThere()).toBe(true);
    expect(asks()).toBe(false);
    expect(box()).toBe(before);
    expect(field().value).toBe('A long text');
    expect(change).not.toHaveBeenCalled();
  });

  test('with the same words as at the start, a press outside closes it', async () => {
    await render(<Window>{input}</Window>);
    await write('A');
    await userEvent.keyboard('{End}{Backspace}');
    expect(field().value).toBe('');
    await pressBeside();
    await expect.poll(isThere).toBe(false);
  });

  test('Escape asks, and the second one goes back to the place in the text', async () => {
    await render(<Window>{input}</Window>);
    await write();
    const before = box();
    await userEvent.keyboard('{Escape}');
    await expect.element(question()).toBeVisible();
    await expect.poll(() => document.activeElement?.textContent).toBe('Keep writing');
    // Without buttons, a small window gets a line more, so that the line covers no words.
    if (!['Dialog', 'Reader', 'Popover'].includes(name)) expect(box()).toBe(before);
    expect(isSeen(field())).toBe(true);
    // The question says nothing about a press outside.
    await pressBeside();
    expect(isThere()).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(asks).toBe(false);
    expectCaret();
    expect(box()).toBe(before);
  });

  test('"Keep writing" goes back, and "Discard" closes it', async () => {
    const change = vi.fn();
    await render(<Window onOpenChange={change}>{input}</Window>);
    await write();
    await userEvent.keyboard('{Escape}');
    await page.getByRole('button', { name: 'Keep writing' }).click();
    await expect.poll(asks).toBe(false);
    expectCaret();
    expect(change).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await page.getByRole('button', { name: 'Discard' }).click();
    await expect.poll(isThere).toBe(false);
    expect(change).toHaveBeenCalledTimes(1);
    expect(change.mock.calls[0]?.[0]).toBe(false);
  });

  test('`unsaved` asks without words, or never', async () => {
    const screen = await render(<Window unsaved>{input}</Window>);
    await expect
      .poll(() => document.querySelector('[data-nd-popup]')?.contains(document.activeElement))
      .toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.element(question()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.poll(asks).toBe(false);
    await screen.rerender(<Window unsaved={false}>{input}</Window>);
    await write();
    await userEvent.keyboard('{Escape}');
    await expect.poll(isThere).toBe(false);
  });
});

describe('what asks', () => {
  test('the close button', async () => {
    await render(
      <Dialog defaultOpen title="Edit">
        <TextArea aria-label="Written" />
      </Dialog>,
    );
    await write();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect.element(question()).toBeVisible();
    await page.getByRole('button', { name: 'Keep writing' }).click();
    // Not to the button, but to the words
    expectCaret();
  });

  test('Back, and the next Back is "Keep writing"', async () => {
    await render(
      <BackProvider always>
        <Dialog defaultOpen title="Edit">
          <TextInput aria-label="Written" />
        </Dialog>
      </BackProvider>,
    );
    await write();
    history.back();
    await expect.element(question()).toBeVisible();
    expect(isThere()).toBe(true);
    await wait(100);
    history.back();
    await expect.poll(asks).toBe(false);
    expectCaret();
    await wait(100);
    history.back();
    await page.getByRole('button', { name: 'Discard' }).click();
    await expect.poll(isThere).toBe(false);
  });

  test('the pull of a finger', async () => {
    await page.viewport(390, 700);
    await render(
      <Drawer defaultOpen title="Edit">
        <TextInput aria-label="Written" />
      </Drawer>,
    );
    await write();
    const handle = document.querySelector('.nd-modal-handle');
    const root = document.querySelector<HTMLElement>('.nd-drawer');
    if (!handle || !root) throw new Error('No handle');
    root.setPointerCapture = () => undefined;
    const from = handle.getBoundingClientRect().top + 2;
    const send = (type: string, way: number): boolean =>
      handle.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          isPrimary: true,
          pointerType: 'touch',
          pointerId: 7,
          clientX: 195,
          clientY: from + way,
        }),
      );
    send('pointerdown', 0);
    send('pointermove', 90);
    send('pointerup', 90);
    await expect.element(question()).toBeVisible();
    // The panel is back at its place.
    await expect.poll(() => root.style.getPropertyValue('--nd-pull')).toBe('');
    expect(Math.round(root.getBoundingClientRect().bottom)).toBe(700);
  });
});

test('the button of the application and `open={false}` close it always', async () => {
  const first = await render(
    <Dialog defaultOpen title="Edit" actions={<DialogClose>Cancel</DialogClose>}>
      <TextInput aria-label="Written" />
    </Dialog>,
  );
  await write();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect.poll(isThere).toBe(false);
  await first.unmount();
  const second = await render(form(true));
  await write();
  await second.rerender(form(false));
  await expect.poll(isThere).toBe(false);
});

test('the line takes the place of the buttons, and nothing moves', async () => {
  await render(
    <Dialog
      defaultOpen
      title="Edit"
      actions={
        <>
          <DialogClose>Cancel</DialogClose>
          <Button variant="primary">Save</Button>
        </>
      }
    >
      <TextArea aria-label="Written" />
    </Dialog>,
  );
  await write();
  const foot = document.querySelector('.nd-modal-actions');
  const [window, line] = [box(), foot?.getBoundingClientRect().height];
  await userEvent.keyboard('{Escape}');
  await expect.element(question()).toBeVisible();
  expect(box()).toBe(window);
  expect(foot?.getBoundingClientRect().height).toBe(line);
  // The buttons of the application wait, for a pointer, for the keys and for a screen reader.
  await expect.element(page.getByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  await userEvent.keyboard('{Tab}');
  expect(document.activeElement?.textContent).toBe('Discard');
  await userEvent.keyboard('{Tab}{Tab}{Tab}');
  expect(document.querySelector('.nd-dialog')?.contains(document.activeElement)).toBe(true);
});

test('to go on in a field is an answer too', async () => {
  await render(
    <Dialog defaultOpen title="Edit">
      <TextInput aria-label="Written" />
    </Dialog>,
  );
  await write();
  await userEvent.keyboard('{Escape}');
  await expect.element(question()).toBeVisible();
  await userEvent.click(field());
  await expect.poll(asks).toBe(false);
  expect(isThere()).toBe(true);
});

describe('which words count', () => {
  const kinds = ['text', 'email', 'url', 'tel', 'number', 'password'];
  test.each([...kinds, 'textarea', 'contenteditable'])('%s', async (kind) => {
    await render(
      <Dialog defaultOpen title="Edit">
        {kind === 'contenteditable' ? (
          <div id="own" aria-label="Own" contentEditable suppressContentEditableWarning>
            Old
          </div>
        ) : kind === 'textarea' ? (
          <textarea id="own" aria-label="Own" />
        ) : (
          <input id="own" aria-label="Own" type={kind} />
        )}
      </Dialog>,
    );
    await expect
      .poll(() => document.querySelector('.nd-dialog')?.contains(document.activeElement))
      .toBe(true);
    await wait(50);
    document.querySelector<HTMLElement>('#own')?.focus();
    await userEvent.keyboard('12');
    await userEvent.keyboard('{Escape}');
    await expect.element(question()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    expect(document.activeElement?.id).toBe('own');
    // The caret is where it was.
    await userEvent.keyboard('3');
    const own = document.querySelector('#own');
    expect(
      own instanceof HTMLInputElement || own instanceof HTMLTextAreaElement ? own.value : own?.textContent,
    ).toContain('123');
  });

  test('not the words of a search', async () => {
    await render(
      <Dialog defaultOpen title="Edit">
        <SearchInput label="Find" />
        <Combobox aria-label="Pick" options={options} />
      </Dialog>,
    );
    await page.getByRole('searchbox', { name: 'Find' }).fill('A name');
    await page.getByRole('combobox', { name: 'Pick' }).fill('Tw');
    await userEvent.keyboard('{Escape}');
    await expect.poll(popupOf('.nd-combobox-popup')).toBe(false);
    await userEvent.keyboard('{Escape}');
    await expect.poll(isThere).toBe(false);
  });

  test('not a value from the application, and not the old value again', async () => {
    await render(<Loads />);
    await page.getByRole('button', { name: 'Load' }).click();
    field().focus();
    field().setSelectionRange(6, 6);
    await userEvent.keyboard('x');
    await userEvent.keyboard('{Escape}');
    await expect.element(question()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await userEvent.keyboard('{Backspace}');
    expect(field().value).toBe('Loaded');
    await userEvent.keyboard('{Escape}');
    await expect.poll(isThere).toBe(false);
  });
});

describe('a form', () => {
  test('a reset after it is sent makes it clean', async () => {
    await render(<Form answer={({ currentTarget }) => currentTarget.reset()} />);
    await write();
    await page.getByRole('button', { name: 'Send' }).click();
    expect(field().value).toBe('');
    await userEvent.keyboard('{Escape}');
    await expect.poll(isThere).toBe(false);
  });

  test('a form with a fault still has its words', async () => {
    await render(<Form answer={() => undefined} />);
    await write();
    await page.getByRole('button', { name: 'Send' }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(question()).toBeVisible();
  });
});

const popupOf = (selector: string) => (): boolean => document.querySelector(selector) !== null;

describe('Escape closes the innermost part first', () => {
  const parts: Record<string, [ReactElement, string, () => boolean]> = {
    Menu: [
      <Menu key="" trigger={<Button data-inner="">More</Button>}>
        <MenuItem>Copy</MenuItem>
      </Menu>,
      '{Enter}',
      popupOf('[role=menu]'),
    ],
    Combobox: [
      <Combobox key="" aria-label="Pick" data-inner="" options={options} />,
      '{ArrowDown}',
      popupOf('.nd-combobox-popup'),
    ],
    DatePicker: [<DatePicker key="" aria-label="Day" />, '{Enter}', popupOf('.nd-date-popup')],
    Popover: [
      <Popover key="" title="More" trigger={<Button data-inner="">More</Button>}>
        Words
      </Popover>,
      '{Enter}',
      popupOf('.nd-popover'),
    ],
    // Firefox on Linux opens the list of the system only in the window that is in front.
    ...(server.browser === 'firefox'
      ? {}
      : {
          Select: [
            <Select key="" aria-label="Inner" data-inner="" options={options} />,
            ' ',
            () => document.querySelector('select')?.matches(':open') === true,
          ],
        }),
  };

  test.each(Object.entries(parts))('%s, then the question', async (_, [part, keys, shown]) => {
    await render(
      <Dialog defaultOpen title="Edit">
        <TextInput aria-label="Written" />
        {part}
      </Dialog>,
    );
    await write();
    document
      .querySelector<HTMLElement>('.nd-dialog :is(input, select, button)[data-inner], .nd-date-button')
      ?.focus();
    await userEvent.keyboard(keys);
    await expect.poll(shown, { timeout: 4000 }).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(shown).toBe(false);
    expect(asks()).toBe(false);
    await wait(60);
    await userEvent.keyboard('{Escape}');
    await expect.element(question()).toBeVisible();
    // Also after the last press on a different part, the person goes back to their words.
    await userEvent.keyboard('{Escape}');
    await expect.poll(asks).toBe(false);
    expect(document.querySelector('.nd-dialog')?.contains(document.activeElement)).toBe(true);
    expect(field().value).toBe('A long text');
  });

  test('a form in the window that takes the key itself', async () => {
    await render(
      <Dialog defaultOpen title="Edit">
        <Inline />
      </Dialog>,
    );
    await write();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByText('Done')).toBeVisible();
    expect(asks()).toBe(false);
    // The focus went away with the field, and the window has it now.
    expect(document.querySelector('.nd-dialog')?.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(isThere).toBe(false);
  });

  test('a window in a window: the words of the first one stay', async () => {
    await render(
      <Dialog defaultOpen title="Edit">
        <TextInput aria-label="Written" />
        <Dialog title="Help" trigger={<Button>Help</Button>}>
          <TextInput aria-label="Other" />
        </Dialog>
      </Dialog>,
    );
    await write();
    await page.getByRole('button', { name: 'Help' }).click();
    await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Other');
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.querySelectorAll('.nd-dialog').length).toBe(1);
    expect(asks()).toBe(false);
    await userEvent.keyboard('{Escape}');
    await expect.element(question()).toBeVisible();
  });
});

test('a list and a message stay above a window and in use', async () => {
  const undo = vi.fn();
  await render(
    <>
      <Toaster />
      <Dialog defaultOpen title="Edit">
        <TextInput aria-label="Written" />
        <Combobox aria-label="Pick" options={options} />
        <Button onClick={() => toast({ title: 'Sent', action: { label: 'Undo', onClick: undo } })}>
          Tell
        </Button>
      </Dialog>
    </>,
  );
  await write();
  await page.getByRole('combobox', { name: 'Pick' }).click();
  await page.getByRole('option', { name: 'Two' }).click();
  await expect.element(page.getByRole('combobox', { name: 'Pick' })).toHaveValue('Two');
  await page.getByRole('button', { name: 'Tell' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(undo).toHaveBeenCalledTimes(1);
  expect(isThere()).toBe(true);
  expect(asks()).toBe(false);
});

describe.each(['ltr', 'rtl'] as const)('the look, %s', (direction) => {
  test.each([1000, 320])('at %s, the line is in the window and has no fault', async (width) => {
    await page.viewport(width, 700);
    document.documentElement.dir = direction;
    try {
      await render(
        <Dialog defaultOpen title="Edit" actions={<DialogClose>Cancel</DialogClose>}>
          <TextInput aria-label="Written" />
        </Dialog>,
      );
      await write();
      await userEvent.keyboard('{Escape}');
      await expect.element(question()).toBeVisible();
      const around = popup('Dialog')?.getBoundingClientRect();
      const parts = [...document.querySelectorAll('.nd-unsaved > *')].map((part) =>
        part.getBoundingClientRect(),
      );
      expect(parts.length).toBe(3);
      for (const part of parts) {
        expect(part.left).toBeGreaterThanOrEqual(around?.left ?? 0);
        expect(part.right).toBeLessThanOrEqual(around?.right ?? 0);
      }
      const [text, keep] = parts;
      const isBefore = (text?.left ?? 0) < (keep?.left ?? 0);
      expect(isBefore).toBe(direction === 'ltr');
      await expectNoFaults(document.body);
    } finally {
      document.documentElement.dir = '';
    }
  });
});
