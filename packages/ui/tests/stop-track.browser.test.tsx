import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import { Button, Menu, MenuItem, StopTrack, type StopTrackProps } from '../src/index.ts';
import { movement, wait } from './popups.tsx';
import { expectNoFaults, setLook } from './setup.ts';

const reason = 'This computer is too slow for it.';
const stops = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High', disabled: true, reason },
  { value: 'highest', label: 'Highest, with all checks of the complete project and of each part of it' },
] as const;

function Effort(props: Partial<StopTrackProps<(typeof stops)[number]['value']>>): ReactElement {
  return <StopTrack label="Effort" options={stops} defaultValue="medium" {...(props as object)} />;
}

/** Its action goes away after the press. */
function Track({ after }: { after: string }): ReactElement {
  const [value, setValue] = useState('low');
  return (
    <StopTrack
      label="Effort"
      options={[stops[0], stops[1]]}
      value={value === 'low' ? 'low' : value === 'medium' ? 'medium' : undefined}
      onValueChange={setValue}
      action={value === after ? undefined : { label: 'Default', onClick: () => setValue(after) }}
    />
  );
}

const box = (part: string): DOMRect =>
  document.querySelector(`.nd-stop-track${part}`)?.getBoundingClientRect() ?? new DOMRect();

const places: Record<string, (track: ReactElement) => ReactElement> = {
  'in a page': (track) => track,
  'in a menu': (track) => (
    <Menu trigger={<Button>Open</Button>}>
      <MenuItem>Before</MenuItem>
      {track}
      <MenuItem>After</MenuItem>
    </Menu>
  ),
};

/** Shows the track, and gives the focus to its chosen stop. */
async function show(place: string, track: ReactElement): Promise<void> {
  await render(places[place]?.(track) ?? null);
  if (place === 'in a menu') {
    await page.getByRole('button', { name: 'Open' }).click();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
  } else await userEvent.tab();
}

function radio(place: string, name: string | RegExp) {
  return page.getByRole(place === 'in a menu' ? 'menuitemradio' : 'radio', { name });
}

const item = (name: string) => page.getByRole('menuitem', { name });

/** The name below the track. */
function shown(): string[] {
  return [...document.querySelectorAll<HTMLElement>('.nd-stop-track-name')]
    .filter((name) => getComputedStyle(name).visibility === 'visible')
    .map((name) => name.textContent);
}

/** Why stops are off. */
function lines(): (string | null)[] {
  return [...document.querySelectorAll('.nd-stop-track-reason')].map((line) => line.textContent);
}

const inForm = (): unknown => new FormData(document.querySelector('form') ?? undefined).get('effort');

const height = (): number =>
  document.querySelector('.nd-stop-track')?.getBoundingClientRect().height ?? Number.NaN;

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(400, 700);
  movement('0s');
  // The mouse of an earlier test can be over a stop.
  await userEvent.hover(document.documentElement, { position: { x: 390, y: 690 } });
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
  movement('');
});

