import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Field, PathField } from '../src/index.ts';
import { finger } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

const long = '/home/ada/projects/platform/packages/service-017-email-template-renderer';
/** The parts of it that have room in 560 px. */
const seen = ['platform', 'packages', 'service-017-email-template-renderer'];

const wide = (width: number) => (element: HTMLElement | null) => {
  if (element) element.style.width = `${String(width)}px`;
};

function Folder({
  start = '/home/ada/notes',
  width = 560,
  change,
  type,
}: {
  start?: string;
  width?: number;
  change?: (path: string) => void;
  type?: (text: string) => void;
}): ReactElement {
  const [path, setPath] = useState(start);
  return (
    <div ref={wide(width)}>
      <PathField
        label="Folder"
        value={path}
        placeholder="Name or path"
        onValueChange={(next) => {
          change?.(next);
          setPath(next);
        }}
        onTextChange={type}
      />
    </div>
  );
}

const nothing = (): void => undefined;
const input = () => page.getByRole('textbox', { name: 'Folder' });
const names = (): (string | null)[] =>
  [...document.querySelectorAll('.nd-path-press')].map((part) => part.textContent);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 400);
});
afterEach(() => document.documentElement.removeAttribute('dir'));

test('a press on a part goes to its folder, and the focus goes to the words', async () => {
  const change = vi.fn<(path: string) => void>();
  await render(<Folder change={change} />);
  expect(names()).toEqual(['/', 'home', 'ada', 'notes']);
  await expect.element(page.getByRole('button', { name: 'notes' })).toHaveAttribute('aria-current', 'true');
  await page.getByRole('button', { name: 'home' }).click();
  expect(change.mock.calls).toEqual([['/home']]);
  expect(names()).toEqual(['/', 'home']);
  await expect.element(input()).toHaveFocus();
});

test('letters are a name in the folder, and a complete path takes the place of the parts', async () => {
  const change = vi.fn<(path: string) => void>();
  const type = vi.fn<(text: string) => void>();
  await render(<Folder change={change} type={type} />);
  await userEvent.type(input(), 'ne');
  expect(type.mock.calls).toEqual([['n'], ['ne']]);
  expect(names()).toHaveLength(4);
  await userEvent.keyboard('{Enter}');
  expect(change.mock.lastCall).toEqual(['/home/ada/notes/ne']);
  expect(type.mock.lastCall).toEqual(['']);
  await expect.element(input()).toHaveValue('');
  await input().fill('/srv/data');
  expect(names()).toEqual([]);
  await page.getByRole('button', { name: 'Open' }).click();
  expect(change.mock.lastCall).toEqual(['/srv/data']);
  await expect.element(input()).toHaveFocus();
  expect(names()).toEqual(['/', 'srv', 'data']);
  await userEvent.keyboard('{Backspace}');
  expect(names()).toEqual(['/', 'srv']);
  await userEvent.type(input(), 'x{Escape}');
  await expect.element(input()).toHaveValue('');
});

test('Backspace that stays down takes away the words, and does not leave the folder', async () => {
  const change = vi.fn<(path: string) => void>();
  await render(<Folder change={change} />);
  await userEvent.type(input(), 'abc');
  await userEvent.keyboard('{Backspace>8/}');
  await expect.element(input()).toHaveValue('');
  expect(change).not.toHaveBeenCalled();
  await userEvent.keyboard('{Backspace}');
  expect(change.mock.calls).toEqual([['/home/ada']]);
});

test('the words stay when the application refuses the path, and go away with a new path', async () => {
  const change = vi.fn<(path: string) => void>();
  const type = vi.fn<(text: string) => void>();
  const field = (value: string): ReactElement => (
    <Field label="Where" error="This folder does not exist.">
      <PathField label="Folder" value={value} onValueChange={change} onTextChange={type} />
    </Field>
  );
  const screen = await render(field('/home/ada'));
  const words = page.getByRole('textbox');
  await userEvent.type(words, '../x{Enter}');
  expect(change.mock.calls).toEqual([['/home/x']]);
  await expect.element(words).toHaveValue('../x');
  await expect.element(words).toHaveAccessibleDescription('This folder does not exist.');
  expect(type.mock.lastCall).toEqual(['../x']);
  await screen.rerender(field('/home/x'));
  await expect.element(words).toHaveValue('');
  expect(type.mock.lastCall).toEqual(['']);
  expect(type).toHaveBeenCalledTimes(5);
});

