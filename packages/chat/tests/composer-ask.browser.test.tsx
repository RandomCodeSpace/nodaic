import {
  Stack,
  Text,
  Button,
  IconButton,
  Menu,
  MenuItem,
  RadioGroup,
  SearchIcon,
  TextInput,
} from '@nodaic/ui';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { useState, type ReactElement, type ReactNode } from 'react';
import { finger } from '../../ui/tests/finger.ts';
import {
  Composer,
  Conversation,
  Suggestions,
  type ComposerAsk,
  type ComposerLive,
  type ComposerProps,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
/** A new question takes no answer before this. */
const settled = (): Promise<void> => wait(520);
const answer = vi.fn<(which: string) => void>();
const sign = 'This question is new. Press again to answer it.';

const button = (name: string): ReturnType<typeof page.getByRole> => page.getByRole('button', { name });
const field = page.getByRole('textbox', { name: 'Message' });
function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}

const waits = { state: 'Permission', text: 'Run a command', time: '3m', tone: 'attention' } as const;

/** `false`: somebody stopped the key. */
const press = (target: Element, repeat: boolean): boolean =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, repeat }),
  );

/** With `fresh`, each question has buttons of its own. */
function Asks({
  of = 'one',
  fresh = false,
  ask,
  ...rest
}: { of?: string; fresh?: boolean; ask?: Partial<ComposerAsk> | null } & Omit<
  Partial<ComposerProps>,
  'ask'
>): ReactElement {
  const key = fresh ? of : 'same';
  return (
    <Composer
      onSend={(text) => answer(`${of}: text ${text}`)}
      live={waits}
      ask={
        ask === null
          ? undefined
          : {
              id: of,
              question: <Button variant="link">Look at {of}</Button>,
              no: (
                <Button key={key} onClick={() => answer(`${of}: no`)}>
                  Deny
                </Button>
              ),
              yes: (
                <Button key={key} variant="primary" onClick={() => answer(`${of}: yes`)}>
                  Allow
                </Button>
              ),
              ...ask,
            }
      }
      {...(rest as object)}
    />
  );
}

const said = (): string[] =>
  [...document.querySelectorAll('[role=status]')].map((one) => one.textContent).filter((one) => one !== '');

beforeEach(async () => {
  answer.mockClear();
  setLook('paper', 'light');
  await page.viewport(900, 600);
});

const click = (element: Element): boolean =>
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

