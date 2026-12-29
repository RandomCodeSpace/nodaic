import { BackProvider, Button, Field } from '@nodaic/ui';
import { createRef, type FormEvent, type ReactElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Calendar,
  DatePicker,
  DateRangePicker,
  TimeInput,
  defaultShortcuts,
  type DateRange,
  type IsoDate,
} from '../src/index.ts';
import { parts, today } from './examples.tsx';
import { expectNoFaults, setLook } from './setup.ts';

afterEach(async () => {
  await page.viewport(1000, 700);
  document.documentElement.removeAttribute('dir');
});

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}

/** The day that has the focus. The names of the days are not the same in each browser. */
function focused(): string | undefined {
  return document.activeElement?.closest('td')?.dataset['day'];
}

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  test.each(Object.entries(parts))('%s has no accessibility fault', async (_, part) => {
    setLook(look, scheme);
    await render(part);
    await expectNoFaults();
  });

  test('the open calendar has no accessibility fault', async () => {
    setLook(look, scheme);
    const screen = await render(parts['DateRangePicker'] ?? null);
    await screen.getByRole('button', { name: 'Open calendar' }).click();
    await expect.element(screen.getByRole('dialog', { name: 'Calendar' })).toBeVisible();
    await expectNoFaults();
  });
});

describe('Calendar', () => {
  test('the keys move the day, and Enter selects it', async () => {
    const change = vi.fn<(day: string) => void>();
    await render(<Calendar defaultValue="2026-12-30" today={today} locale="en-GB" onValueChange={change} />);
    find('.nd-day-on button').focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(focused).toBe('2027-01-06');
    await userEvent.keyboard('{Home}');
    await expect.poll(focused).toBe('2027-01-04');
    await userEvent.keyboard('{PageUp}');
    await expect.poll(focused).toBe('2026-12-04');
    await userEvent.keyboard('{Enter}');
    expect(change).toHaveBeenCalledExactlyOnceWith('2026-12-04');
  });

  test('the left arrow is the next day from right to left', async () => {
    document.documentElement.dir = 'rtl';
    await render(<Calendar defaultValue="2026-12-16" locale="ar-EG" today={today} />);
    expect(find('thead th').getAttribute('aria-label')).toBe('السبت');
    find('.nd-day-on button').focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.poll(focused).toBe('2026-12-17');
  });

  test('a day that is not possible gives no value', async () => {
    const change = vi.fn<(day: string) => void>();
    const screen = await render(
      <Calendar
        defaultValue="2026-12-16"
        min="2026-12-10"
        max="2026-12-20"
        unavailable={(day) => day === '2026-12-15'}
        onValueChange={change}
        locale="en-GB"
      />,
    );
    await expect.element(screen.getByRole('button', { name: /\b15 December/ })).toBeDisabled();
    await expect.element(screen.getByRole('button', { name: /\b9 December/ })).toBeDisabled();
    await expect
      .element(screen.getByRole('button', { name: 'Next month' }))
      .toHaveAttribute('aria-disabled', 'true');
    await screen.getByRole('button', { name: /\b20 December/ }).click();
    expect(change).toHaveBeenCalledExactlyOnceWith('2026-12-20');
  });

  test('follows the value of the application', async () => {
    const screen = await render(<Calendar value="2026-12-16" />);
    await screen.getByRole('button', { name: 'Previous month' }).click();
    await expect.element(screen.getByText('November 2026')).toBeVisible();
    await screen.rerender(<Calendar value="2027-03-01" />);
    await expect.element(screen.getByText('March 2027')).toBeVisible();
  });
});

const calendar = (): Element | null => document.querySelector('[data-nd-popup="popover"]');

