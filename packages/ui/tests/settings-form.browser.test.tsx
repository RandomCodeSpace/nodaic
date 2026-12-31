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
