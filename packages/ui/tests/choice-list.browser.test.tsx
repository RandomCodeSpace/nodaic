import { useRef, useState, type KeyboardEvent, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  ChoiceList,
  ChoicePopup,
  Dialog,
  InputGroup,
  SearchInput,
  Tag,
  TextArea,
  TextInput,
  type Choice,
  type ChoiceListProps,
  type ChoicePopupProps,
} from '../src/index.ts';
import './rooms.css';
import { expectNoFaults, setLook } from './setup.ts';

const names = ['alpha', 'beta', 'gamma', 'delta'];
const choices = (all: readonly string[]): Choice[] => all.map((name) => ({ value: name, label: name }));
const numbers = (count: number, from = 0): Choice[] =>
  choices(Array.from({ length: count }, (_, index) => `folder ${String(index + from).padStart(4, '0')}`));
const grouped = numbers(50).map(({ value, label }) => ({ value, label, group: 'Work' }));
const option = (name: string) => page.getByRole('option', { name, exact: true });
const list = () => page.getByRole('listbox');
const field = () => page.getByLabelText('Message');
const active = (): string | null | undefined =>
  document.querySelector('[role="option"][aria-selected="true"]')?.textContent;
const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));

function element(locator: { element: () => Element }): HTMLElement {
  const found = locator.element();
  if (!(found instanceof HTMLElement)) throw new Error('No HTML element');
  return found;
}

function height(locator: { element: () => Element }): number {
  return locator.element().getBoundingClientRect().height;
}

/** The place of the list with all its parts. */
const box = (): DOMRect => document.querySelector('.nd-choices')?.getBoundingClientRect() ?? new DOMRect();
const from = (): DOMRect => element(field()).getBoundingClientRect();

function move(name: string, x: number): void {
  element(option(name)).dispatchEvent(
    new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: 5 }),
  );
}

afterEach(async () => {
  await page.viewport(1000, 700);
  document.documentElement.removeAttribute('dir');
});

// The specification does not permit this role for a text area, but no other one tells a screen reader about the list.
const areaRole = { 'aria-allowed-role': { enabled: false } };

async function popupHasNoFaults(): Promise<void> {
  await expectNoFaults(document.body, areaRole);
}

const key = vi.fn<(key: string) => void>();
const take = vi.fn<(value: string) => void>();
const close = vi.fn<() => void>();

/** A text area whose popup opens with a text, and stays closed after Escape until the text changes. */
function Completion({ options = choices(names), ...rest }: Partial<ChoicePopupProps>): ReactElement {
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  return (
    <div className="test-room">
      <Button>Other</Button>
      <TextArea
        ref={area}
        aria-label="Message"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(event.target.value !== '');
        }}
        onKeyDown={(event: KeyboardEvent) => key(event.key)}
      />
      <ChoicePopup
        {...rest}
        field={area}
        open={open}
        label="Words"
        options={options}
        onTake={take}
        onClose={() => {
          close();
          setOpen(false);
        }}
      />
    </div>
  );
}

function Group(): ReactElement {
  const group = useRef<HTMLDivElement>(null);
  return (
    <InputGroup ref={group} start={<Tag>Open</Tag>}>
      <TextInput aria-label="Message" />
      <ChoicePopup field={group} open label="Words" options={choices(names)} onTake={take} onClose={close} />
    </InputGroup>
  );
}

function Search({ numbered = false, back }: { numbered?: boolean; back?: () => void }): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const found = text ? choices(names.filter((name) => name.includes(text))) : [];
  return (
    <>
      <SearchInput
        ref={input}
        label="Message"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => key(event.key)}
      />
      <ChoiceList
        field={input}
        label="Results"
        title={text ? `${String(found.length)} results` : 'All'}
        empty={null}
        options={found}
        onTake={take}
        onClear={() => setText('')}
        onBack={back}
        numbered={numbered}
      />
    </>
  );
}