describe('DatePicker', () => {
  test('Back closes the calendar', async () => {
    const screen = await render(
      <BackProvider always>
        <Field label="Start">
          <DatePicker locale="en-GB" defaultValue="2026-03-09" />
        </Field>
      </BackProvider>,
    );
    await screen.getByRole('button', { name: 'Open calendar' }).click();
    await expect.poll(calendar).not.toBeNull();
    await expect.poll(() => JSON.stringify(history.state)).toContain('ndPopups');
    history.back();
    await expect.poll(calendar).toBeNull();
  });

  test('the user types a date in the form of the locale', async () => {
    const change = vi.fn<(day: string | null) => void>();
    const screen = await render(
      <Field label="Day" hint="A working day">
        <DatePicker locale="de" onValueChange={change} />
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: 'Day' });
    await expect.element(input).toHaveAttribute('placeholder', 'DD.MM.YYYY');
    await input.fill('9.3.2026');
    await userEvent.tab();
    expect(change).toHaveBeenCalledExactlyOnceWith('2026-03-09');
    await expect.element(input).toHaveValue('09.03.2026');
    await input.fill('');
    await userEvent.tab();
    expect(change).toHaveBeenLastCalledWith(null);
  });

  test('says why a text is not a possible date, and keeps the text', async () => {
    const change = vi.fn<(day: string | null) => void>();
    const screen = await render(
      <Field label="Day" hint="A working day">
        <DatePicker locale="en-GB" max="2026-12-31" onValueChange={change} />
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: 'Day' });
    await input.fill('31/02/2026');
    await userEvent.tab();
    await expect.element(input).toHaveAccessibleDescription('Write the date as DD/MM/YYYY. A working day');
    await expect.element(input).toHaveAttribute('aria-invalid', 'true');
    await expect.element(input).toHaveValue('31/02/2026');
    await input.fill('01/01/2027');
    await userEvent.tab();
    await expect.element(screen.getByRole('alert')).toBeVisible();
    expect(change).not.toHaveBeenCalled();
    await input.fill('01/01/2026');
    await userEvent.tab();
    await expect.element(input).not.toHaveAttribute('aria-invalid');
    expect(change).toHaveBeenCalledExactlyOnceWith('2026-01-01');
  });

  test('the calendar opens at the value, gives a day and returns the focus', async () => {
    const screen = await render(
      <Field label="Day">
        <DatePicker locale="en-GB" defaultValue="2026-03-09" />
      </Field>,
    );
    const button = screen.getByRole('button', { name: 'Open calendar' });
    await button.click();
    await expect.poll(focused).toBe('2026-03-09');
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await expect.element(screen.getByRole('textbox')).toHaveValue('10/03/2026');
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
  });

  test('a form gets the ISO date, also after Enter, and can reset it', async () => {
    const target = createRef<HTMLFormElement>();
    const sent = vi.fn<(day: unknown) => void>();
    const send = (event: FormEvent<HTMLFormElement>): void => {
      event.preventDefault();
      sent(new FormData(event.currentTarget).get('day'));
    };
    const screen = await render(
      <form ref={target} onSubmit={send}>
        <DatePicker aria-label="Day" name="day" locale="de" defaultValue="2026-12-29" />
        <Button type="submit">Send</Button>
      </form>,
    );
    const input = screen.getByRole('textbox');
    await input.fill('1.2.2026');
    await userEvent.keyboard('{Enter}');
    expect(sent).toHaveBeenCalledExactlyOnceWith('2026-02-01');
    await input.fill('no date');
    await screen.getByRole('button', { name: 'Send' }).click();
    expect(sent).toHaveBeenCalledTimes(1);
    // Not with a press: the message of Firefox about the field can take the press.
    target.current?.reset();
    await expect.element(input).toHaveValue('29.12.2026');
  });

  test('gives its field to a ref', async () => {
    const target = createRef<HTMLInputElement>();
    await render(<DatePicker aria-label="Day" ref={target} />);
    expect(target.current).toBeInstanceOf(HTMLInputElement);
  });
});