describe('a press for one question never answers the next one', () => {
  test.each(['the same buttons', 'new buttons'])('with a pointer, %s', async (kind) => {
    const fresh = kind === 'new buttons';
    const screen = await render(<Asks fresh={fresh} />);
    await settled();
    await button('Allow').click();
    expect(answer.mock.calls).toEqual([['one: yes']]);
    await screen.rerender(<Asks of="two" fresh={fresh} />);
    await button('Allow').click();
    expect(answer).toHaveBeenCalledTimes(1);
    // The person sees why, and nothing moved the button.
    await expect.element(page.getByText(sign)).toBeVisible();
    await settled();
    await button('Allow').click();
    expect(answer).toHaveBeenLastCalledWith('two: yes');
    await expect.element(page.getByText(sign)).not.toBeInTheDocument();
    // It goes away with its question too.
    await screen.rerender(<Asks of="three" fresh={fresh} />);
    // At once: on a slow computer, a real press can come after the wait.
    button('Deny')
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await expect.element(page.getByText(sign)).toBeVisible();
    await screen.rerender(<Asks ask={null} />);
    await expect.element(page.getByText(sign)).not.toBeInTheDocument();
    expect(answer).toHaveBeenCalledTimes(2);
  });

  test.each(['{Enter}', ' '])('with the key "%s"', async (key) => {
    const screen = await render(<Asks />);
    await settled();
    button('Allow').element().focus();
    await userEvent.keyboard(key);
    await screen.rerender(<Asks of="two" />);
    // The focus is not on the button now, so the person goes to it.
    button('Allow').element().focus();
    await userEvent.keyboard(key);
    expect(answer.mock.calls).toEqual([['one: yes']]);
    await expect.element(page.getByText(sign)).toBeVisible();
    await settled();
    await userEvent.keyboard(key);
    expect(answer).toHaveBeenLastCalledWith('two: yes');
  });

  test('a key that is held down answers nothing, also much later', async () => {
    const screen = await render(<Asks canSend />);
    await settled();
    // The browser presses the button only if nobody stops the key.
    expect(press(button('Allow').element(), false)).toBe(true);
    expect(press(button('Allow').element(), true)).toBe(false);
    press(field.element(), true);
    expect(answer).not.toHaveBeenCalled();
    press(field.element(), false);
    expect(answer).toHaveBeenCalledExactlyOnceWith('one: text ');
    await screen.unmount();
  });

  test('a press that began before the question came is not for it', async () => {
    const screen = await render(<Asks />);
    await settled();
    const allow = button('Allow').element();
    const send = (type: string, Kind: typeof MouseEvent): void => {
      const { left, top } = allow.getBoundingClientRect();
      const place = { clientX: left + 9, clientY: top + 9, detail: 1 };
      allow.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, ...place }));
    };
    send('pointerdown', PointerEvent);
    await screen.rerender(<Asks of="two" />);
    await settled();
    send('pointerup', PointerEvent);
    send('click', MouseEvent);
    expect(answer).not.toHaveBeenCalled();
    await expect.element(page.getByText(sign)).toBeVisible();
  });

  test('a key or a press in the question itself waits too, and a letter in its field does not', async () => {
    const change = vi.fn<(value: string) => void>();
    const question = (
      <>
        <RadioGroup
          label="Version"
          onValueChange={change}
          options={[
            { value: 'a', label: 'First' },
            { value: 'b', label: 'Second' },
          ]}
        />
        <Button onClick={() => change('button')}>Look</Button>
        <TextInput aria-label="Name" />
      </>
    );
    const screen = await render(<Asks />);
    await settled();
    const radio = page.getByRole('radio', { name: 'First' });
    const come = async (of: string): Promise<void> => {
      await screen.rerender(<Asks of={of} ask={{ question, field: false }} />);
    };
    await come('two');
    click(radio.element());
    click(button('Look').element());
    await expect.element(page.getByText(sign)).toBeVisible();
    await come('three');
    radio.element().focus();
    await userEvent.keyboard(' ');
    await come('four');
    button('Look').element().focus();
    await userEvent.keyboard('{Enter}');
    await come('five');
    const name = page.getByRole('textbox', { name: 'Name' });
    name.element().focus();
    await userEvent.keyboard('a b');
    await expect.element(name).toHaveValue('a b');
    expect(change).not.toHaveBeenCalled();
    await settled();
    await radio.click();
    await button('Look').click();
    expect(change.mock.calls).toEqual([['a'], ['button']]);
    await expect.element(page.getByText(sign)).not.toBeInTheDocument();
  });

  test('a space that is held down since before the question chooses nothing', async () => {
    const look = vi.fn<() => void>();
    const screen = await render(<Asks />);
    await screen.rerender(<Asks of="two" ask={{ question: <Button onClick={look}>Look</Button> }} />);
    await settled();
    const element = button('Look').element();
    const held = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true, repeat: true });
    expect(element.dispatchEvent(held)).toBe(false);
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
    expect(look).not.toHaveBeenCalled();
  });

  test('Enter in the text waits too, and the text stays', async () => {
    const screen = await render(<Asks />);
    await field.click();
    await userEvent.keyboard('the old file');
    await screen.rerender(<Asks of="two" />);
    await userEvent.keyboard('{Enter}');
    expect(answer).not.toHaveBeenCalled();
    await expect.element(field).toHaveValue('the old file');
    await expect.element(page.getByText(sign)).toBeVisible();
    await settled();
    await userEvent.keyboard('{Enter}');
    expect(answer).toHaveBeenLastCalledWith('two: text the old file');
  });

  test.runIf(server.browser === 'chromium')('with a finger', async () => {
    await page.viewport(390, 844);
    await finger(true);
    try {
      const screen = await render(<Asks />);
      await button('Allow').click();
      expect(answer).not.toHaveBeenCalled();
      await expect.element(page.getByText(sign)).toBeVisible();
      await expectNoFaults();
      await settled();
      await button('Allow').click();
      expect(answer).toHaveBeenLastCalledWith('one: yes');
      await screen.unmount();
    } finally {
      await finger(false);
    }
  });
});

const yesOf = (key: string, disabled = false): Partial<ComposerAsk> => ({
  yes: (
    <Button key={key} disabled={disabled}>
      Allow
    </Button>
  ),
});

