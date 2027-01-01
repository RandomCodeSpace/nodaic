// "Nothing takes the focus" when a page that was hidden shows again: `site/docs/start.md`.
import type { ReactElement } from 'react';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  ChoiceList,
  InlineForm,
  PinIcon,
  Popover,
  Row,
  RowList,
  Rows,
  TextInput,
  Veil,
} from '../src/index.ts';
import { canHide, Kept, pressOnce, takers } from './focus-return.tsx';
import { inside, parts } from './parts.tsx';
import './rows.css';
import { setLook } from './setup.ts';

const nothing = (): void => undefined;

test.runIf(canHide)(
  'no part takes the focus when it shows again',
  async () => {
    setLook('paper', 'light');
    await page.viewport(1300, 700);
    await pressOnce();
    // The application holds this window open, and a window has the focus while it is open.
    const { Reader: _, ...own } = parts;
    const around = Object.entries(inside).map(([name, [part, frame]]) => [name, frame(part)] as const);
    expect(await takers({ ...own, ...Object.fromEntries(around) })).toEqual([]);
  },
  120_000,
);

const rows = ['a', 'b', 'c'].map((id) => ({ id, title: `Row ${id}` }));
/** They take the focus at their start, or after what a person did. */
const used: Record<string, ReactElement> = {
  'the name of a row': (
    <RowList label="Files">
      <Row rename={{ label: 'Name', value: 'plan', open: true, onOpen: nothing, onDone: nothing }}>plan</Row>
    </RowList>
  ),
  'a new name': (
    <ChoiceList
      label="Folders"
      options={[{ value: 'a', label: 'First' }]}
      onTake={nothing}
      newName={{ label: 'New name', onDone: nothing }}
    />
  ),
  'the buttons of a row': (
    <div className="rows-box">
      <Rows
        label="Rows"
        rows={rows}
        onOpen={nothing}
        actions={() => [{ value: 'pin', label: 'Pin', icon: <PinIcon />, inRow: true }]}
        onAction={nothing}
      />
    </div>
  ),
  'words that are not saved': (
    <Popover trigger={<Button>Note</Button>} title="Note">
      <TextInput aria-label="Words" />
    </Popover>
  ),
};

test.runIf(canHide)('no part that a person uses takes the focus when it shows again', async () => {
  await page.viewport(1300, 700);
  await pressOnce();
  const seen: string[] = [];
  const see = (): void => void seen.push(document.activeElement?.tagName ?? '');
  const found = await takers(used, {
    'the name of a row': async () => {
      await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
      see();
    },
    'a new name': async () => {
      await expect.element(page.getByRole('textbox', { name: 'New name' })).toHaveFocus();
      see();
    },
    'the buttons of a row': async () => {
      document.querySelector<HTMLElement>('.nd-items-press')?.focus();
      await userEvent.keyboard('{ArrowDown}{Tab}');
      await expect.element(page.getByRole('button', { name: 'Pin' })).toHaveFocus();
      see();
    },
    'words that are not saved': async () => {
      await page.getByRole('button', { name: 'Note' }).click();
      await userEvent.fill(page.getByRole('textbox', { name: 'Words' }), 'Some words');
      await userEvent.keyboard('{Escape}');
      await expect.poll(() => document.activeElement?.closest('.nd-unsaved')).not.toBeNull();
      see();
    },
  });
  expect(seen).toEqual(['INPUT', 'INPUT', 'BUTTON', 'BUTTON']);
  expect(found).toEqual([]);
});

const withForm = (open: boolean, hidden = false): ReactElement => (
  <Kept hidden={hidden}>
    <Button>Other</Button>
    <Button>Add</Button>
    {open ? (
      <InlineForm actions={<Button>Save</Button>}>
        <TextInput aria-label="Name" />
      </InlineForm>
    ) : null}
  </Kept>
);

test.runIf(canHide)('a form that was hidden still gives the focus back to what opened it', async () => {
  const screen = await render(withForm(false));
  await page.getByRole('button', { name: 'Add' }).click();
  await screen.rerender(withForm(true));
  await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  await screen.rerender(withForm(true, true));
  await screen.rerender(withForm(true));
  await page.getByRole('textbox', { name: 'Name' }).click();
  await screen.rerender(withForm(false));
  await expect.element(page.getByRole('button', { name: 'Add' })).toHaveFocus();
});

const withVeil = (loading: boolean, hidden = false): ReactElement => (
  <Kept hidden={hidden}>
    <Veil loading={loading}>
      <TextInput aria-label="Name" />
    </Veil>
  </Kept>
);

test.runIf(canHide)('new content of a veil that comes while it is hidden takes no focus', async () => {
  const screen = await render(withVeil(false));
  await page.getByRole('textbox', { name: 'Name' }).click();
  await screen.rerender(withVeil(true));
  await screen.rerender(withVeil(true, true));
  await expect.poll(() => document.activeElement).toBe(document.body);
  await screen.rerender(withVeil(false, true));
  await screen.rerender(withVeil(false));
  await new Promise(requestAnimationFrame);
  expect(document.activeElement).toBe(document.body);
});