describe('DateRangePicker', () => {
  const range = { label: 'Days', locale: 'en-GB', today } as const;

  test('two presses in the calendar make a range, in each order', async () => {
    const change = vi.fn<(range: DateRange | null) => void>();
    const screen = await render(<DateRangePicker {...range} onValueChange={change} />);
    await screen.getByRole('button', { name: 'Open calendar' }).click();
    await screen.getByRole('button', { name: /\b17 December/ }).click();
    expect(change).not.toHaveBeenCalled();
    await screen.getByRole('button', { name: /\b8 December/ }).click();
    expect(change).toHaveBeenCalledExactlyOnceWith({ start: '2026-12-08', end: '2026-12-17' });
    await expect.element(screen.getByRole('textbox', { name: 'Start' })).toHaveValue('08/12/2026');
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  });

  test('half a range is not a value', async () => {
    const value: DateRange = { start: '2026-12-01', end: '2026-12-02' };
    const change = vi.fn<(range: DateRange | null) => void>();
    const screen = await render(<DateRangePicker {...range} defaultValue={value} onValueChange={change} />);
    await screen.getByRole('button', { name: 'Open calendar' }).click();
    await screen.getByRole('button', { name: /\b17 December/ }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('textbox', { name: 'Start' })).toHaveValue('01/12/2026');
    await expect.element(screen.getByRole('textbox', { name: 'End' })).toHaveValue('02/12/2026');
    expect(change).not.toHaveBeenCalled();
  });

  test('a shortcut gives a range inside the limits', async () => {
    const change = vi.fn<(range: DateRange | null) => void>();
    const screen = await render(
      <DateRangePicker {...range} min="2026-12-25" shortcuts={defaultShortcuts} onValueChange={change} />,
    );
    await screen.getByRole('button', { name: 'Open calendar' }).click();
    await expect.element(screen.getByRole('button', { name: 'Last month' })).toBeDisabled();
    await screen.getByRole('button', { name: 'Last 7 days' }).click();
    expect(change).toHaveBeenCalledExactlyOnceWith({ start: '2026-12-25', end: today });
  });

  test('typed dates must have the correct order', async () => {
    const change = vi.fn<(range: DateRange | null) => void>();
    const screen = await render(<DateRangePicker {...range} onValueChange={change} />);
    const end = screen.getByRole('textbox', { name: 'End' });
    await screen.getByRole('textbox', { name: 'Start' }).fill('10/12/2026');
    await end.fill('9/12/2026');
    await userEvent.tab();
    await expect.element(end).toHaveAccessibleDescription('The end is before the start.');
    expect(change).not.toHaveBeenCalled();
    await end.fill('11/12/2026');
    await userEvent.tab();
    expect(change).toHaveBeenCalledExactlyOnceWith({ start: '2026-12-10', end: '2026-12-11' });
  });

  test.each([
    ['320 px', 320, '16px'],
    ['200% text', 640, '32px'],
  ])('the calendar fits in a window with %s', async (_, width, size) => {
    await page.viewport(width, 700);
    document.documentElement.style.fontSize = size;
    const screen = await render(<DateRangePicker {...range} shortcuts={defaultShortcuts} />);
    await screen.getByRole('button', { name: 'Open calendar' }).click();
    await expect.element(screen.getByRole('dialog')).toBeVisible();
    const box = find('[role=dialog]').getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(width);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    document.documentElement.removeAttribute('style');
  });
});

test('TimeInput gives the time with 24 hours', async () => {
  const change = vi.fn<(time: string | null) => void>();
  const screen = await render(<TimeInput aria-label="Time" onValueChange={change} />);
  await screen.getByLabelText('Time').fill('16:30');
  expect(change).toHaveBeenLastCalledWith('16:30');
  await screen.getByLabelText('Time').fill('');
  expect(change).toHaveBeenLastCalledWith(null);
});

function form(): HTMLFormElement {
  const element = document.querySelector('form');
  if (!element) throw new Error('No form');
  return element;
}

function valueOf(name: string): unknown {
  return new FormData(form()).get(name);
}

function Valued({ day }: { day: IsoDate }): ReactElement {
  return (
    <>
      <DatePicker aria-label="Day" locale="en-GB" value={day} />
      <DateRangePicker label="Days" locale="en-GB" value={{ start: day, end: '2026-12-31' }} />
    </>
  );
}

function Fixed({ readOnly }: { readOnly: boolean }): ReactElement {
  return (
    <>
      <DatePicker aria-label="Day" readOnly={readOnly} defaultValue={today} />
      <DateRangePicker label="Days" readOnly={readOnly} defaultValue={{ start: today, end: today }} />
      <TimeInput aria-label="Time" readOnly={readOnly} defaultValue="16:30" />
    </>
  );
}