describe('the focus stays in the field', () => {
  test('a question goes away while a menu of its line is open', async () => {
    const start = (
      <Menu
        trigger={
          <IconButton label="More">
            <SearchIcon />
          </IconButton>
        }
      >
        <MenuItem>Copy the command</MenuItem>
      </Menu>
    );
    const screen = await render(<Asks start={start} />);
    await button('More').click();
    const item = page.getByRole('menuitem');
    await expect.element(item).toBeVisible();
    await expect
      .poll(() => document.querySelector('[role=menu]')?.contains(document.activeElement))
      .toBe(true);
    await screen.rerender(<Asks start={start} ask={null} />);
    await expect.element(item).not.toBeInTheDocument();
    await expect.element(field).toHaveFocus();
  });

  test('a new button in the same place of the same question gets it', async () => {
    const screen = await render(<Asks ask={yesOf('a')} />);
    button('Allow').element().focus();
    await screen.rerender(<Asks ask={yesOf('b')} />);
    await expect.element(button('Allow')).toHaveFocus();
    // It has no such button, or the button is off.
    await screen.rerender(<Asks ask={{ yes: undefined }} />);
    await expect.element(field).toHaveFocus();
    await screen.rerender(<Asks ask={yesOf('c')} />);
    button('Allow').element().focus();
    await screen.rerender(<Asks ask={yesOf('c', true)} />);
    await expect.element(field).toHaveFocus();
  });

  test.each(['the same buttons', 'new buttons'])(
    'no button of the next question gets it, %s',
    async (kind) => {
      const fresh = kind === 'new buttons';
      const screen = await render(<Asks fresh={fresh} />);
      for (const [name, of] of [
        ['Allow', 'two'],
        ['Deny', 'three'],
      ] as const) {
        button(name).element().focus();
        await screen.rerender(<Asks fresh={fresh} of={of} />);
        await expect.element(field).toHaveFocus();
      }
      // Its first field has it. Without a field and a text, the form has it.
      const question = (
        <>
          <Button>Look</Button>
          <TextInput aria-label="Name" />
        </>
      );
      button('Allow').element().focus();
      await screen.rerender(<Asks fresh={fresh} of="four" ask={{ question, field: false }} />);
      await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
      button('Allow').element().focus();
      await screen.rerender(<Asks fresh={fresh} of="five" ask={{ field: false }} />);
      expect(document.activeElement).toBe(find('.nd-composer'));
      await settled();
      await userEvent.keyboard('{Enter}');
      expect(answer).not.toHaveBeenCalled();
    },
  );

  test('a person who writes keeps the text, or gets the form if there is no text', async () => {
    const screen = await render(<Asks ask={null} />);
    await field.click();
    await screen.rerender(<Asks of="two" />);
    await expect.element(field).toHaveFocus();
    const question = <TextInput aria-label="Name" />;
    await screen.rerender(<Asks of="three" ask={{ question, field: false }} />);
    expect(document.activeElement).toBe(find('.nd-composer'));
    await userEvent.keyboard('a');
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveValue('');
  });

  test('a link of the question that goes away gives it to the text', async () => {
    const screen = await render(<Asks ask={{ question: <Button key="1">Look</Button> }} />);
    button('Look').element().focus();
    await screen.rerender(<Asks of="two" ask={{ question: <Button key="2">Look</Button> }} />);
    await expect.element(field).toHaveFocus();
  });

  test('without a text, the field itself has it', async () => {
    const screen = await render(<Asks fresh ask={{ field: false }} />);
    button('Allow').element().focus();
    await screen.rerender(<Asks fresh of="two" ask={{ field: false, yes: undefined }} />);
    expect(document.activeElement).toBe(find('.nd-composer'));
    await userEvent.keyboard('{Tab}');
    expect(find('.nd-composer').contains(document.activeElement)).toBe(true);
    expect(find('.nd-composer').hasAttribute('tabindex')).toBe(false);
  });
});

const lines = Array.from({ length: 60 }, (_, line) => <p key={line}>Line {line} of a long plan</p>);
const answers = {
  note: 'In this session: every cat, chmod, cp, grep, mkdir, printf, rm or sed command',
  no: <Button>Deny</Button>,
  wider: <Button>Allow in this session</Button>,
  yes: <Button variant="primary">Allow once</Button>,
};

/** An element with a height in pixels, and with a line above and some space below. */
const Place = ({
  height,
  sized = false,
  children,
}: {
  height: number;
  /** It is a container with a size, as the pane of an application. */
  sized?: boolean;
  children: ReactNode;
}): ReactElement => (
  <div
    data-testid="place"
    ref={(element) => {
      element?.style.setProperty('height', `${String(height)}px`);
      element?.style.setProperty('display', 'flex');
      element?.style.setProperty('flex-direction', 'column');
      if (sized) element?.style.setProperty('container-type', 'size');
    }}
  >
    {children}
  </div>
);

/** Each part of the field is in its place, and the parts that scroll still show something. */
function expectAllInPlace(what: string): void {
  const place = find('[data-testid=place]').getBoundingClientRect();
  const form = find('.nd-composer').getBoundingClientRect();
  expect(form.top, `${what}: top`).toBeGreaterThanOrEqual(place.top);
  expect(form.bottom, `${what}: bottom`).toBeLessThanOrEqual(place.bottom + 0.5);
  for (const name of ['no', 'wider', 'yes']) {
    const { bottom } = find(`.nd-composer-${name}`).getBoundingClientRect();
    expect(bottom, `${what}: ${name}`).toBeLessThan(form.bottom);
  }
  for (const part of document.querySelectorAll<HTMLElement>('.nd-live-detail, .nd-composer-above'))
    expect(part.offsetHeight, `${what}: ${part.className}`).toBeGreaterThan(48);
  expect(find('.nd-composer-field').offsetHeight, `${what}: text`).toBeGreaterThan(30);
}

describe('a high question', () => {
  const open: ComposerLive = { ...waits, detail: lines, defaultOpen: true };

  // The window is much higher than the place, so only the place can give the limit.
  const places: Record<string, (asks: ReactElement) => ReactElement> = {
    'a column': (asks) => asks,
    'a conversation': (asks) => <Conversation dock={asks}>{lines}</Conversation>,
    'a conversation with suggestions': (asks) => (
      <Conversation
        dock={
          <>
            <p>Two files changed</p>
            <Suggestions triggers={[]}>{asks}</Suggestions>
          </>
        }
      >
        {lines}
      </Conversation>
    ),
  };
  test.each(Object.keys(places).flatMap((place) => [[place, 390, 480] as const, [place, 900, 440] as const]))(
    'stays in the place of %s, %i x %i',
    async (place, width, height) => {
      await page.viewport(width, 1000);
      for (const live of [waits, open]) {
        const asks = <Asks live={live} ask={{ question: lines, ...answers }} />;
        const screen = await render(<Place height={height}>{places[place]?.(asks)}</Place>);
        expectAllInPlace(live === open ? 'with steps' : 'alone');
        await screen.unmount();
      }
    },
  );

  test.each([
    [390, 664],
    [320, 480],
    [900, 600],
  ])('without such a place, stays in the window, %i x %i', async (width, height) => {
    await page.viewport(width, height);
    for (const live of [waits, open]) {
      const screen = await render(<Asks live={live} ask={{ question: lines, ...answers }} />);
      // The page can have some space around the field.
      expect(find('.nd-composer').offsetHeight).toBeLessThan(height - 32);
      await screen.unmount();
    }
  });

  test('a short question and its steps keep their height', async () => {
    await page.viewport(900, 1000);
    const asks = <Asks live={{ ...waits, detail: 'One step', defaultOpen: true }} />;
    const screen = await render(<Place height={800}>{asks}</Place>);
    const inPlace = find('.nd-composer').offsetHeight;
    await screen.rerender(asks);
    expect(find('.nd-composer').offsetHeight).toBe(inPlace);
    expect(inPlace).toBeLessThan(230);
  });
});

