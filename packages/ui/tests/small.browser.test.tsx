import './rooms.css';
import { useState, type ReactElement } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Checkbox,
  CheckboxGroup,
  Count,
  Fold,
  IconButton,
  CloseIcon,
  RadioGroup,
  Select,
  ShowMore,
  Switch,
  Tile,
} from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

describe('a second line of a choice', () => {
  test.each([
    [
      'checkbox',
      <Checkbox key="" help="Each night at 2">
        Back up
      </Checkbox>,
    ],
    [
      'switch',
      <Switch key="" help="Each night at 2">
        Back up
      </Switch>,
    ],
  ] as const)('is the description of a %s, and not its name', async (role, part) => {
    await render(part);
    const input = page.getByRole(role);
    await expect.element(input).toHaveAccessibleName('Back up');
    await expect.element(input).toHaveAccessibleDescription('Each night at 2');
    await page.getByText('Each night at 2').click();
    await expect.element(input).toBeChecked();
    await expectNoFaults();
  });

  test('works in a group of radio buttons, and Enter confirms the choice', async () => {
    const confirm = vi.fn<(value: 'day' | 'week') => void>();
    await render(
      <RadioGroup
        aria-label="How often"
        variant="rows"
        defaultValue="day"
        onConfirm={confirm}
        options={[
          { value: 'day', label: 'Each day', help: 'At 2 in the night' },
          { value: 'week', label: 'Each week', detail: 'Mon' },
        ]}
      />,
    );
    const day = page.getByRole('radio', { name: 'Each day' });
    await expect.element(day).toHaveAccessibleDescription('At 2 in the night');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(confirm).toHaveBeenCalledExactlyOnceWith('week');
    await expectNoFaults();
  });
});

test('CheckboxGroup keeps the order of its options', async () => {
  const change = vi.fn<(values: string[]) => void>();
  await render(
    <CheckboxGroup
      label="Parts"
      defaultValue={['c']}
      onValueChange={change}
      options={['a', 'b', 'c'].map((value) => ({ value, label: value }))}
    />,
  );
  await page.getByRole('checkbox', { name: 'a' }).click();
  expect(change).toHaveBeenLastCalledWith(['a', 'c']);
  await page.getByRole('checkbox', { name: 'c' }).click();
  expect(change).toHaveBeenLastCalledWith(['a']);
  await expect.element(page.getByRole('group', { name: 'Parts' })).toBeVisible();
});

test('a hidden option is not in the list, but can be the value', async () => {
  const screen = await render(
    <Select
      aria-label="Plan"
      defaultValue=""
      options={[
        { value: '', label: 'Select a plan', hidden: true },
        { value: 'small', label: 'Small', detail: '5 EUR each month' },
      ]}
    />,
  );
  const select = screen.container.querySelector('select');
  expect(select?.selectedOptions[0]?.textContent).toBe('Select a plan');
  expect(select?.options[0]?.hidden).toBe(true);
  expect(select?.options[1]?.textContent).toBe('Small');
});

test('Fold tells when its content is closed, and then the content is gone', async () => {
  const closed = vi.fn<() => void>();
  function Part(): ReactElement {
    const [open, setOpen] = useState(true);
    return (
      <>
        <Button aria-expanded={open} onClick={() => setOpen(!open)}>
          Details
        </Button>
        <Fold open={open} onClosed={closed}>
          <Button>Inside</Button>
        </Fold>
      </>
    );
  }
  await render(<Part />);
  await page.getByRole('button', { name: 'Details' }).click();
  await expect.element(page.getByText('Inside')).not.toBeInTheDocument();
  expect(closed).toHaveBeenCalledOnce();
  await page.getByRole('button', { name: 'Details' }).click();
  await expect.element(page.getByText('Inside')).toBeVisible();
  expect(closed).toHaveBeenCalledOnce();
});

const longText = (lines: number): ReactElement => (
  <ShowMore label="Show all" height={100}>
    {Array.from({ length: lines }, (_, line) => (
      <p key={line}>Line {line}</p>
    ))}
    <a href="#end">End</a>
  </ShowMore>
);

test('ShowMore cuts only long content, and opens for the focus', async () => {
  const screen = await render(longText(1));
  await expect.element(page.getByRole('button')).not.toBeInTheDocument();
  await screen.rerender(longText(20));
  await expect.element(page.getByRole('button', { name: 'Show all' })).toBeVisible();
  const box = screen.container.querySelector('.nd-more-box');
  expect(box?.getBoundingClientRect().height).toBe(100);
  screen.container.querySelector('a')?.focus();
  await expect.element(page.getByRole('button')).not.toBeInTheDocument();
  expect(box?.getBoundingClientRect().height).toBeGreaterThan(300);
});

test('Tile says that its picture failed, and can load it again', async () => {
  const failed = vi.fn<() => void>();
  const tile = (attempt: number): ReactElement => (
    <Tile src="data:image/png;base64,AAAA" text="N" attempt={attempt} onImageError={failed} />
  );
  const screen = await render(tile(0));
  await expect.poll(() => screen.container.textContent).toBe('N');
  expect(failed).toHaveBeenCalledOnce();
  await screen.rerender(tile(1));
  await expect.poll(() => failed.mock.calls.length).toBe(2);
});

test('a button with a count keeps its size in a row that is as wide as its content', async () => {
  const screen = await render(
    <div className="test-inline">
      <Count count={7} label={false}>
        <IconButton label="Inbox, 7">
          <CloseIcon />
        </IconButton>
      </Count>
    </div>,
  );
  expect(screen.container.querySelector('button')?.getBoundingClientRect().width).toBe(32);
});