async function openPopup(props: Partial<ChoicePopupProps> = {}) {
  for (const mock of [key, take, close]) mock.mockClear();
  const screen = await render(<Completion {...props} />);
  await field().click();
  await userEvent.keyboard('x');
  await expect.element(list()).toBeInTheDocument();
  key.mockClear();
  return screen;
}

describe('ChoicePopup', () => {
  const attributes = [
    'role',
    'aria-expanded',
    'aria-haspopup',
    'aria-autocomplete',
    'aria-controls',
    'aria-activedescendant',
  ];
  const given = (): (string | null)[] => attributes.map((name) => element(field()).getAttribute(name));

  test('gives the field its attributes only while it is open', async () => {
    await openPopup();
    const first = element(option('alpha')).id;
    expect(given()).toEqual(['combobox', 'true', 'listbox', 'list', element(list()).id, first]);
    await expect.element(list()).toHaveAccessibleName('Words');
    await expect.element(option('alpha')).toHaveAttribute('tabindex', '-1');
    await userEvent.keyboard('{Escape}');
    await expect.element(list()).not.toBeInTheDocument();
    expect(given()).toEqual(attributes.map(() => null));
  });

  test('hears a key from the first moment', async () => {
    take.mockClear();
    const [input, place] = [document.createElement('textarea'), document.createElement('div')];
    document.body.append(input, place);
    const lost = vi.fn<() => void>();
    document.body.addEventListener('keydown', lost);
    // The key comes in the same moment in which the list is in the page.
    const watch = new MutationObserver(() => {
      if (!document.querySelector('[role="option"]') || take.mock.calls.length > 0) return;
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });
    watch.observe(document.body, { childList: true, subtree: true });
    // The helper of the tests does the work of React in a different order.
    const root = createRoot(place);
    root.render(
      <ChoicePopup
        field={{ current: input }}
        open
        label="People"
        options={choices(names)}
        onTake={take}
        onClose={close}
      />,
    );
    await vi.waitFor(() => expect(take.mock.calls).toEqual([['alpha']]));
    watch.disconnect();
    document.body.removeEventListener('keydown', lost);
    root.unmount();
    input.remove();
    place.remove();
    expect(lost).not.toHaveBeenCalled();
  });

  test('Up and Down go around, and the application does not see them', async () => {
    await openPopup();
    expect(active()).toBe('alpha');
    await userEvent.keyboard('{ArrowUp}');
    expect(active()).toBe('delta');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(active()).toBe('beta');
    expect(element(field()).getAttribute('aria-activedescendant')).toBe(element(option('beta')).id);
    expect(key).not.toHaveBeenCalled();
    await expect.element(field()).toHaveFocus();
  });

  test.each(['Enter', 'Tab'])('%s takes the row, and the focus stays', async (name) => {
    await openPopup();
    await userEvent.keyboard(`{ArrowDown}{${name}}`);
    expect(take).toHaveBeenCalledExactlyOnceWith('beta');
    expect(key).not.toHaveBeenCalled();
    await expect.element(field()).toHaveFocus();
    await expect.element(field()).toHaveValue('x');
  });

  test('Shift+Enter, and Enter without a row, are for the application', async () => {
    const screen = await openPopup();
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    expect(key).toHaveBeenLastCalledWith('Enter');
    await screen.rerender(<Completion options={[]} empty="Nothing found" />);
    await expect.element(page.getByText('Nothing found')).toBeVisible();
    key.mockClear();
    await userEvent.keyboard('{Enter}');
    expect(key).toHaveBeenCalledExactlyOnceWith('Enter');
    expect(take).not.toHaveBeenCalled();
  });

  test('Escape closes it, and does not reach the page', async () => {
    const outside = vi.fn<() => void>();
    document.addEventListener('keydown', outside);
    await openPopup();
    outside.mockClear();
    await userEvent.keyboard('{Escape}');
    document.removeEventListener('keydown', outside);
    expect(close).toHaveBeenCalledOnce();
    expect(outside).not.toHaveBeenCalled();
    await expect.element(field()).toHaveFocus();
  });

  test.each([{ isComposing: true }, { keyCode: 229 }])('takes no key of an input method: %o', async (how) => {
    await openPopup();
    for (const name of ['ArrowDown', 'Enter', 'Tab', 'Escape'])
      element(field()).dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...how }),
      );
    await frame();
    expect(active()).toBe('alpha');
    expect(take).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    expect(key).toHaveBeenCalledTimes(4);
  });

  test('the highlight goes back to the first row when the text changes', async () => {
    const screen = await openPopup();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(active()).toBe('gamma');
    await userEvent.keyboard('y');
    await expect.poll(active).toBe('alpha');
    // New rows for the text come later. The first one is highlighted, and not the one that was first.
    await screen.rerender(<Completion options={choices(['omega', 'alpha'])} />);
    expect(active()).toBe('omega');
  });

  test('leaving the field closes it', async () => {
    await openPopup();
    await page.getByRole('button', { name: 'Other' }).click();
    expect(close).toHaveBeenCalledOnce();
  });

  test('a press in the popup does not take the focus, and a click takes the row', async () => {
    await openPopup({
      title: 'Files',
      note: 'Only text files',
      hints: [{ keys: 'Esc', label: 'Close' }],
      options: grouped,
    });
    for (const text of ['Files', 'Work', 'Only text files', 'Esc']) {
      await page.getByText(text, { exact: true }).click();
      await expect.element(field()).toHaveFocus();
    }
    // The end of the list, where the scroll bar is
    const { width } = element(list()).getBoundingClientRect();
    await list().click({ position: { x: width - 2, y: 60 } });
    await expect.element(field()).toHaveFocus();
    expect(close).not.toHaveBeenCalled();
    take.mockClear();
    await option('folder 0002').click();
    expect(take).toHaveBeenCalledExactlyOnceWith('folder 0002');
    await expect.element(field()).toHaveFocus();
  });

  test('only a pointer that moves highlights a row', async () => {
    const screen = await openPopup();
    // The list opened below the pointer.
    move('gamma', 5);
    await frame();
    expect(active()).toBe('alpha');
    move('gamma', 6);
    await expect.poll(active).toBe('gamma');
    await userEvent.keyboard('{ArrowDown}');
    move('beta', 6);
    await frame();
    expect(active()).toBe('delta');
    await screen.rerender(<Completion options={choices(['one', 'two'])} />);
    move('two', 6);
    await frame();
    expect(active()).toBe('one');
  });

  test('a real pointer highlights the row below it', async () => {
    await openPopup();
    await option('beta').hover();
    await option('gamma').hover();
    await expect.poll(active).toBe('gamma');
  });

  test('a row that is off says why, and does nothing', async () => {
    await openPopup({
      note: 'Press Tab',
      options: [
        { value: 'a', label: 'a' },
        { value: 'b', label: 'b', disabled: true, reason: 'Too large' },
      ],
    });
    const before = height(page.getByText('Press Tab'));
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(option('b')).toHaveAttribute('aria-disabled', 'true');
    await expect.element(page.getByText('Too large')).toBeVisible();
    expect(height(page.getByText('Too large'))).toBe(before);
    await userEvent.keyboard('{Enter}{Tab}');
    await option('b').click({ force: true });
    expect(take).not.toHaveBeenCalled();
    await expect.element(field()).toHaveFocus();
    await popupHasNoFaults();
  });

  test('shows a fault, and not that nothing was found', async () => {
    await openPopup({ options: [], error: 'The server does not answer.' });
    await expect.element(page.getByText('The server does not answer.')).toBeVisible();
    expect(document.body.textContent).not.toContain('No match');
  });

  test('scrolls to the highlighted row, and to the title above the first one', async () => {
    await openPopup({ options: grouped });
    await userEvent.keyboard('{ArrowUp}');
    const inside = element(list()).getBoundingClientRect();
    const row = element(option('folder 0049')).getBoundingClientRect();
    expect(row.bottom).toBeLessThanOrEqual(inside.bottom + 1);
    await userEvent.keyboard('{ArrowDown}');
    expect(element(list()).scrollTop).toBe(0);
  });

  test('has its full height while the first rows load, and does not grow', async () => {
    const screen = await openPopup({ options: [], loading: true, title: 'Files' });
    const loading = box().height;
    await expect.element(page.getByText('Loading…')).toBeVisible();
    await expect.element(list()).toHaveAttribute('aria-busy', 'true');
    await screen.rerender(<Completion title="Files" options={numbers(50)} />);
    expect(box().height).toBe(loading);
    expect(height(list())).toBe(280);
    await screen.rerender(<Completion title="Files" options={numbers(3)} />);
    expect(box().height).toBeLessThan(loading);
  });

  test('has the correct sizes, below and above the field', async () => {
    await page.viewport(1000, 900);
    const screen = await openPopup({ options: numbers(50) });
    expect(box().width).toBe(440);
    expect(height(list())).toBe(300);
    expect(height(option('folder 0001'))).toBe(30);
    expect(Math.abs(box().top - from().bottom - 6)).toBeLessThanOrEqual(1);
    expect(Math.abs(box().left - from().left)).toBeLessThanOrEqual(1);
    // There is no room above it, so it stays below.
    await screen.rerender(<Completion options={numbers(50)} side="top" />);
    expect(box().top).toBeGreaterThan(from().bottom);
    screen.container.style.paddingTop = '700px';
    window.dispatchEvent(new Event('resize'));
    expect(Math.abs(from().top - box().bottom - 6)).toBeLessThanOrEqual(1);
    // Fewer rows: the edge at the field does not move.
    await screen.rerender(<Completion options={numbers(2)} side="top" />);
    expect(Math.abs(from().top - box().bottom - 6)).toBeLessThanOrEqual(1);
    screen.container.style.paddingTop = '';
    await page.viewport(390, 800);
    await expect.poll(() => box().width).toBe(374);
    await expect.poll(() => box().left).toBe(8);
  });

  test('can be wider, and its highlighted row stands before the soft edge', async () => {
    await page.viewport(1000, 600);
    const screen = await openPopup({ options: numbers(50), size: 'large' });
    expect(box().width).toBe(576);
    for (let at = 0; at < 20; at += 1) await userEvent.keyboard('{ArrowDown}');
    const inside = element(list()).getBoundingClientRect();
    const row = element(
      page.elementLocator(document.querySelector('.nd-pick[data-highlighted]') ?? document.body),
    ).getBoundingClientRect();
    expect(row.height).toBe(30);
    expect(row.bottom).toBeGreaterThan(inside.top);
    expect(row.bottom).toBeLessThanOrEqual(inside.bottom - 23);
    await page.viewport(390, 600);
    await expect.poll(() => box().width).toBe(374);
    await screen.unmount();
  });

  test('starts at the right edge of the field from right to left', async () => {
    document.documentElement.dir = 'rtl';
    await openPopup();
    expect(Math.abs(box().right - from().right)).toBeLessThanOrEqual(1);
  });

  test('works in a dialog, and Escape closes only the popup', async () => {
    const change = vi.fn<(open: boolean) => void>();
    take.mockClear();
    await render(
      <Dialog title="New message" open onOpenChange={change}>
        <Completion />
      </Dialog>,
    );
    await field().click();
    await userEvent.keyboard('x');
    await expect.element(list()).toBeVisible();
    await popupHasNoFaults();
    await option('beta').click();
    expect(take).toHaveBeenCalledExactlyOnceWith('beta');
    await userEvent.keyboard('{Escape}');
    await expect.element(list()).not.toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
    // The field has words of the person.
    await userEvent.keyboard('{Escape}');
    await page.getByRole('button', { name: 'Discard' }).click();
    expect(change).toHaveBeenCalledExactlyOnceWith(false, expect.objectContaining({ reason: 'escape' }));
  });

  test('takes a part with the field in it, and is beside that part', async () => {
    await render(
      <div className="test-room">
        <Group />
      </div>,
    );
    await expect.element(field()).toHaveAttribute('role', 'combobox');
    const left = document.querySelector('.nd-frame')?.getBoundingClientRect().left ?? 0;
    expect(Math.abs(box().left - left)).toBeLessThanOrEqual(1);
  });

  test.each([
    ['paper', 'light'],
    ['transit', 'dark'],
  ])('has no accessibility fault, %s %s', async (look, scheme) => {
    setLook(look, scheme);
    await openPopup({
      title: 'Words',
      note: 'Only words',
      hints: [{ keys: 'Tab', label: 'Insert' }],
      options: [
        { value: 'a', label: 'a', detail: 'First', group: 'One' },
        { value: 'b', label: 'b', end: '2', group: 'Two' },
      ],
    });
    await popupHasNoFaults();
  });
});