test('a name of the application for the field as a container changes nothing', async () => {
  await page.viewport(390, 700);
  const screen = await render(<Asks ask={answers} />);
  const places = (): DOMRect[] =>
    ['', '-no', '-wider', '-yes', '-note'].map((part) => find(`.nd-composer${part}`).getBoundingClientRect());
  const before = places();
  find('.nd-composer').style.setProperty('container', 'own / inline-size');
  expect(places()).toEqual(before);
  await screen.unmount();
  // Also the line of what works now
  await page.viewport(760, 700);
  await render(<Composer inline onSend={() => undefined} live={waits} />);
  const { height } = find('.nd-composer').getBoundingClientRect();
  find('.nd-composer').style.setProperty('container', 'own / inline-size');
  expect(find('.nd-composer').getBoundingClientRect().height).toBe(height);
  expect(height).toBeLessThan(60);
});

/** The text is in the line of the buttons. */
const beside = (): boolean => {
  const [text, foot, form] = ['.nd-composer-field', '.nd-composer-foot', '.nd-composer'].map((part) =>
    find(part).getBoundingClientRect(),
  );
  if (!text || !foot || !form) throw new Error('No part');
  expect(foot.right).toBeLessThanOrEqual(form.right);
  expect(foot.bottom).toBeLessThanOrEqual(form.bottom);
  expect(text.width).toBeGreaterThan(125);
  for (const part of ['.nd-live', '.nd-composer-above'])
    expect(find(part).getBoundingClientRect().width).toBeGreaterThan(form.width - 20);
  return foot.top < text.bottom && foot.left >= text.right;
};

const Nothing = (): null => null;

const partHeight = (): number => find('.nd-composer-above').getBoundingClientRect().height;

const keyed = (key: string): ReactElement => <Asks ask={{ question: <div key={key}>{lines}</div> }} />;

const noteWidth = async (note: string): Promise<number> => {
  const screen = await render(<Asks ask={{ note }} />);
  const range = document.createRange();
  range.selectNodeContents(find('.nd-composer-note'));
  const { width: result } = range.getBoundingClientRect();
  await screen.unmount();
  return result;
};

const noted = (note: string, of = 'one'): ReactElement => <Asks of={of} ask={{ note }} />;