test('the parts are one stop, and the arrow keys go between them and the words', async () => {
  await render(<Folder />);
  await userEvent.tab();
  await expect.element(page.getByRole('button', { name: 'notes' })).toHaveFocus();
  await userEvent.keyboard('{ArrowLeft}');
  await expect.element(page.getByRole('button', { name: 'ada' })).toHaveFocus();
  await userEvent.keyboard('{Home}');
  await expect.element(page.getByRole('button', { name: '/' })).toHaveFocus();
  await userEvent.keyboard('{End}{ArrowRight}');
  await expect.element(input()).toHaveFocus();
  await userEvent.keyboard('{ArrowLeft}');
  await expect.element(page.getByRole('button', { name: 'notes' })).toHaveFocus();
});

test('parts without room are in a menu, and nothing goes out of the field', async () => {
  const change = vi.fn<(path: string) => void>();
  const screen = await render(<Folder start={long} change={change} />);
  const field = document.querySelector<HTMLElement>('.nd-path');
  // The page gives the field its width after the first picture.
  await expect.poll(names).toEqual(seen);
  expect(field?.scrollWidth).toBeLessThanOrEqual(field?.clientWidth ?? 0);
  await page.getByRole('button', { name: 'Start of the path' }).click();
  expect(
    page
      .getByRole('menuitem')
      .elements()
      .map((item) => item.textContent),
  ).toEqual(['/', 'home', 'ada', 'projects']);
  await page.getByRole('menuitem', { name: 'projects' }).click();
  expect(change.mock.calls).toEqual([['/home/ada/projects']]);
  expect(names()).toEqual(['/', 'home', 'ada', 'projects']);
  await screen.rerender(<Folder start={long} width={240} />);
  await expect.poll(() => names().at(0)).not.toBe('/');
  expect(names().at(-1)).toBe('projects');
});

test('a field that comes into view later also finds the parts without room', async () => {
  const screen = await render(
    <div hidden>
      <Folder start={long} />
    </div>,
  );
  expect(names()).toHaveLength(7);
  await screen.rerender(
    <div>
      <Folder start={long} />
    </div>,
  );
  await expect.poll(names).toEqual(seen);
});

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('has no fault, 36 px, and goes from left to right: %s %s', async (look, scheme) => {
  setLook(look, scheme);
  document.documentElement.dir = 'rtl';
  await render(<Folder start={long} />);
  await expectNoFaults();
  expect(document.querySelector('.nd-path')?.getBoundingClientRect().height).toBe(36);
  const [first, second] = [...document.querySelectorAll('.nd-path-press')].map(
    (part) => part.getBoundingClientRect().left,
  );
  expect(first).toBeLessThan(second ?? 0);
});

test.runIf(navigator.userAgent.includes('Chrome'))('a finger has 44 px', async () => {
  await finger(true);
  onTestFinished(() => finger(false));
  await render(<Folder />);
  expect(document.querySelector('.nd-path')?.getBoundingClientRect().height).toBe(44);
});

test('a press on the chosen part gives the path to correct or to copy, and the parts come back', async () => {
  const change = vi.fn<(path: string) => void>();
  await render(
    <>
      <Folder change={change} />
      <button type="button">Next</button>
    </>,
  );
  const words = input();
  const chosen = (): string => {
    const field = words.element();
    if (!(field instanceof HTMLInputElement)) throw new Error('No input');
    return field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0);
  };
  await page.getByRole('button', { name: 'notes' }).click();
  await expect.element(words).toHaveFocus();
  expect(chosen()).toBe('/home/ada/notes');
  expect(names()).toEqual([]);
  await page.getByRole('button', { name: 'Next' }).click();
  expect(names()).toEqual(['/', 'home', 'ada', 'notes']);
  await expect.element(words).toHaveValue('');
  page.getByRole('button', { name: 'notes' }).element().focus();
  await userEvent.keyboard('{Enter}');
  expect(chosen()).toBe('/home/ada/notes');
  await userEvent.keyboard('{Escape}');
  expect(names()).toHaveLength(4);
  await page.getByRole('button', { name: 'notes' }).click();
  await userEvent.keyboard('{End}2{Enter}');
  expect(change.mock.calls).toEqual([['/home/ada/notes2']]);
  expect(names().at(-1)).toBe('notes2');
});