type ListProps = Partial<Extract<ChoiceListProps, { field?: never }>>;

const readsAgain = (loading: boolean): ReactElement => (
  <ChoiceList label="Names" options={choices(['One', 'Two'])} loading={loading} onTake={() => undefined} />
);
const tops = (): number[] =>
  [...document.querySelectorAll('[role="option"]')].map((row) => row.getBoundingClientRect().top);

test('without a title, a list that reads again says so over its first row, and nothing moves', async () => {
  const screen = await render(readsAgain(false));
  const before = tops();
  await screen.rerender(readsAgain(true));
  const sign = document.querySelector('.nd-choices-busy');
  expect(tops()).toEqual(before);
  // Not for a short read
  await expect.poll(() => sign && getComputedStyle(sign).opacity).toBe('1');
  await expectNoFaults();
  await screen.rerender(readsAgain(false));
  expect(document.querySelector('.nd-choices-busy')).toBeNull();
});

function folders(props: ListProps = {}): ReactElement {
  const rest = { options: choices(names), onTake: take, ...props };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a part of the properties
  return <ChoiceList {...(rest as ChoiceListProps)} label="Folders" />;
}

describe('ChoiceList with the focus', () => {
  test('in Paper, the mark that the arrow keys move is grey, and not the blue of an open page', async () => {
    setLook('paper', 'light');
    await render(folders());
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    const mark = document.querySelector('.nd-pick[aria-selected="true"]');
    if (!mark) throw new Error('no mark');
    const [red = 0, green = 0, blue = 0] = (
      getComputedStyle(mark).backgroundColor.match(/[\d.]+/g) ?? []
    ).map(Number);
    expect(blue).toBeLessThanOrEqual(red);
    expect(red - blue).toBeLessThan(16);
    expect(green).toBeGreaterThan(200);
  });

  test('Up, Down, Home and End stop at the ends', async () => {
    const change = vi.fn<(value: string | null) => void>();
    await render(folders({ onValueChange: change }));
    await userEvent.tab();
    await expect.element(list()).toHaveFocus();
    await expect.element(list()).toHaveAttribute('tabindex', '0');
    expect(active()).toBeUndefined();
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toBe('alpha');
    await userEvent.keyboard('{ArrowUp}');
    expect(active()).toBe('alpha');
    await userEvent.keyboard('{End}{ArrowDown}');
    expect(active()).toBe('delta');
    await userEvent.keyboard('{Home}');
    expect(active()).toBe('alpha');
    expect(change.mock.calls.flat()).toEqual(['alpha', 'delta', 'alpha']);
    expect(element(list()).getAttribute('aria-activedescendant')).toBe(element(option('alpha')).id);
  });

  test('Enter opens, Backspace goes up, and Control+Enter is ready', async () => {
    take.mockClear();
    const up = vi.fn<() => void>();
    const ready = vi.fn<(value: string | null) => void>();
    const outside = vi.fn<(event: KeyboardEvent) => void>();
    await render(
      // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- only for the test
      <div onKeyDown={outside}>{folders({ onBack: up, onConfirm: ready, autoFocus: true })}</div>,
    );
    await expect.element(list()).toHaveFocus();
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    expect(ready).toHaveBeenLastCalledWith(null);
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(take).toHaveBeenCalledExactlyOnceWith('alpha');
    await userEvent.keyboard('{Backspace}');
    expect(up).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Meta>}{Enter}{/Meta}');
    expect(ready).toHaveBeenLastCalledWith('alpha');
    outside.mockClear();
    await userEvent.keyboard('{Escape}');
    expect(outside).toHaveBeenCalledOnce();
  });

  test('typing jumps to a name', async () => {
    await render(folders({ options: choices(['apple', 'berry', 'blue sky', 'blue tea', 'cake']) }));
    await userEvent.tab();
    await userEvent.keyboard('b');
    expect(active()).toBe('berry');
    await userEvent.keyboard('l');
    expect(active()).toBe('blue sky');
    await userEvent.keyboard('ue t');
    expect(active()).toBe('blue tea');
    // After a pause, it is a new word. The same letter goes to the next name.
    await new Promise((done) => setTimeout(done, 750));
    await userEvent.keyboard('b');
    expect(active()).toBe('berry');
    await userEvent.keyboard('b');
    expect(active()).toBe('blue sky');
  });

  test('one press selects, and a double press or a press on the arrow opens', async () => {
    take.mockClear();
    await render(folders({ arrow: true }));
    await option('beta').click();
    expect(active()).toBe('beta');
    expect(take).not.toHaveBeenCalled();
    await expect.element(list()).toHaveFocus();
    await option('gamma').dblClick();
    expect(take).toHaveBeenCalledExactlyOnceWith('gamma');
    const { width } = element(option('delta')).getBoundingClientRect();
    await option('delta').click({ position: { x: width - 31, y: 10 } });
    expect(take).toHaveBeenLastCalledWith('delta');
    await option('alpha').click({ position: { x: width - 33, y: 10 } });
    expect(take).toHaveBeenCalledTimes(2);
  });

  test('a double press on the arrow opens only one time', async () => {
    take.mockClear();
    await render(folders({ arrow: true }));
    const { width } = element(option('delta')).getBoundingClientRect();
    await option('delta').dblClick({ position: { x: width - 10, y: 10 } });
    expect(take).toHaveBeenCalledOnce();
  });

  test('has the same height with each content', async () => {
    await page.viewport(1000, 900);
    const screen = await render(folders({ options: numbers(500) }));
    expect(box().height).toBe(320);
    await screen.rerender(folders({ options: [] }));
    expect(box().height).toBe(320);
    await screen.rerender(folders({ options: [], loading: true, note: 'Wait' }));
    expect(box().height).toBe(320);
    await screen.rerender(folders({ newName: { label: 'Name', onDone: () => undefined }, error: 'No' }));
    expect(box().height).toBe(320);
  });

  test('a new name: Enter gives it, and Escape first closes only its field', async () => {
    const done = vi.fn<(name: string | null) => void>();
    const outside = vi.fn<() => void>();
    function Named(): ReactElement {
      const [open, setOpen] = useState(true);
      const newName = {
        label: 'Name of the folder',
        onDone: (name: string | null) => {
          done(name);
          setOpen(false);
        },
      };
      return (
        // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- only for the test
        <div onKeyDown={outside}>
          <Button onClick={() => setOpen(true)}>New</Button>
          {folders(open ? { newName } : {})}
        </div>
      );
    }
    await render(<Named />);
    await expect.element(page.getByLabelText('Name of the folder')).toHaveFocus();
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    expect(done).toHaveBeenLastCalledWith(null);
    expect(outside).not.toHaveBeenCalled();
    await expect.element(list()).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(outside).toHaveBeenCalledOnce();
    await page.getByRole('button', { name: 'New' }).click();
    await userEvent.keyboard('two words{Enter}');
    expect(done).toHaveBeenLastCalledWith('two words');
    expect(done).toHaveBeenCalledTimes(2);
    await expect.element(list()).toHaveFocus();
  });

  test('draws 1,000 rows fast, and a move draws only two of them', async () => {
    const screen = await render(folders());
    await userEvent.tab();
    const options = numbers(1000);
    // The best of three, because a busy computer can slow one of them down.
    const times: number[] = [];
    for (let round = 0; round < 3; round += 1) {
      await screen.rerender(folders({ options: [] }));
      const start = performance.now();
      await screen.rerender(folders({ options }));
      element(list()).getBoundingClientRect();
      times.push(performance.now() - start);
    }
    const drawn = Math.min(...times);
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(1000);

    const changes: Element[] = [];
    const watch = new MutationObserver((records) => {
      for (const { target } of records) if (target instanceof Element) changes.push(target);
    });
    watch.observe(element(list()), { subtree: true, childList: true, attributes: true });
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    watch.disconnect();
    expect(new Set(changes.filter((node) => node.matches('[role="option"]'))).size).toBe(2);

    const pressed = performance.now();
    await userEvent.keyboard('{End}');
    await frame();
    const moved = performance.now() - pressed;
    const inside = element(list()).getBoundingClientRect();
    const row = element(option('folder 0999')).getBoundingClientRect();
    expect(row.bottom).toBeLessThanOrEqual(inside.bottom + 1);
    expect(row.top).toBeGreaterThan(inside.top);
    console.log(`1,000 rows: ${drawn.toFixed(1)} ms, End: ${moved.toFixed(1)} ms`);
    // One of the computers of CI needed 534 ms in WebKit, five times as long as the others.
    expect(drawn).toBeLessThan(server.browser === 'webkit' ? 1500 : 500);
  });
});