describe('with `inline`, the text of a question', () => {
  test('is beside the buttons in a low window', async () => {
    await page.viewport(844, 390);
    const placeholder = 'Tell the agent what to do instead of this command, or ask it something';
    const screen = await render(<Asks inline ask={answers} placeholder={placeholder} />);
    expect(beside()).toBe(true);
    const low = find('.nd-composer').offsetHeight;
    await expectNoFaults();
    // With a short note, it is one line.
    await screen.rerender(
      <Asks inline ask={{ ...answers, note: 'Each command' }} placeholder={placeholder} />,
    );
    expect(find('.nd-composer-field').offsetHeight).toBeLessThan(40);
    await screen.rerender(<Asks ask={answers} />);
    expect(beside()).toBe(false);
    expect(find('.nd-composer').offsetHeight - low).toBeGreaterThan(8);
    await screen.rerender(<Asks inline ask={answers} />);
    // No room for the two in one line
    await page.viewport(500, 390);
    expect(find('.nd-composer-answers').getBoundingClientRect().top).toBeGreaterThanOrEqual(
      find('.nd-composer-field').getBoundingClientRect().bottom,
    );
    await page.viewport(844, 700);
    expect(beside()).toBe(false);
    // Without a text, the buttons have the complete line.
    await page.viewport(844, 390);
    await screen.rerender(<Asks inline ask={{ ...answers, field: false }} />);
    expect(find('.nd-composer-foot').offsetWidth).toBeGreaterThan(600);
  });

  const many = {
    note: 'Jeder Git-Befehl in diesem Ordner',
    no: <Button>Ablehnen und zurück</Button>,
    wider: <Button>In dieser Sitzung immer erlauben</Button>,
    yes: <Button variant="primary">Einmal erlauben</Button>,
  };
  const two = {
    ...answers,
    note: 'Every git command',
    wider: (
      <Stack direction="row" gap="xs">
        <Button>Allow in this session</Button>
        <Button>Allow in this project</Button>
      </Stack>
    ),
  };
  test.each([
    ['long words', many, 844, 100],
    ['long words', many, 1100, 100],
    ['long words', many, 700, 100],
    ['long words', many, 500, 100],
    ['two buttons in one place', two, 844, 100],
    ['large letters', many, 844, 200],
    ['large letters', answers, 844, 200],
  ] as const)(
    'keeps each part readable without the room for one line: %s, %#',
    async (_, words, width, size) => {
      await page.viewport(width, 390);
      document.documentElement.style.fontSize = `${String(size)}%`;
      onTestFinished(() => void document.documentElement.style.removeProperty('font-size'));
      for (const question of [<Text key="a">git push origin main</Text>, lines]) {
        const asks = <Asks inline running onStop={() => undefined} ask={{ ...words, question }} />;
        const screen = await render(
          <Place height={350}>
            <Conversation dock={asks}>{lines}</Conversation>
          </Place>,
        );
        const [place, form, note, above, first, text] = [
          '[data-testid=place]',
          '.nd-composer',
          '.nd-composer-note',
          '.nd-composer-above',
          '.nd-composer-over > * > *',
          '.nd-composer-field',
        ].map((part) => find(part).getBoundingClientRect());
        if (!place || !form || !note || !above || !first || !text) throw new Error('No part');
        const letter = size / 100;
        expect(form.top).toBeGreaterThanOrEqual(place.top);
        expect(form.bottom).toBeLessThanOrEqual(place.bottom + 0.5);
        expect(note.width).toBeGreaterThan(90);
        // It starts at the start, after the stop button.
        if (width >= 700 && size === 100) expect(note.left - form.left).toBeLessThan(75);
        expect(note.height).toBeLessThan(70 * letter);
        expect(above.height).toBeGreaterThanOrEqual(question === lines ? 40 * letter : first.height);
        expect(text.width).toBeGreaterThan(150);
        expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(window.innerHeight);
        // The buttons keep their line, and the note has one of its own.
        if (width >= 700 && size === 100) {
          const rows = ['no', 'wider', 'yes'].map((part) =>
            find(`.nd-composer-${part}`).getBoundingClientRect(),
          );
          expect(new Set(rows.map(({ bottom }) => Math.round(bottom))).size).toBe(1);
          expect(rows.map(({ left }) => left)).toEqual(
            rows.map(({ left }) => left).toSorted((a, b) => a - b),
          );
        }
        // No part lies on a different one.
        for (const part of document.querySelectorAll('.nd-composer-answers button, .nd-composer-note')) {
          const { left, right, top, bottom } = part.getBoundingClientRect();
          expect(left >= text.right - 1 || top >= text.bottom - 1, part.textContent).toBe(true);
          expect(right).toBeLessThanOrEqual(form.right);
          // What is not in view, the field scrolls to.
          expect(bottom - form.top).toBeLessThanOrEqual(find('.nd-composer').scrollHeight);
        }
        await screen.unmount();
      }
    },
  );

  test('is beside the buttons in a low pane of a high window', async () => {
    await page.viewport(900, 900);
    await render(
      <Place height={400} sized>
        <Asks inline ask={answers} />
      </Place>,
    );
    expect(beside()).toBe(true);
    find('[data-testid=place]').style.setProperty('height', '600px');
    expect(beside()).toBe(false);
  });
});

test.each([
  [568, 320, 260, false],
  [568, 320, 284, true],
  [1280, 800, 300, true],
])(
  'a high question says that more is below in a low place, %i x %i, %i px',
  async (width, height, place, sized) => {
    await page.viewport(width, height);
    await render(
      <Place height={place} sized={sized}>
        <Conversation dock={<Asks inline ask={{ ...answers, note: 'Each command', question: lines }} />}>
          {lines}
        </Conversation>
      </Place>,
    );
    await expect.element(page.getByText('More below')).toBeVisible();
    const [form, yes, box] = ['.nd-composer', '.nd-composer-yes', '[data-testid=place]'].map((part) =>
      find(part).getBoundingClientRect(),
    );
    // The buttons are in view, and some of the conversation too.
    expect(yes?.bottom).toBeLessThanOrEqual(form?.bottom ?? 0);
    expect(form?.bottom).toBeLessThanOrEqual((box?.bottom ?? 0) + 0.5);
    if (sized) expect((form?.top ?? 0) - (box?.top ?? 0)).toBeGreaterThan(20);
  },
);

describe('the height of a high question', () => {
  const asks = <Asks ask={{ question: lines }} />;

  test('is 45 % of the window, or the share of the application', async () => {
    await page.viewport(900, 800);
    await render(asks);
    expect(partHeight()).toBeCloseTo(360, 0);
    find('.nd-composer').style.setProperty('--nd-ask-share', '0.3');
    expect(partHeight()).toBeCloseTo(240, 0);
  });

  test('is a part of the pane, and with a keyboard of what is in view', async () => {
    await page.viewport(900, 1000);
    await render(
      <Place height={600} sized>
        {asks}
      </Place>,
    );
    expect(partHeight()).toBeCloseTo(270, 0);
    find('.nd-composer').style.setProperty('--nd-composer-view', '500px');
    expect(partHeight()).toBeCloseTo(225, 0);
    find('.nd-composer').style.setProperty('--nd-composer-view', '900px');
    expect(partHeight()).toBeCloseTo(270, 0);
  });
});