describe.each(Object.keys(places))('%s', (place) => {
  test.each([
    ['ltr', '{ArrowRight}', '{ArrowLeft}'],
    ['rtl', '{ArrowLeft}', '{ArrowRight}'],
  ])('the arrow keys go from stop to stop, %s', async (direction, forward, backward) => {
    document.documentElement.dir = direction;
    const change = vi.fn<(value: string) => void>();
    await show(place, <Effort onValueChange={change} />);
    await expect.element(radio(place, 'Medium')).toHaveFocus();
    expect(shown()).toEqual(['Medium']);
    await userEvent.keyboard(backward);
    await expect.element(radio(place, 'Low')).toHaveFocus();
    await expect.element(radio(place, 'Low')).toBeChecked();
    // It has an end, as each line.
    await userEvent.keyboard(backward);
    await expect.element(radio(place, 'Low')).toHaveFocus();
    await userEvent.keyboard(forward + forward);
    // A stop that is off gets the focus and says why, but nobody can choose it.
    await expect.element(radio(place, 'High')).toHaveFocus();
    await expect.element(radio(place, 'High')).toHaveAccessibleDescription(reason);
    await expect.element(radio(place, 'High')).not.toBeChecked();
    expect(shown()).toEqual(['High']);
    await userEvent.keyboard(' ');
    await expect.element(radio(place, 'Medium')).toBeChecked();
    await expectNoFaults();
    await userEvent.keyboard(forward);
    await expect.element(radio(place, /^Highest/)).toBeChecked();
    await userEvent.keyboard('{Home}');
    await expect.element(radio(place, 'Low')).toBeChecked();
    await userEvent.keyboard('{End}');
    await expect.element(radio(place, /^Highest/)).toBeChecked();
    expect(change.mock.calls.map(([value]) => value)).toEqual(['low', 'medium', 'highest', 'low', 'highest']);
    if (place === 'in a menu') await expect.element(page.getByRole('menu')).toBeVisible();
  });

  test('a pointer that does not move names no stop, for example after a tap or below a new menu', async () => {
    await show(place, <Effort />);
    const target = radio(place, 'Low').element().getBoundingClientRect();
    const at = { x: target.left + target.width / 2, y: target.top + target.height / 2 };
    const chosen = shown();
    await cleanup();
    await userEvent.hover(document.documentElement, { position: at });
    await show(place, <Effort />);
    await wait(300);
    expect(shown()).toEqual(chosen);
    // What a browser says when a part comes below the pointer
    radio(place, 'Low')
      .element()
      .dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
    await wait(50);
    expect(shown()).toEqual(chosen);
    await userEvent.hover(radio(place, 'Low'), { position: { x: 3, y: 3 }, force: true });
    await expect.poll(shown).toEqual(['Low']);
  });

  test('a press chooses, and the pointer shows the name of a stop', async () => {
    const change = vi.fn<(value: string) => void>();
    await show(place, <Effort onValueChange={change} />);
    const before = height();
    await userEvent.hover(radio(place, /^Highest/));
    expect(shown()).toEqual([stops[3].label]);
    expect(height()).toBe(before);
    await userEvent.hover(radio(place, 'High'));
    expect(shown()).toEqual(['High']);
    expect(height()).toBe(before);
    await radio(place, 'High').click({ force: true });
    await expect.element(radio(place, 'Medium')).toBeChecked();
    await radio(place, 'Low').click();
    await expect.element(radio(place, 'Low')).toBeChecked();
    expect(change).toHaveBeenCalledExactlyOnceWith('low');
    await userEvent.hover(document.documentElement, { position: { x: 390, y: 690 } });
    await expect.poll(shown).toEqual(['Low']);
    expect(height()).toBe(before);
    if (place === 'in a menu') await expect.element(page.getByRole('menu')).toBeVisible();
  });

  test('can show a name only for the stop at the pointer or the focus', async () => {
    await render(<Effort names="pointed" ends={['Faster', 'Better']} />);
    expect(shown()).toEqual([]);
    await userEvent.hover(radio('in a page', 'Low'));
    expect(shown()).toEqual(['Low']);
    await userEvent.hover(document.documentElement, { position: { x: 390, y: 690 } });
    await expect.poll(shown).toEqual([]);
  });

  test.each([
    ['medium', 'Medium'],
    // No stop is chosen, so the first one that can be chosen takes it.
    ['', 'Low'],
  ])('the chosen stop takes the focus of an action that goes away, after it "%s"', async (after, name) => {
    await show(place, <Track after={after} />);
    await page.getByRole(place === 'in a menu' ? 'menuitem' : 'button', { name: 'Default' }).click();
    await expect.element(radio(place, name)).toHaveFocus();
  });

  test.each(['title', 'always'] as const)(
    'says with `emptyText` that no stop is chosen, with names: %s',
    async (names) => {
      const action = { label: 'Default', 'aria-label': 'Default effort', onClick: vi.fn() };
      const track = (value: 'low' | undefined): ReactElement => (
        <StopTrack
          label="Effort"
          names={names}
          emptyText="Automatic"
          options={[stops[0], stops[1]]}
          value={value}
          onValueChange={vi.fn()}
          action={action}
        />
      );
      const screen = await render(places[place]?.(track(undefined)) ?? null);
      if (place === 'in a menu') await page.getByRole('button', { name: 'Open' }).click();
      expect(shown()).toEqual(['Automatic']);
      const group = page.getByRole(place === 'in a menu' ? 'group' : 'radiogroup', { name: 'Effort' });
      await expect.element(group).toHaveAccessibleDescription('Automatic');
      await expect
        .element(page.getByRole(place === 'in a menu' ? 'menuitem' : 'button', { name: 'Default effort' }))
        .toHaveTextContent('Default');
      const before = height();
      await screen.rerender(places[place]?.(track('low')) ?? null);
      expect(shown()).toEqual(['Low']);
      expect(height()).toBe(before);
      await expectNoFaults();
    },
  );

  test('a long action and long names stay in the track', async () => {
    const long = 'Uninterruptible'.repeat(8);
    const options = [stops[0], { value: 'medium', label: long }] as const;
    await show(
      place,
      <StopTrack
        label="Effort"
        names="title"
        defaultValue="medium"
        options={options}
        action={{ label: long, onClick: vi.fn() }}
      />,
    );
    const own = document.querySelector('.nd-stop-track');
    expect(own?.scrollWidth).toBeLessThanOrEqual(own?.clientWidth ?? 0);
  });

  test('can show the name of the chosen stop as the value at the end of the title line', async () => {
    await show(
      place,
      <Effort names="title" ends={['Faster', 'Better']} action={{ label: 'Default', onClick: vi.fn() }} />,
    );
    expect(shown()).toEqual(['Medium']);
    const ends = [...document.querySelectorAll('.nd-stop-track-end')].map((end) => end.textContent);
    expect(ends).toEqual(['Faster', 'Better']);
    const chosen = document.querySelector('.nd-stop-track-name[data-shown]');
    // It is as wide as the longest name, and its words end at the end of the track.
    expect(chosen?.closest('.nd-stop-track-head')).not.toBeNull();
    expect(box('-value').right).toBeCloseTo(box('-line').right, 0);
    expect(getComputedStyle(document.querySelector('.nd-stop-track-value') ?? document.body).textAlign).toBe(
      'end',
    );
    const before = box('').height;
    await userEvent.hover(radio(place, 'Low'));
    await expect.poll(shown).toEqual(['Low']);
    expect(box('').height).toBe(before);
  });

  test('says all the time why a stop is off, and one time for the same reason', async () => {
    const [low, medium, high] = stops;
    await show(
      place,
      <StopTrack
        label="Effort"
        defaultValue="medium"
        options={[
          low,
          medium,
          high,
          { value: 'highest', label: 'Highest', disabled: true, reason },
          { value: 'all', label: 'All', disabled: true, reason: 'It is not in this plan.' },
          { value: 'none', label: 'None', disabled: true },
        ]}
      />,
    );
    expect(shown()).toEqual(['Medium']);
    expect(lines()).toEqual([`High, Highest: ${reason}`, 'All: It is not in this plan.']);
    for (const name of ['High', 'Highest'])
      await expect.element(radio(place, name)).toHaveAccessibleDescription(reason);
    await expect.element(radio(place, 'All')).toHaveAccessibleDescription('It is not in this plan.');
    await expect.element(radio(place, 'None')).not.toHaveAccessibleDescription();
    await expectNoFaults();
  });

  test('the action is at the end of the title', async () => {
    const run = vi.fn<() => void>();
    await show(place, <Effort action={{ label: 'Default', onClick: run }} />);
    const action = page.getByRole(place === 'in a menu' ? 'menuitem' : 'button', { name: 'Default' });
    const track = document.querySelector('.nd-stop-track-line')?.getBoundingClientRect();
    const { right, bottom } = action.element().getBoundingClientRect();
    // In a menu, the words end there, and not the ground that shows at the pointer.
    const words = document.createRange();
    words.selectNodeContents(action.element());
    const end = place === 'in a menu' ? words.getBoundingClientRect().right : right;
    expect(Math.abs(end - (track?.right ?? 0))).toBeLessThanOrEqual(1);
    expect(bottom).toBeLessThanOrEqual(track?.top ?? 0);
    await action.click();
    expect(run).toHaveBeenCalledOnce();
    await expectNoFaults();
  });

  test.each([
    ['paper', 'light'],
    ['paper', 'dark'],
    ['transit', 'light'],
    ['transit', 'dark'],
  ])('has no accessibility fault, %s %s', async (look, scheme) => {
    setLook(look, scheme);
    await show(place, <Effort />);
    await expectNoFaults();
    // The filled part ends at the chosen stop.
    expect(document.querySelectorAll('.nd-stop-track-stop[data-filled]')).toHaveLength(2);
    expect(document.querySelectorAll('.nd-stop-track-stop[data-chosen]')).toHaveLength(1);
  });
});

