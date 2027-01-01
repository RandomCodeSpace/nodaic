import { useState, type ReactElement } from 'react';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, CircleCrossIcon, Field, InlineForm, Note, TextInput } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const button = (name: string | RegExp) => page.getByRole('button', { name });
const low = (element: HTMLElement | null): void => {
  if (element) element.style.cssText = 'height: 240px; overflow: auto';
};
const looks = [
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const;

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

function Adds(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <div className="scrolls" ref={low}>
      <Button onClick={() => setOpen(true)}>Add a host</Button>
      {open ? (
        <InlineForm
          aria-label="New host"
          onCancel={() => setOpen(false)}
          note="Both are necessary."
          actions={<Button type="submit">Add</Button>}
        >
          {['Address', 'Token', 'Name', 'Group', 'Note'].map((label) => (
            <Field key={label} label={label}>
              <TextInput />
            </Field>
          ))}
        </InlineForm>
      ) : null}
    </div>
  );
}

test('InlineForm takes the focus, keeps its foot in view, and gives the focus back', async () => {
  await render(<Adds />);
  await button('Add a host').click();
  await expect.element(page.getByRole('textbox', { name: 'Address' })).toHaveFocus();
  const box = document.querySelector('.scrolls')?.getBoundingClientRect();
  const foot = document.querySelector('.nd-inline-form-foot')?.getBoundingClientRect();
  expect(foot?.bottom).toBeCloseTo(box?.bottom ?? 0, 0);
  await expectNoFaults();
  await userEvent.keyboard('{Escape}');
  await expect.element(button('Add a host')).toHaveFocus();
});

function AddsInPlace({ around }: { around: boolean }): ReactElement {
  const [open, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  const form = (
    <InlineForm
      aria-label="New host"
      onCancel={close}
      actions={
        <Button type="button" onClick={close}>
          Cancel
        </Button>
      }
    >
      <Field label="Address">
        <TextInput />
      </Field>
    </InlineForm>
  );
  return (
    <div>
      <Button>Before</Button>
      {open ? around ? <div>{form}</div> : form : <Button onClick={() => setOpen(true)}>Add a host</Button>}
      <Button>After</Button>
    </div>
  );
}

test.each([false, true])(
  'the focus goes to the button that takes the place of the form, in an element of its own: %s',
  async (around) => {
    await render(<AddsInPlace around={around} />);
    await button('Add a host').click();
    await expect.element(page.getByRole('textbox', { name: 'Address' })).toHaveFocus();
    await button('Cancel').click();
    await expect.element(button('Add a host')).toHaveFocus();
  },
);

test('Escape takes away a form only if nobody wrote in it', async () => {
  await render(<AddsInPlace around={false} />);
  await button('Add a host').click();
  const field = page.getByRole('textbox', { name: 'Address' });
  await userEvent.type(field, 'x');
  await userEvent.keyboard('{Escape}');
  await expect.element(field).toHaveValue('x');
  await userEvent.keyboard('{Backspace}{Escape}');
  await expect.element(button('Add a host')).toHaveFocus();
});

const emptyList = (action?: ReactElement): ReactElement => (
  <Note form="area" action={action}>
    No host is here yet.
  </Note>
);
const lookOfNote = (): string[] => {
  const own = document.querySelector('.nd-note');
  if (!own) throw new Error('No note');
  const { padding, boxShadow, backgroundColor } = getComputedStyle(own);
  return [padding, boxShadow, backgroundColor];
};

test('a note in the place of a content has the same look without an action', async () => {
  const screen = await render(emptyList(<Button size="small">Add a host</Button>));
  const before = lookOfNote();
  await screen.rerender(emptyList());
  expect(lookOfNote()).toEqual(before);
  await expectNoFaults();
});

describe('a note with an action', () => {
  test.each(looks)('has no fault: %s %s', async (look, scheme) => {
    setLook(look, scheme);
    await render(
      <Note
        form="area"
        role="alert"
        tone="danger"
        icon={<CircleCrossIcon />}
        title="The host does not answer"
        action={<Button size="small">Open accounts</Button>}
      >
        It did not accept the sign-in.
      </Note>,
    );
    await expectNoFaults();
  });

  test.each(['line', 'area'] as const)(
    'has it at the end, and below the words in a narrow place: %s',
    async (form) => {
      const note = (
        <Note
          form={form}
          tone="warning"
          title="There is no backup"
          action={<Button size="small">Open features</Button>}
        >
          A lost disk takes all settings with it.
        </Note>
      );
      await render(note);
      const end = (): number[] =>
        [...all('.nd-note-body'), ...all('.nd-note-action')].map((one) => one.getBoundingClientRect().top);
      expect(end()[1]).toBeLessThan((end()[0] ?? 0) + 30);
      await page.viewport(360, 700);
      const [body, action] = [...all('.nd-note-body'), ...all('.nd-note-action')].map((one) =>
        one.getBoundingClientRect(),
      );
      expect(action?.top).toBeGreaterThanOrEqual(body?.bottom ?? Infinity);
    },
  );
});