describe('a sign that more of the question is below', () => {
  const more = page.getByText('More below');
  test.each([
    [900, 700],
    [390, 700],
  ])('shows until the end, %i x %i', async (width, height) => {
    await page.viewport(width, height);
    const screen = await render(<Asks ask={{ question: lines, field: false }} />);
    await expect.element(more).toBeVisible();
    const above = find('.nd-composer-above');
    expect(above.scrollTop).toBe(0);
    await more.click();
    expect(above.scrollTop).toBeGreaterThan(40);
    expect(answer).not.toHaveBeenCalled();
    above.scrollTo({ top: above.scrollHeight });
    await expect.element(more).not.toBeVisible();
    await expectNoFaults();
    await screen.rerender(<Asks />);
    await expect.element(more).not.toBeVisible();
  });
});

test.each([
  [390, 'ltr'],
  [900, 'rtl'],
] as const)('a question that is all in the head shows each word, %i px, %s', async (width, dir) => {
  await page.viewport(width, 700);
  document.documentElement.dir = dir;
  onTestFinished(() => document.documentElement.removeAttribute('dir'));
  const text =
    'Which name do you want for the new branch of the release that goes out on Friday, and for the two branches after it?';
  const live = { ...waits, text };
  // Without a question, the line cuts its text.
  const screen = await render(<Asks live={live} ask={null} />);
  const shown = find('.nd-live-text');
  const start = shown.getBoundingClientRect();
  const row = find('.nd-live-row').offsetHeight;
  await screen.rerender(<Asks live={live} ask={{ question: null }} />);
  const now = shown.getBoundingClientRect();
  const line = find('.nd-live-line');
  expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
  expect(now.bottom).toBeLessThanOrEqual(line.getBoundingClientRect().bottom);
  // The first line keeps its place, and the mark and the state stand at it. The time comes after the last word.
  const middle = ({ top, height }: DOMRect): number => top + height / 2;
  const [first] = shown.getClientRects();
  for (const part of [
    first,
    ...['.nd-live-state', '.nd-live .nd-dot'].map((one) => find(one).getBoundingClientRect()),
  ])
    expect(part && Math.abs(middle(part) - middle(start))).toBeLessThan(2.5);
  expect(find('.nd-live-time').getBoundingClientRect().bottom).toBeGreaterThan(now.bottom - 5);
  if (width === 390) expect(now.height).toBeGreaterThan(start.height * 2);
  else expect(find('.nd-live-row').offsetHeight).toBe(row);
  await expectNoFaults();
});

test('a question that is all in the head has no empty strip', async () => {
  const screen = await render(<Asks ask={{ question: null }} />);
  expect(document.querySelector('.nd-composer-above')).toBeNull();
  const { height } = find('.nd-composer').getBoundingClientRect();
  await screen.rerender(<Asks ask={{ question: <Nothing /> }} />);
  expect(find('.nd-composer').getBoundingClientRect().height).toBe(height);
  await screen.rerender(<Asks />);
  expect(find('.nd-composer').getBoundingClientRect().height).toBeGreaterThan(height + 20);
});

test('a question with a new key starts at its start', async () => {
  const screen = await render(keyed('one'));
  const above = find('.nd-composer-above');
  above.scrollTo({ top: 200 });
  await screen.rerender(keyed('one'));
  expect(above.scrollTop).toBe(200);
  await screen.rerender(keyed('two'));
  expect(find('.nd-composer-above').scrollTop).toBe(0);
});

test('a note keeps each space', async () => {
  expect(await noteWidth('git  push')).toBeGreaterThan(await noteWidth('git push'));
});

test('a question without files refuses a drop, without a button', async () => {
  await render(<Asks filesOff="An answer takes no files." />);
  expect(document.querySelector('.nd-composer input[type=file]')).toBeNull();
  expect(find('.nd-composer-foot').querySelectorAll('button')).toHaveLength(2);
  const files = new DataTransfer();
  files.items.add(new File(['a'], 'a.txt'));
  const drag = (kind: string): boolean =>
    find('.nd-composer').dispatchEvent(
      new DragEvent(kind, { dataTransfer: files, bubbles: true, cancelable: true }),
    );
  // `false`: the browser does not open the file.
  expect(drag('dragover')).toBe(false);
  await expect.element(page.getByText('An answer takes no files.')).toBeVisible();
  expect(drag('drop')).toBe(false);
  await expect.element(page.getByText('An answer takes no files.')).toBeVisible();
});