describe('in a form', () => {
  const range = { label: 'Days', locale: 'en-GB', today, startName: 'start', endName: 'end' } as const;

  test('the value and the validity follow the text before the user leaves the field', async () => {
    const screen = await render(
      <form>
        <DatePicker aria-label="Day" name="day" max="2026-12-31" defaultValue="2026-02-01" required />
      </form>,
    );
    const input = screen.getByRole('textbox');
    await input.fill('2026-02-29');
    expect([valueOf('day'), form().checkValidity()]).toEqual(['', false]);
    await input.fill('2027-01-01');
    expect([valueOf('day'), form().checkValidity()]).toEqual(['', false]);
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
    await input.fill('2026-02-28');
    expect([valueOf('day'), form().checkValidity()]).toEqual(['2026-02-28', true]);
    await input.fill('  ');
    expect([valueOf('day'), form().checkValidity()]).toEqual(['', false]);
  });

  test('a range follows its texts too', async () => {
    const screen = await render(
      <form>
        <DateRangePicker {...range} defaultValue={{ start: '2026-02-01', end: '2026-02-03' }} />
      </form>,
    );
    const end = screen.getByRole('textbox', { name: 'End' });
    await end.fill('2026-02-29');
    expect([valueOf('start'), valueOf('end'), form().checkValidity()]).toEqual(['2026-02-01', '', false]);
    await end.fill('2026-01-01');
    expect(form().checkValidity()).toBe(false);
    await end.fill('2026-02-04');
    expect([valueOf('end'), form().checkValidity()]).toEqual(['2026-02-04', true]);
  });

  test('half a range is not valid, and a range that is empty is', async () => {
    const screen = await render(
      <form>
        <DateRangePicker {...range} />
      </form>,
    );
    expect(form().checkValidity()).toBe(true);
    const start = screen.getByRole('textbox', { name: 'Start' });
    await start.fill('01/12/2026');
    expect(form().checkValidity()).toBe(false);
    await userEvent.tab();
    expect(form().checkValidity()).toBe(false);
    await screen.getByRole('textbox', { name: 'End' }).fill('02/12/2026');
    expect(form().checkValidity()).toBe(true);
    await start.fill('');
    expect(form().checkValidity()).toBe(false);
  });

  test('the fields outside of the form give their values and follow its reset', async () => {
    const own = { form: 'far' };
    const days: DateRange = { start: '2026-12-01', end: '2026-12-02' };
    const screen = await render(
      <>
        <DatePicker {...own} aria-label="Day" name="day" locale="en-GB" defaultValue={today} />
        <DateRangePicker {...range} {...own} defaultValue={days} />
        <TimeInput {...own} aria-label="Time" name="time" defaultValue="16:30" />
        <form id="far" />
      </>,
    );
    const values = { day: today, ...days, time: '16:30' };
    const all = (): unknown => Object.fromEntries(new FormData(form()));
    expect(all()).toEqual(values);
    const day = screen.getByRole('textbox', { name: 'Day' });
    await day.fill('01/01/2026');
    await userEvent.tab();
    expect(all()).toEqual({ ...values, day: '2026-01-01' });
    form().addEventListener('reset', (event) => event.preventDefault(), { once: true });
    form().reset();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await expect.element(day).toHaveValue('01/01/2026');
    form().reset();
    await expect.element(day).toHaveValue('29/12/2026');
  });
});

test('a new value of the application replaces what the user typed', async () => {
  const screen = await render(<Valued day="2026-12-01" />);
  const [day, start, end] = ['Day', 'Start', 'End'].map((name) =>
    screen.getByRole('textbox', { name, exact: true }),
  );
  if (!day || !start || !end) throw new Error('No fields');
  await day.fill('no date');
  await end.fill('');
  await userEvent.tab();
  // The same value in a new object does not remove it.
  await screen.rerender(<Valued day="2026-12-01" />);
  await expect.element(day).toHaveValue('no date');
  await expect.element(end).toHaveValue('');
  await screen.rerender(<Valued day="2026-12-05" />);
  await expect.element(day).toHaveValue('05/12/2026');
  await expect.element(start).toHaveValue('05/12/2026');
  await expect.element(end).toHaveValue('31/12/2026');
  await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
});

