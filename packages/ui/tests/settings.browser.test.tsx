import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  AlertIcon,
  Button,
  Field,
  Question,
  Segmented,
  Select,
  Setting,
  SettingGroup,
  TextInput,
  Translation,
  type Answer,
} from '../src/index.ts';
import { finger, small } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

const nothing = (): void => undefined;
const saved: Answer = { kind: 'saved', onUndo: nothing };
const refused: Answer = { kind: 'refused', text: 'Not saved. It is still off.', onRetry: nothing };
const answers: readonly (Answer | null)[] = [
  null,
  { kind: 'saving' },
  saved,
  refused,
  { kind: 'locked', text: 'Your organization turned this off.' },
];
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const heights = (selector: string): number[] =>
  all(selector).map((element) => Math.round(element.getBoundingClientRect().height * 10) / 10);
const button = (name: string | RegExp) => page.getByRole('button', { name });
const said = (): string | undefined => document.querySelector('[role="status"]')?.textContent;
const middle = (element: Element): [number, number] => {
  const { top, bottom, right } = element.getBoundingClientRect();
  return [Math.round((top + bottom) / 2), Math.round(right)];
};
const wide = (width: number) => (element: HTMLElement | null) => {
  if (element) element.style.width = `${String(width)}px`;
};
const tallBox = (element: HTMLElement | null) => {
  if (element) element.style.height = '200px';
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
afterEach(() => document.documentElement.removeAttribute('dir'));

function Settings({ help = 'Copies your files each night.' }: { help?: string | undefined }): ReactElement {
  return (
    <SettingGroup title="Files">
      {answers.map((answer, at) => (
        <Setting key={answer?.kind ?? at} title={`Rule ${String(at)}`} help={help} answer={answer} />
      ))}
    </SettingGroup>
  );
}

function Saves({ undo }: { undo: () => void }): ReactElement {
  const [answer, setAnswer] = useState<Answer | null>(null);
  return (
    <Setting
      title="Backups"
      help="Each night."
      answer={answer}
      onCheckedChange={() => {
        setAnswer({
          kind: 'saved',
          onUndo: () => {
            undo();
            setAnswer(null);
          },
        });
      }}
    />
  );
}

/** Where the parts of each row are, from the top of the row. */
const placesInRows = (): unknown =>
  all('.nd-setting').map((row) => {
    const { top } = row.getBoundingClientRect();
    return [...row.querySelectorAll('.nd-setting-title, .nd-setting-help, .nd-switch, .nd-input')].map(
      (one) => {
        const box = one.getBoundingClientRect();
        return [box.left, box.top - top, box.width, box.height].map(Math.round);
      },
    );
  });

/** The place of the words of a title, without the free space around them. */
const wordsOfTitle = (): DOMRect => {
  const words = document.createRange();
  for (const one of all('.nd-settings-title')) words.selectNodeContents(one);
  return words.getBoundingClientRect();
};

const withLongHelp = (answer: Answer | null | undefined): ReactElement => (
  <SettingGroup>
    <Setting title="Backups" help={'It copies all files each night. '.repeat(6)} answer={answer} />
  </SettingGroup>
);

const drawn: string[] = [];
const Help = ({ name }: { name: string }): string => {
  drawn.push(name);
  return name;
};
const One = ({ name }: { name: string }): ReactElement => {
  const [on, setOn] = useState(false);
  return (
    <Setting
      title={name}
      help={<Help name={name} />}
      checked={on}
      onCheckedChange={setOn}
      answer={on ? saved : null}
    />
  );
};
/** All settings in the state of one parent, which makes new functions each time. */
function Many(): ReactElement {
  const [on, setOn] = useState<readonly number[]>([]);
  return (
    <SettingGroup>
      {[0, 1, 2].map((at) => (
        <Setting
          key={at}
          title={`Rule ${String(at)}`}
          checked={on.includes(at)}
          onCheckedChange={() => setOn([...on, at])}
        />
      ))}
    </SettingGroup>
  );
}

function SignsOut(): ReactElement {
  const [asks, setAsks] = useState(false);
  return (
    <SettingGroup>
      <Setting
        title="Account"
        help="Work stops until somebody signs in."
        question={
          asks
            ? {
                title: '3 programs stop now.',
                actions: <Button size="small">Sign out</Button>,
                onCancel: () => setAsks(false),
              }
            : null
        }
      >
        <Button size="small" onClick={() => setAsks(true)}>
          Sign out…
        </Button>
      </Setting>
    </SettingGroup>
  );
}

const placesInHead = (): number[] =>
  ['.nd-settings-title', '.nd-settings-detail', '.nd-settings-aside .nd-button'].flatMap((one) => {
    const box = all(one)[0]?.getBoundingClientRect();
    return [box?.top, one.endsWith('button') ? box?.right : box?.left].map((side) => Math.round(side ?? -1));
  });

function RemovesAll(): ReactElement {
  const [asks, setAsks] = useState(false);
  return (
    <SettingGroup
      title="Copies"
      detail="4, together 5 GB."
      aside={
        <Button size="small" onClick={() => setAsks(true)}>
          Remove all…
        </Button>
      }
      question={
        asks
          ? {
              title: 'Remove 4 copies?',
              actions: <Button size="small">Remove them</Button>,
              onCancel: () => setAsks(false),
            }
          : null
      }
    >
      <Setting title="Backups" help="Each night." />
    </SettingGroup>
  );
}

describe('Setting', () => {
  test('a save changes no height, and the help stays with each answer', async () => {
    await render(<Settings />);
    expect(heights('.nd-setting').slice(0, 3)).toEqual([53, 53, 53]);
    for (const help of all('.nd-setting-help')) expect(getComputedStyle(help).visibility).toBe('visible');
    // A reason has a line of its own below the help.
    const [, , , help] = all('.nd-setting-help');
    const reason = all('.nd-reply[data-kind="refused"]')[0]?.getBoundingClientRect();
    expect(reason?.top).toBeGreaterThanOrEqual(help?.getBoundingClientRect().bottom ?? Infinity);
  });

  test.each([
    [639, 'Each night.'],
    [360, 'Each night.'],
    [360, undefined],
  ])(
    'in a narrow place, an answer has a line only while it is there: %s px, help: %s',
    async (width, help) => {
      await page.viewport(width, 700);
      const long = 'A long name that needs all of its line';
      const setting = (answer: Answer | null | undefined): ReactElement => (
        <SettingGroup>
          <Setting title={long} help={help} answer={answer} />
          <Setting title={long} help={help} answer={answer}>
            <TextInput />
          </Setting>
        </SettingGroup>
      );
      const screen = await render(setting(undefined));
      const [before, high] = [placesInRows(), heights('.nd-setting')];
      expect(high[0]).toBe(53);
      await screen.rerender(setting(null));
      expect([placesInRows(), heights('.nd-setting')]).toEqual([before, high]);
      for (const answer of [answers[1], saved, refused]) {
        await screen.rerender(setting(answer));
        expect(placesInRows()).toEqual(before);
        expect(heights('.nd-setting')[0]).toBeGreaterThan(53 + 20);
        // It hides nothing of the row.
        for (const row of all('.nd-setting')) {
          const line = row.querySelector('.nd-reply')?.getBoundingClientRect();
          for (const one of row.querySelectorAll(
            '.nd-setting-title, .nd-setting-help, .nd-switch, .nd-input',
          ))
            expect(line?.top).toBeGreaterThanOrEqual(one.getBoundingClientRect().bottom);
        }
      }
    },
  );

  test('the help has the room up to the control, also below an answer', async () => {
    const screen = await render(withLongHelp(undefined));
    for (const answer of [undefined, null, saved]) {
      await screen.rerender(withLongHelp(answer));
      const [help, control] = [...all('.nd-setting-help'), ...all('.nd-setting-control')].map((one) =>
        one.getBoundingClientRect(),
      );
      expect((control?.left ?? 0) - (help?.right ?? 0)).toBeCloseTo(12, 0);
    }
  });

  test('a save moves nothing also with long words', async () => {
    const long = 'Überprüfung der Verzeichnisse';
    const setting = (answer: Answer | null): ReactElement => (
      <Translation words={{ saving: 'Speichert', saved: 'Gespeichert', undo: 'Rückgängig machen' }}>
        <SettingGroup>
          <Setting title={long} help="Jede Nacht." answer={answer} />
        </SettingGroup>
      </Translation>
    );
    const screen = await render(setting(null));
    const places = (): unknown => [
      heights('.nd-setting'),
      ...['.nd-setting-title', '.nd-setting-help', '.nd-switch'].map((one) =>
        all(one)[0]?.getBoundingClientRect().toJSON(),
      ),
    ];
    const before = places();
    await screen.rerender(setting({ kind: 'saving' }));
    expect(places()).toEqual(before);
    const start = all('.nd-reply')[0]?.getBoundingClientRect().left;
    await screen.rerender(setting(saved));
    expect(places()).toEqual(before);
    expect(all('.nd-reply')[0]?.getBoundingClientRect().left).toBe(start);
    await page.viewport(360, 700);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
  });

  test('the name and the help stay together at the top beside a tall control', async () => {
    await render(
      <SettingGroup>
        <Setting title="Backups" help="Each night." />
        <Setting title="Folders" help="Each of them has a copy." answer={saved}>
          <div ref={tallBox} />
        </Setting>
      </SettingGroup>,
    );
    const [normal, tall] = all('.nd-setting').map((row) => {
      const { top } = row.getBoundingClientRect();
      return ['.nd-setting-title', '.nd-setting-help'].map((one) =>
        Math.round((row.querySelector(one)?.getBoundingClientRect().top ?? 0) - top),
      );
    });
    expect(tall).toEqual(normal);
  });

  test('a value that is too long for its control does not move it from the edge', async () => {
    await render(
      <SettingGroup>
        <Setting title="Model" help="For new runs.">
          <Select
            defaultValue="a"
            options={[{ value: 'a', label: 'provider/a-very-long-name-of-a-model-of-20261231' }]}
          />
        </Setting>
      </SettingGroup>,
    );
    const [select, group] = [...all('.nd-select'), ...all('.nd-settings')].map(
      (one) => one.getBoundingClientRect().right,
    );
    expect(select).toBeCloseTo(group ?? 0, 0);
  });

  test('with letters of 200 % on a phone, a list of choices is not wider than its row', async () => {
    await page.viewport(358, 700);
    document.documentElement.style.fontSize = '200%';
    onTestFinished(() => {
      document.documentElement.style.removeProperty('font-size');
    });
    await render(
      <SettingGroup title="Models">
        <Setting icon={<AlertIcon />} title="Model" help="A project can set its own.">
          <Select aria-label="Model" defaultValue="a" options={[{ value: 'a', label: 'The newest' }]} />
        </Setting>
      </SettingGroup>,
    );
    const [row, select] = [...all('.nd-setting'), ...all('.nd-select')].map((one) =>
      one.getBoundingClientRect(),
    );
    expect(select?.right).toBeLessThanOrEqual(row?.right ?? 0);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(358);
  });

  test('a row without a help keeps its height too', async () => {
    await render(<Settings help={undefined} />);
    expect(heights('.nd-setting').slice(0, 3)).toEqual([53, 53, 53]);
  });

  test('the title names the control, and a press on it changes the control', async () => {
    const change = vi.fn<(on: boolean) => void>();
    await render(
      <SettingGroup>
        <Setting title="Backups" help="Each night." more="The last 7 stay." onCheckedChange={change} />
        <Setting title="Prefix" help="For new names.">
          <TextInput />
        </Setting>
        <Setting title="Start in">
          <Segmented
            options={[
              { value: 'a', label: 'New' },
              { value: 'b', label: 'Old' },
            ]}
          />
        </Setting>
      </SettingGroup>,
    );
    const control = page.getByRole('switch', { name: 'Backups' });
    await expect.element(control).toHaveAccessibleDescription('Each night.');
    await page.getByText('Backups').click();
    expect(change.mock.calls).toEqual([[true]]);
    await expect
      .element(page.getByRole('textbox', { name: 'Prefix' }))
      .toHaveAccessibleDescription('For new names.');
    await expect.element(page.getByRole('radiogroup', { name: 'Start in' })).toBeVisible();
    await button('More Backups').click();
    await expect.element(page.getByText('The last 7 stay.')).toBeVisible();
    await expect.element(button('Less Backups')).toHaveAttribute('aria-expanded', 'true');
  });

  test.each([
    ['Files', '2 of 5 on', true],
    ['Files', '4 worktrees wait for you', true],
    ['Files of all projects', '4 worktrees have no thread, and 2 of them are old', false],
    ['A long title that needs more than the one line of a phone', '2 of 5 on', false],
  ])(
    'the text at the end does not press the title "%s" in a narrow place: "%s"',
    async (title, aside, isOne) => {
      await page.viewport(360, 700);
      const group = (end?: string): ReactElement => (
        <SettingGroup icon={<AlertIcon />} title={title} aside={end} />
      );
      const screen = await render(group());
      const alone = wordsOfTitle();
      await screen.rerender(group(aside));
      expect(wordsOfTitle()).toEqual(alone);
      const [name, end, icon] = ['.nd-settings-title', '.nd-settings-aside', '.nd-icon'].map((one) =>
        all(one)[0]?.getBoundingClientRect(),
      );
      expect((name?.left ?? 0) - (icon?.right ?? 0)).toBeCloseTo(8, 0);
      if (isOne) expect((end?.left ?? 0) - (name?.right ?? 0)).toBeCloseTo(12, 0);
      else expect(end?.top).toBeGreaterThanOrEqual(name?.bottom ?? Infinity);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    },
  );

  test('a screen reader hears the result one time, and "Undo" gives the focus back', async () => {
    const undo = vi.fn<() => void>();
    await render(<Saves undo={undo} />);
    await page.getByRole('switch').click({ force: true });
    await expect.poll(said).toBe('Backups: Saved');
    await button('Undo').click();
    expect(undo).toHaveBeenCalledTimes(1);
    await expect.element(page.getByRole('switch')).toHaveFocus();
    await expect.element(button('Undo')).not.toBeInTheDocument();
  });

  test('a reason stays with the control, and a rule turns the control off', async () => {
    await render(<Settings />);
    await expect
      .element(page.getByRole('switch', { name: 'Rule 3' }))
      .toHaveAccessibleDescription(/Not saved\. It is still off\./);
    await expect.element(page.getByRole('switch', { name: 'Rule 4' })).toBeDisabled();
  });

  test('a change of one setting writes nothing in the others', async () => {
    await render(<Many />);
    const [, , other] = all('.nd-switch');
    const written: (string | null)[] = [];
    const writes = new MutationObserver((records) => {
      written.push(...records.map(({ attributeName }) => attributeName));
    });
    onTestFinished(() => writes.disconnect());
    if (other) writes.observe(other, { attributes: true });
    await page.getByRole('switch', { name: 'Rule 0' }).click({ force: true });
    await expect.element(page.getByRole('switch', { name: 'Rule 0' })).toBeChecked();
    expect(written).toEqual([]);
    // Each press gets the newest function of the application.
    await page.getByRole('switch', { name: 'Rule 2' }).click({ force: true });
    await expect.element(page.getByRole('switch', { name: 'Rule 0' })).toBeChecked();
    await expect.element(page.getByRole('switch', { name: 'Rule 2' })).toBeChecked();
  });

  test('a screen reader knows that a change is on its way', async () => {
    await render(<Settings />);
    await expect.element(page.getByRole('switch', { name: 'Rule 1' })).toHaveAttribute('aria-busy', 'true');
    await expect.element(page.getByRole('switch', { name: 'Rule 2' })).not.toHaveAttribute('aria-busy');
  });

  test('a change of one row draws one row', async () => {
    await render(
      <SettingGroup>
        {['a', 'b', 'c'].map((name) => (
          <One key={name} name={name} />
        ))}
      </SettingGroup>,
    );
    drawn.length = 0;
    await page.getByRole('switch', { name: 'b' }).click({ force: true });
    expect(new Set(drawn)).toEqual(new Set(['b']));
  });

  test.each(looks)('has no fault: %s %s', async (look, scheme) => {
    setLook(look, scheme);
    await render(
      <>
        <Settings />
        <SettingGroup title="High risk" risk detail="It acts alone." aside="1 of 1 on">
          <Setting
            risk
            defaultChecked
            title="Autopilot"
            help="It does not wait."
            more="All of it."
            answer={saved}
          />
        </SettingGroup>
      </>,
    );
    await expectNoFaults();
  });

  test.each([900, 360])('the safe button stands where the first press was, in %s px', async (width) => {
    await page.viewport(width, 700);
    await render(<SignsOut />);
    const [, start] = middle(button('Sign out…').element());
    const { top } = button('Sign out…').element().getBoundingClientRect();
    await button('Sign out…').click();
    const keep = button(/^Cancel/);
    await expect.element(keep).toHaveFocus();
    expect(keep.element().getBoundingClientRect().top).toBeCloseTo(top, 0);
    if (width === 900) expect(middle(keep.element())[1]).toBe(start);
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    await expect.element(button('Sign out…')).toHaveFocus();
  });

  test.each([900, 360])('a group asks about all its settings in its title line, in %s px', async (width) => {
    await page.viewport(width, 700);
    await render(<RemovesAll />);
    const before = placesInHead();
    await button('Remove all…').click();
    const keep = button('Cancel: Remove 4 copies?');
    await expect.element(keep).toHaveFocus();
    expect(placesInHead()).toEqual(before);
    await expect.element(page.getByRole('group', { name: 'Remove 4 copies?' })).toBeVisible();
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    await expect.element(button('Remove all…')).toHaveFocus();
  });

  test.each([false, true])(
    'a group in a group starts at the name of the one above, with a risk: %s',
    async (risk) => {
      await render(
        <SettingGroup title="Features" risk={risk}>
          <Setting icon={<AlertIcon />} title="Plans" help="A run writes a plan." defaultChecked />
          <SettingGroup aria-label="Plans">
            <Setting title="Rules" help="A plan follows them." />
          </SettingGroup>
        </SettingGroup>,
      );
      const [above, below] = all('.nd-setting-title').map((one) => one.getBoundingClientRect().left);
      expect(below).toBeCloseTo(above ?? 0, 0);
      const [on, off] = all('.nd-switch').map((one) => one.getBoundingClientRect().right);
      expect(off).toBeCloseTo(on ?? 0, 0);
      await expect.element(page.getByRole('group', { name: 'Plans' })).toBeVisible();
      await expectNoFaults();
    },
  );

  test('from right to left, the control is at the left', async () => {
    document.documentElement.dir = 'rtl';
    await render(<Settings />);
    const [control] = all('.nd-switch');
    const [title] = all('.nd-setting-title');
    const [group] = all('.nd-settings');
    const [start, end] = [group?.getBoundingClientRect().right, group?.getBoundingClientRect().left];
    expect(title?.getBoundingClientRect().right).toBeCloseTo(start ?? -1, 1);
    expect(control?.getBoundingClientRect().left).toBeCloseTo(end ?? -1, 1);
  });
});

function Rows({
  width,
  answer,
  error,
}: {
  width: number;
  answer?: Answer | null;
  error?: string;
}): ReactElement {
  return (
    <div ref={wide(width)}>
      <Field row label="Prefix" hint="For new names." answer={answer} error={error}>
        <TextInput />
      </Field>
    </div>
  );
}

test('only a group with a name is a group for a screen reader', async () => {
  await render(
    <>
      <SettingGroup title="Models" />
      <SettingGroup aria-label="Agents" />
      <SettingGroup detail="Your choices stay saved." />
      <SettingGroup />
    </>,
  );
  expect(all('.nd-settings').map((one) => one.getAttribute('role'))).toEqual(['group', 'group', null, null]);
  await expectNoFaults();
});

function Names({ answer }: { answer: Answer | null }): ReactElement {
  return (
    <div ref={wide(760)}>
      <Field row label="First name" answer={answer}>
        <TextInput />
      </Field>
      <Field row label="Last name">
        <TextInput />
      </Field>
    </div>
  );
}

describe('Field in a row', () => {
  test('without a hint, it has no empty line, and "Saved" stands below the name', async () => {
    const screen = await render(<Names answer={null} />);
    const before = heights('.nd-field');
    expect(before).toEqual([52, 52]);
    for (const answer of [{ kind: 'saving' } as const, saved]) {
      await screen.rerender(<Names answer={answer} />);
      expect(heights('.nd-field')).toEqual(before);
      const [name, next] = all('.nd-field-label').map((one) => one.getBoundingClientRect());
      const [words] = all('.nd-reply-text').map((one) => one.getBoundingClientRect());
      expect(words?.left).toBeLessThan(name?.right ?? 0);
      expect(words?.top).toBeGreaterThanOrEqual(name?.bottom ?? 0);
      expect(words?.bottom).toBeLessThan(next?.top ?? 0);
    }
  });

  test.each([
    [760, 224],
    [600, 192],
    [360, 0],
  ])('looks at the width of its place: %s px', async (width, wanted) => {
    await render(<Rows width={width} />);
    const [field] = all('.nd-field');
    const [input] = all('.nd-input');
    const start = (input?.getBoundingClientRect().left ?? 0) - (field?.getBoundingClientRect().left ?? 0);
    expect(Math.round(start)).toBe(wanted);
  });

  test.each([760, 360])('nothing moves when an answer or a fault comes, in %s px', async (width) => {
    const screen = await render(<Rows width={width} />);
    const [before] = heights('.nd-field');
    for (const answer of answers) {
      await screen.rerender(<Rows width={width} answer={answer} />);
      expect(heights('.nd-field')).toEqual([before]);
    }
    await screen.rerender(<Rows width={width} error="It starts with a dot." />);
    expect(heights('.nd-field')).toEqual([before]);
    await expect.element(page.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    // A color is not the only sign.
    await expect.element(page.getByRole('alert')).toHaveTextContent('It starts with a dot.');
    expect(all('.nd-field-error > .nd-icon')).toHaveLength(1);
    await expectNoFaults();
  });
});

function Leaves(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <div ref={wide(320)}>
      <Question
        open={open}
        title="Remove the project and its 6 threads?"
        cancelLabel="Keep it"
        onCancel={() => setOpen(false)}
        actions={<Button variant="danger">Remove project</Button>}
      >
        <p>Takes the project and its threads out of the list. The folder stays where it is.</p>
        <Button onClick={() => setOpen(true)}>Remove project…</Button>
      </Question>
    </div>
  );
}

test('a double click leaves the question open', async () => {
  await render(<SignsOut />);
  await button('Sign out…').dblClick();
  await expect.element(button(/^Cancel/)).toHaveFocus();
  await button(/^Cancel/).click();
  await expect.element(button('Sign out…')).toHaveFocus();
});

test('Question stands in the place of its button, and gives the focus back', async () => {
  await render(<Leaves />);
  const first = button('Remove project…').element().getBoundingClientRect();
  await button('Remove project…').click();
  const keep = button(/^Keep it/);
  await expect.element(keep).toHaveFocus();
  const { left, top } = keep.element().getBoundingClientRect();
  expect([left, top]).toEqual([first.left, first.top]);
  // The button that does it is not below the pointer, wherever the first press was.
  expect(keep.element().getBoundingClientRect().right).toBeGreaterThanOrEqual(first.right);
  await expectNoFaults();
  await userEvent.keyboard('{Escape}');
  await expect.element(button('Remove project…')).toHaveFocus();
});

test.runIf(navigator.userAgent.includes('Chrome'))('a finger has 44 px in all of them', async () => {
  await finger(true);
  onTestFinished(() => finger(false));
  await render(
    <>
      <SettingGroup title="Files">
        <Setting title="Backups" help="Each night." more="All of it." />
        <Setting title="Backups 2" help="Each night." answer={saved} />
      </SettingGroup>
    </>,
  );
  expect(small()).toEqual([]);
});

const isChrome = navigator.userAgent.includes('Chrome');
test.runIf(isChrome).each([360, 900])(
  '"More" takes nothing from the controls around it, in %s px',
  async (width) => {
    await page.viewport(width, 700);
    await finger(true);
    onTestFinished(() => finger(false));
    await render(
      <SettingGroup title="Files">
        {[null, saved, refused].map((answer) => (
          <Setting key={answer?.kind ?? 'none'} title="Prefix" help="A." more="All of it." answer={answer}>
            <Button size="small">Change the prefix of all names</Button>
          </Setting>
        ))}
        {[saved, refused].map((answer) => (
          <Setting key={answer.kind} title="Backups" help="A." more="All of it." answer={answer} />
        ))}
      </SettingGroup>,
    );
    expect(small()).toEqual([]);
  },
);