test('the stop button says what it stops, that it stops now, and why it is off', async () => {
  const stops = vi.fn<() => void>();
  const asks = (stop?: ComposerProps['stop']): ReactElement => (
    <Asks running onStop={stops} {...(stop && { stop })} />
  );
  const screen = await render(asks({ label: 'Stop turn' }));
  await button('Stop turn').click();
  expect(stops).toHaveBeenCalledTimes(1);
  await screen.rerender(asks({ label: 'Stop turn', busy: true }));
  await expect.element(button('Stop turn')).toHaveAttribute('aria-busy', 'true');
  // A screen reader hears it, and a press shows it.
  await expect.poll(said).toContain('It stops now.');
  const tip = page.getByRole('tooltip');
  await button('Stop turn').click({ force: true });
  await expect.element(tip).toHaveTextContent('It stops now.');
  await userEvent.keyboard('{Escape}');
  const reason = 'The server does not answer.';
  await screen.rerender(asks({ reason }));
  await expect.element(tip).not.toBeInTheDocument();
  // After a press, and when a person comes to it with the Tab key
  await button('Stop').click({ force: true });
  await expect.element(tip).toHaveTextContent(reason);
  await expect.element(button('Stop')).toHaveAccessibleDescription(reason);
  await userEvent.keyboard('{Escape}');
  await expect.element(tip).not.toBeInTheDocument();
  button('Stop').element().focus();
  await userEvent.tab({ shift: true });
  await userEvent.tab();
  await expect.element(button('Stop')).toHaveFocus();
  await expect.element(tip).toHaveTextContent(reason);
  expect(stops).toHaveBeenCalledTimes(1);
  await expectNoFaults();
});

const edge = (): string => getComputedStyle(find('.nd-composer-above')).backgroundImage;

test('a line stands above the buttons only while a question without a text scrolls', async () => {
  const screen = await render(<Asks ask={{ field: false }} />);
  expect(edge()).toBe('none');
  await screen.rerender(<Asks ask={{ field: false, question: lines }} />);
  await expect.poll(edge).toContain('gradient');
});

describe('a screen reader', () => {
  test('hears a new question one time, and not the one from the start', async () => {
    // The words of the test before go away.
    await expect.poll(said, { timeout: 4000 }).toEqual([]);
    const screen = await render(<Asks />);
    await wait(200);
    expect(said()).toEqual([]);
    await screen.rerender(<Asks of="two" live={{ ...waits, text: 'Write a file' }} />);
    await expect.poll(said).toEqual(['Permission: Write a file']);
    await expect.poll(said, { timeout: 4000 }).toEqual([]);
    // The same question again, for example with a new time.
    await screen.rerender(<Asks of="two" live={{ ...waits, time: '4m', text: 'Write a file' }} />);
    await wait(200);
    expect(said()).toEqual([]);
    // Without a line, it hears the question itself.
    await screen.rerender(<Asks of="three" live={undefined} />);
    await expect.poll(said).toEqual(['Look at three']);
  });

  test('hears a new note one time, and not each step to it', { timeout: 15_000 }, async () => {
    await expect.poll(said, { timeout: 4000 }).toEqual([]);
    const heard = new Set<string>();
    // A browser with much work lets a timer wait for a second, and the words are only a moment in the page.
    const look = new MutationObserver(() => said().forEach((one) => heard.add(one)));
    look.observe(document.body, { characterData: true, childList: true, subtree: true });
    onTestFinished(() => look.disconnect());
    const screen = await render(noted('0 of 6 answered'));
    await wait(1200);
    for (const count of [1, 2, 3]) {
      await screen.rerender(noted(`${String(count)} of 6 answered`));
      await wait(100);
    }
    await expect.poll(said, { timeout: 4000 }).toEqual(['3 of 6 answered']);
    // The note of a new question is no news.
    await screen.rerender(noted('0 of 2 answered', 'two'));
    await wait(1200);
    expect([...heard]).toEqual(['3 of 6 answered', 'Permission: Run a command']);
  });

  test('hears the name of a question that scrolls', async () => {
    await render(<Asks ask={{ question: lines, field: false }} />);
    const box = page.getByRole('group', { name: 'Details of the question' });
    await expect.element(box).toHaveAttribute('tabindex', '0');
    await userEvent.tab();
    await expect.element(box).toHaveFocus();
  });

  test('knows what the buttons are about', async () => {
    const screen = await render(<Asks />);
    // The person heard the question when it came, so the groups do not say it again.
    await expect.element(page.getByRole('group', { name: 'Permission', exact: true })).toBeVisible();
    await expect
      .element(page.getByRole('group', { name: 'Details of the question' }))
      .not.toBeInTheDocument();
    await expectNoFaults();
    await screen.rerender(<Asks live={{ state: 'Question', tone: 'attention' }} />);
    await expect.element(page.getByRole('group', { name: 'Question', exact: true })).toBeVisible();
    await expectNoFaults();
  });
});

describe('a question with fields', () => {
  const versions = [
    { value: 'small', label: '2.4.1' },
    { value: 'large', label: '2.5.0' },
  ];
  const form = {
    question: (
      <>
        <TextInput aria-label="Name" />
        <RadioGroup aria-label="Version" options={versions} defaultValue="small" />
      </>
    ),
    field: false,
  };
  const yes = <Button type="submit">Answer</Button>;

  test.each(['{Control>}{Enter}{/Control}', '{Meta>}{Enter}{/Meta}'])(
    'goes out with its button and with %s, and not with Enter',
    async (keys) => {
      await render(<Asks ask={{ ...form, yes }} />);
      await settled();
      for (const control of [
        page.getByRole('textbox', { name: 'Name' }),
        page.getByRole('radio', { name: '2.4.1' }),
      ]) {
        control.element().focus();
        await userEvent.keyboard('{Enter}');
        expect(answer).not.toHaveBeenCalled();
        await userEvent.keyboard(keys);
        expect(answer).toHaveBeenCalledExactlyOnceWith('one: text ');
        answer.mockClear();
      }
      await button('Answer').click();
      expect(answer).toHaveBeenCalledExactlyOnceWith('one: text ');
    },
  );

  test('its keys press no button that is off or that does not send', async () => {
    const screen = await render(
      <Asks
        ask={{
          ...form,
          yes: (
            <Button type="submit" disabled>
              Answer
            </Button>
          ),
        }}
      />,
    );
    await settled();
    page.getByRole('textbox', { name: 'Name' }).element().focus();
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await screen.rerender(<Asks ask={form} />);
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    expect(answer).not.toHaveBeenCalled();
  });
});