test('a shortcut has the rule of the calendar', async () => {
  const change = vi.fn<(range: DateRange | null) => void>();
  const screen = await render(
    <DateRangePicker
      label="Days"
      today={today}
      // The day of today, and a day in the last seven days.
      unavailable={(day) => day === today || day === '2026-12-26'}
      shortcuts={[
        ...defaultShortcuts,
        { label: 'Before', range: () => ({ start: '2026-12-25', end: '2026-12-28' }) },
      ]}
      onValueChange={change}
    />,
  );
  await screen.getByRole('button', { name: 'Open calendar' }).click();
  await expect.element(screen.getByRole('button', { name: 'Today', exact: true })).toBeDisabled();
  await expect.element(screen.getByRole('button', { name: 'Last 7 days' })).toBeDisabled();
  // Only the start and the end must be available.
  await screen.getByRole('button', { name: 'Before' }).click();
  expect(change).toHaveBeenCalledExactlyOnceWith({ start: '2026-12-25', end: '2026-12-28' });
});

test('the user cannot change a field that is read-only', async () => {
  const screen = await render(<Fixed readOnly />);
  for (const button of screen.getByRole('button', { name: 'Open calendar' }).all())
    await expect.element(button).toBeDisabled();
  for (const name of ['Day', 'Start', 'End']) {
    const input = screen.getByRole('textbox', { name, exact: true });
    await expect.element(input).toHaveAttribute('readonly');
    await input.click();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  }
  await expect.element(screen.getByLabelText('Time')).toHaveAttribute('readonly');
  await expectNoFaults();
  // Also if the calendar is open when the field becomes read-only.
  await screen.rerender(<Fixed readOnly={false} />);
  await screen.getByRole('button', { name: 'Open calendar' }).first().click();
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  await screen.rerender(<Fixed readOnly />);
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
});

test('bad dates from a server leave the fields empty and the calendar usable', async () => {
  const screen = await render(
    <form>
      <DatePicker
        aria-label="Day"
        name="day"
        today={today}
        value="2026-02-29"
        min="2026-12-31"
        max="2026-01-01"
      />
      <DateRangePicker
        label="Days"
        startName="start"
        endName="end"
        value={{ start: today, end: '2026-01-01' }}
      />
    </form>,
  );
  for (const name of ['Day', 'Start', 'End'])
    await expect.element(screen.getByRole('textbox', { name })).toHaveValue('');
  expect(Object.fromEntries(new FormData(form()))).toEqual({ day: '', start: '', end: '' });
  await screen.getByRole('button', { name: 'Open calendar' }).first().click();
  await expect.element(screen.getByRole('grid', { name: 'December 2026' })).toBeVisible();
  expect(find('[data-day="2026-12-29"] button').getAttribute('aria-disabled')).not.toBe('true');
  expect(document.body.textContent).not.toContain('Invalid Date');
});

test('a wrong range from a shortcut is disabled', async () => {
  const screen = await render(
    <DateRangePicker
      today={today}
      label="Dates"
      shortcuts={[
        { label: 'Wrong order', range: () => ({ start: today, end: '2026-01-01' }) },
        { label: 'Wrong date', range: () => ({ start: '2026-02-29', end: today }) },
      ]}
    />,
  );
  await screen.getByRole('button', { name: 'Open calendar' }).click();
  for (const name of ['Wrong order', 'Wrong date'])
    await expect.element(screen.getByRole('button', { name })).toBeDisabled();
});

test('a long label in a right to left field fits at 320 px', async () => {
  await page.viewport(320, 700);
  const screen = await render(
    <div dir="rtl">
      <DateRangePicker label={'A'.repeat(200)} today={today} />
      <Calendar today={today} />
    </div>,
  );
  await screen.getByRole('button', { name: 'Open calendar' }).click();
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
});

test('standalone inputs have a name and a Field keeps its own label', async () => {
  const screen = await render(
    <>
      <DatePicker />
      <TimeInput />
      <Field label="Delivery">
        <TimeInput />
      </Field>
    </>,
  );
  await expect.element(screen.getByRole('textbox', { name: 'Date' })).toBeVisible();
  await expect.element(screen.getByLabelText('Time')).toBeVisible();
  await expect.element(screen.getByLabelText('Delivery')).toHaveAccessibleName('Delivery');
  await expectNoFaults();
});