describe('in a menu', () => {
  test('the up and down keys leave the track, also from a stop that is off', async () => {
    await show('in a menu', <Effort />);
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(item('After')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowRight}');
    await expect.element(radio('in a menu', 'High')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(item('Before')).toHaveFocus();
    // The way back goes to the chosen stop.
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(radio('in a menu', 'Medium')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
  });

  test('a menu that starts with the track opens at the chosen stop', async () => {
    await render(
      <Menu trigger={<Button>Open</Button>}>
        <Effort action={{ label: 'Default', onClick: () => undefined }} />
        <MenuItem>After</MenuItem>
      </Menu>,
    );
    page.getByRole('button', { name: 'Open' }).element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(radio('in a menu', 'Medium')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(page.getByRole('menuitem', { name: 'Default' })).toHaveFocus();
  });
});

test('the choice stays while the application keeps it, also after quick presses', async () => {
  const ends: (() => void)[] = [];
  const change = vi.fn<(value: string) => Promise<void>>(
    () =>
      new Promise((end) => {
        ends.push(end);
      }),
  );
  const screen = await render(<Effort defaultValue={undefined} value="low" onValueChange={change} />);
  await userEvent.tab();
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(radio('in a page', 'Medium')).toBeChecked();
  await userEvent.keyboard('{End}');
  await expect.element(radio('in a page', /^Highest/)).toBeChecked();
  expect(change.mock.calls.map(([value]) => value)).toEqual(['medium', 'highest']);
  // The answer to the first press changes nothing.
  ends[0]?.();
  await screen.rerender(<Effort defaultValue={undefined} value="medium" onValueChange={change} />);
  await expect.element(radio('in a page', /^Highest/)).toBeChecked();
  // The application did not take the second one.
  ends[1]?.();
  await expect.element(radio('in a page', 'Medium')).toBeChecked();
});

test('a form gets the value, and a reset gives back the first one', async () => {
  await render(
    <form>
      <Effort name="effort" />
      <button type="reset">Reset</button>
    </form>,
  );
  expect(inForm()).toBe('medium');
  await radio('in a page', 'Low').click();
  expect(inForm()).toBe('low');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect.poll(inForm).toBe('medium');
  await expect.element(radio('in a page', 'Medium')).toBeChecked();
});

test('seven stops have room for a finger on a phone', async () => {
  await page.viewport(390, 700);
  await render(
    <Menu defaultOpen trigger={<Button>Open</Button>}>
      <StopTrack
        label="Effort"
        options={Array.from({ length: 7 }, (_, index) => ({
          value: String(index),
          label: `Stop ${String(index)}`,
        }))}
      />
    </Menu>,
  );
  await expect.element(page.getByRole('menu')).toBeVisible();
  // The test has a mouse, so only the width is that of a phone.
  for (const stop of document.querySelectorAll('.nd-stop-track-stop'))
    expect(stop.getBoundingClientRect().width).toBeGreaterThanOrEqual(30);
  const [menu] = document.querySelectorAll('[role=menu]');
  expect(menu?.scrollWidth).toBe(menu?.clientWidth);
});