const drawn = vi.fn<(version: string) => void>();
const Large = ({ version, files }: { version: string; files: readonly string[] }): ReactElement => {
  drawn(version);
  return <p>{[version, ...files].join(' ')}</p>;
};
const Page = (): ReactElement => {
  const [text, setText] = useState('');
  const version = text.includes('!') ? 'new' : 'old';
  return (
    <Asks
      value={text}
      onValueChange={setText}
      ask={{ question: <Large version={version} files={['a.ts', 'b.ts']} /> }}
    />
  );
};

test('a new question starts at its start, with nothing of the one before', async () => {
  const question = (
    <>
      <TextInput aria-label="Name" />
      {lines}
    </>
  );
  const screen = await render(<Asks ask={{ question }} />);
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('one');
  find('.nd-composer-above').scrollTo({ top: 400, behavior: 'instant' });
  await screen.rerender(<Asks of="two" ask={{ question }} />);
  await expect.element(name).toHaveValue('');
  expect(find('.nd-composer-above').scrollTop).toBe(0);
});

test('a letter in the draft of the application does not draw the question again', async () => {
  await render(<Page />);
  await field.click();
  drawn.mockClear();
  await userEvent.keyboard('ten letter');
  expect(drawn).not.toHaveBeenCalled();
  // What really changes comes in.
  await userEvent.keyboard('!');
  await expect.element(page.getByText('new a.ts b.ts')).toBeVisible();
});

test.each(['{Enter}', 'press'])(
  'a text that belongs to the question goes with the first press: %s',
  async (way) => {
    const yes = <Button type="submit">Send again</Button>;
    const screen = await render(<Asks ask={null} defaultValue="My message" />);
    await field.click();
    await screen.rerender(<Asks of="two" ask={{ yes, draft: 'known' }} />);
    const send = async (): Promise<void> => {
      if (way === 'press') click(button('Send again').element());
      else await userEvent.keyboard(way);
    };
    // The first half second is for the question also here.
    await send();
    expect(answer).not.toHaveBeenCalled();
    await expect.element(page.getByText(sign)).toBeVisible();
    await settled();
    await screen.rerender(<Asks of="three" ask={{ yes, draft: 'known' }} />);
    await settled();
    await send();
    expect(answer.mock.calls).toEqual([['three: text My message']]);
  },
);

const sees = async (is: boolean): Promise<void> =>
  is
    ? expect.element(page.getByText(sign)).toBeVisible()
    : expect.element(page.getByText(sign)).not.toBeInTheDocument();

test('the sign goes when a press counts, when the text changes, and when the question goes', async () => {
  // The application has the text, and its question stays open while the person sends a message.
  const sent = vi.fn<(text: string) => void>();
  const view = (value: string, of: string | null = 'one'): ReactElement => (
    <Asks
      value={value}
      onValueChange={() => undefined}
      onSend={sent}
      {...(of === null ? { ask: null } : { of })}
    />
  );
  const early = (): void => void press(field.element(), false);
  const screen = await render(view('My words', null));
  await screen.rerender(view('My words'));
  early();
  await sees(true);
  expect(sent).not.toHaveBeenCalled();
  await settled();
  press(field.element(), false);
  expect(sent).toHaveBeenCalledExactlyOnceWith('My words');
  // The application did not take the text away yet.
  await sees(false);

  await screen.rerender(view('My words', 'two'));
  early();
  await sees(true);
  await screen.rerender(view('', 'two'));
  await sees(false);

  await screen.rerender(view('More', 'three'));
  early();
  await sees(true);
  await screen.rerender(view('More', null));
  await sees(false);
  // The same question again is not the one of the early press.
  await screen.rerender(view('More', 'three'));
  await sees(false);
  expect(sent).toHaveBeenCalledOnce();
});

test('a text for the question before asks for a second press, also much later', async () => {
  const screen = await render(<Asks />);
  await field.click();
  await userEvent.keyboard('the old file');
  await screen.rerender(<Asks of="two" />);
  await settled();
  await userEvent.keyboard(' please{Enter}');
  expect(answer).not.toHaveBeenCalled();
  await expect.element(page.getByText(sign)).toBeVisible();
  await userEvent.keyboard('{Enter}');
  expect(answer).toHaveBeenCalledExactlyOnceWith('two: text the old file please');
  // A text that began with this question goes out at once.
  await userEvent.keyboard('more{Enter}');
  expect(answer).toHaveBeenLastCalledWith('two: text more');
});