describe('ChoiceList below a field', () => {
  test('gives the field its attributes only with results, and says their number', async () => {
    await render(<Search />);
    await expect.element(field()).toHaveAttribute('type', 'search');
    await expect.element(field()).not.toHaveAttribute('aria-controls');
    await field().click();
    await userEvent.keyboard('ta');
    await expect.element(page.getByText('2 results')).toBeVisible();
    await expect.element(field()).toHaveAttribute('aria-controls', element(list()).id);
    await expect.element(field()).toHaveAttribute('aria-activedescendant', element(option('beta')).id);
    await expect.element(field()).toHaveAttribute('role', 'combobox');
    await expect.element(field()).toHaveAttribute('aria-expanded', 'true');
    await expectNoFaults();
    await userEvent.keyboard('q');
    await expect.element(field()).toHaveAttribute('aria-expanded', 'false');
    await expect.element(field()).not.toHaveAttribute('aria-controls');
    await expect.element(field()).not.toHaveAttribute('aria-activedescendant');
  });

  test('the row at the start is in view, and for a text the first result is highlighted', async () => {
    const all = numbers(200);
    function Branches(): ReactElement {
      const [text, setText] = useState('');
      const input = useRef<HTMLInputElement>(null);
      return (
        <>
          <SearchInput
            ref={input}
            label="Message"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <ChoiceList
            field={input}
            label="Branches"
            start="folder 0150"
            current="folder 0150"
            options={all.filter(({ label }) => label.includes(text))}
            onTake={take}
          />
        </>
      );
    }
    await render(<Branches />);
    const top = scrollY;
    await expect.poll(active).toBe('folder 0150');
    const inView = (): boolean => {
      const room = element(list()).getBoundingClientRect();
      const row = document.querySelector('[aria-selected="true"]')?.getBoundingClientRect() ?? new DOMRect();
      return row.height > 0 && row.top >= room.top && row.bottom <= room.bottom;
    };
    await expect.poll(inView).toBe(true);
    expect(scrollY).toBe(top);
    await field().click();
    await userEvent.keyboard('5');
    await expect.poll(active).toBe('folder 0005');
    expect(element(list()).scrollTop).toBe(0);
  });

  test('Up and Down go around, Enter opens, and Tab goes on', async () => {
    take.mockClear();
    await render(<Search />);
    await field().click();
    await userEvent.keyboard('ta{ArrowUp}');
    expect(active()).toBe('delta');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(take).toHaveBeenCalledExactlyOnceWith('delta');
    await userEvent.keyboard('{Tab}');
    expect(take).toHaveBeenCalledOnce();
    await expect.element(field()).not.toHaveFocus();
  });

  test('the first Escape makes the field empty, and the second one goes to the page', async () => {
    key.mockClear();
    await render(<Search />);
    await field().click();
    await userEvent.keyboard('a');
    key.mockClear();
    await userEvent.keyboard('{Escape}');
    await expect.element(field()).toHaveValue('');
    expect(key).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(key).toHaveBeenCalledExactlyOnceWith('Escape');
  });

  test('Backspace in an empty field goes back, and Alt with a digit takes a row', async () => {
    take.mockClear();
    const back = vi.fn<() => void>();
    await render(<Search numbered back={back} />);
    await field().click();
    await userEvent.keyboard('a{Backspace}');
    expect(back).not.toHaveBeenCalled();
    await userEvent.keyboard('{Backspace}');
    expect(back).toHaveBeenCalledOnce();
    await userEvent.keyboard('a');
    await userEvent.keyboard('{Alt>}[Digit3]{/Alt}');
    expect(take).toHaveBeenCalledExactlyOnceWith('gamma');
    await userEvent.keyboard('{Alt>}[Digit9]{/Alt}');
    expect(take).toHaveBeenCalledOnce();
    await expect.element(option('gamma')).toHaveAttribute('aria-keyshortcuts', 'Alt+3');
  });
});