function Controlled(): ReactElement {
  const [path, setPath] = useState('/home/ada');
  const [text, setText] = useState('no');
  return (
    <>
      <PathField label="Folder" value={path} onValueChange={setPath} text={text} onTextChange={setText} />
      <button type="button" onClick={() => setText('')}>
        Clear
      </button>
      <button type="button" onClick={() => setPath('/home')}>
        Up
      </button>
    </>
  );
}

test('the application sets and clears the words, and they go away with a new path', async () => {
  await render(<Controlled />);
  await expect.element(input()).toHaveValue('no');
  await userEvent.type(input(), 'tes');
  await expect.element(input()).toHaveValue('notes');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect.element(input()).toHaveValue('');
  await userEvent.type(input(), 'x');
  await page.getByRole('button', { name: 'Up' }).click();
  await expect.element(input()).toHaveValue('');
});

const faulty = (error?: string): ReactElement => (
  <PathField label="Folder" value="/home" onValueChange={() => undefined} error={error} />
);
test('an `error` says why, and marks the field without a new input', async () => {
  const screen = await render(faulty());
  await userEvent.type(input(), 'x');
  await screen.rerender(faulty('This folder does not exist.'));
  await expect.element(input()).toHaveAttribute('aria-invalid', 'true');
  await expect.element(input()).toHaveAccessibleDescription('This folder does not exist.');
  await expect.element(input()).toHaveFocus();
  await expect.element(input()).toHaveValue('x');
  await expect.element(page.getByRole('alert')).toBeVisible();
  await expectNoFaults();
  await screen.rerender(faulty());
  await expect.element(input()).not.toHaveAttribute('aria-invalid');
});

test.runIf(navigator.userAgent.includes('Chrome')).each([318, 288])(
  'in %i px with large letters on a phone, the chosen part keeps its room, and no letters lie on others',
  async (width) => {
    await finger(true);
    document.documentElement.style.fontSize = '200%';
    onTestFinished(async () => {
      document.documentElement.style.fontSize = '';
      await finger(false);
    });
    await render(<Folder start="/home/ada/projects" width={width} />);
    await expect.poll(names).toEqual(['projects']);
    await expect.element(page.getByRole('button', { name: 'Start of the path' })).toBeVisible();
    await expect.element(input()).not.toHaveAttribute('placeholder');
    const [part, field, words] = ['.nd-path-press', '.nd-path', '.nd-path-input'].map((name) =>
      document.querySelector(name)?.getBoundingClientRect(),
    );
    if (!part || !field || !words) throw new Error('No field');
    expect(part.width).toBeGreaterThanOrEqual(88);
    expect(part.right).toBeLessThanOrEqual(words.left + 1);
    expect(words.right).toBeLessThanOrEqual(field.right);
  },
);

const refuses = (error?: string): ReactElement => (
  <>
    <PathField label="Folder" value="/home/ada" onValueChange={nothing} error={error} />
    <button type="button">Next</button>
  </>
);

test('a press outside brings the parts back from a typed path, but not from one that was refused', async () => {
  const nextTo = page.getByRole('button', { name: 'Next' });
  const screen = await render(refuses());
  await userEvent.type(input(), '/tmp/x');
  expect(names()).toEqual([]);
  // The press on "Open" is not outside.
  await page.getByRole('button', { name: 'Open' }).click();
  await expect.element(input()).toHaveFocus();
  await expect.element(input()).toHaveValue('/tmp/x');
  await nextTo.click();
  await expect.element(input()).toHaveValue('');
  expect(names()).toEqual(['/', 'home', 'ada']);
  // A name in the folder hides nothing, so it stays.
  await userEvent.type(input(), 'notes');
  await nextTo.click();
  await expect.element(input()).toHaveValue('notes');
  await input().fill('/tmp/x');
  await screen.rerender(refuses('This folder does not exist.'));
  await nextTo.click();
  await expect.element(input()).toHaveValue('/tmp/x');
});