test('a change of 50 rows for each letter is fast', async () => {
  const screen = await openPopup({ options: numbers(50) });
  const times: number[] = [];
  for (let round = 1; round <= 20; round += 1) {
    const start = performance.now();
    await screen.rerender(<Completion options={numbers(50, round * 25)} />);
    element(list()).getBoundingClientRect();
    times.push(performance.now() - start);
  }
  const middle = times.toSorted((a, b) => a - b)[10] ?? 0;
  console.log(`50 new rows: ${middle.toFixed(1)} ms`);
  expect(middle).toBeLessThan(100);
});

const plain = (value: string | null): ReactElement => (
  <ChoiceList
    plain
    label="Folders"
    options={choices(names)}
    value={value}
    onValueChange={() => undefined}
    onTake={() => undefined}
  />
);

describe('a plain list, as the content of a page', () => {
  test('has no box, also with the focus, and rows of 36 px', async () => {
    await render(plain('beta'));
    await userEvent.tab();
    await expect.element(list()).toHaveFocus();
    const root = document.querySelector('.nd-choices');
    if (!root) throw new Error('No list');
    const { backgroundColor, boxShadow, outlineStyle, paddingTop } = getComputedStyle(root);
    expect([backgroundColor, boxShadow, outlineStyle, paddingTop]).toEqual([
      'rgba(0, 0, 0, 0)',
      'none',
      'none',
      '0px',
    ]);
    expect(height(option('alpha'))).toBe(36);
    const ring = (name: string): string => getComputedStyle(option(name).element()).outlineStyle;
    expect(names.map(ring)).toEqual(['none', 'solid', 'none', 'none']);
    await expectNoFaults();
  });

  test('without a selected row, the ring is at the first one', async () => {
    await render(plain(null));
    await userEvent.tab();
    expect(names.map((name) => getComputedStyle(option(name).element()).outlineStyle)).toEqual([
      'solid',
      'none',
      'none',
      'none',
    ]);
  });
});
