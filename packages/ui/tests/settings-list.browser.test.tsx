import { useState, type ReactElement } from 'react';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, GitBranchIcon, List, ListCell, ListItem, Switch, type Answer } from '../src/index.ts';
import { finger, small } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

const nothing = (): void => undefined;
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const heights = (selector: string): number[] =>
  all(selector).map((element) => Math.round(element.getBoundingClientRect().height * 10) / 10);
const button = (name: string | RegExp) => page.getByRole('button', { name });
const middle = (element: Element): [number, number] => {
  const { top, bottom, right } = element.getBoundingClientRect();
  return [Math.round((top + bottom) / 2), Math.round(right)];
};

const largeLetters = (): void => {
  document.documentElement.style.fontSize = '200%';
  onTestFinished(() => {
    document.documentElement.style.removeProperty('font-size');
  });
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

const files = ['one', 'two', 'three'] as const;

function Files({ remove }: { remove?: () => void }): ReactElement {
  const [asks, setAsks] = useState<string | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  return (
    <List columns aria-label="Files">
      {files.map((name, at) => (
        <ListItem
          key={name}
          title={name}
          cells={
            <>
              <ListCell width="l" tone="warning">
                Not saved
              </ListCell>
              <ListCell width="s" numeric share={0.5}>
                {at} MB
              </ListCell>
            </>
          }
          actions={
            <Button
              size="small"
              aria-label={`${at === 1 ? 'Remove all of it' : 'Remove'}: ${name}`}
              onClick={() => setAsks(name)}
            >
              {at === 1 ? 'Remove all of it' : 'Remove'}
            </Button>
          }
          question={
            asks === name
              ? {
                  title: 'It is lost then.',
                  actions: (
                    <Button
                      size="small"
                      onClick={() => {
                        remove?.();
                        setAsks(null);
                        setGone(name);
                      }}
                    >
                      Lose it
                    </Button>
                  ),
                  onCancel: () => setAsks(null),
                }
              : null
          }
          gone={
            gone === name
              ? { text: 'Removed', onUndo: () => setGone(null), onEnd: () => setGone('never') }
              : null
          }
        >
          {name}.txt
        </ListItem>
      ))}
    </List>
  );
}

/** An application that puts a row at the end when it comes back. */
function Moves({ onPress }: { onPress: (name: string) => void }): ReactElement {
  const [order, setOrder] = useState(() => Array.from({ length: 40 }, (_, at) => String(at)));
  const [gone, setGone] = useState<string>();
  const undo = (name: string): void => {
    setOrder([...order.filter((one) => one !== name), name]);
    setGone(undefined);
  };
  return (
    <List columns aria-label="Files">
      {order.map((name) => (
        <ListItem
          key={name}
          title={`File ${name}`}
          actions={
            <Button
              size="small"
              onClick={() => {
                onPress(name);
                setGone(name);
              }}
            >
              Remove {name}
            </Button>
          }
          gone={gone === name ? { text: 'Removed', onUndo: () => undo(name) } : null}
        />
      ))}
    </List>
  );
}

describe('a list with columns', () => {
  test('its columns stand below each other, also the buttons', async () => {
    await render(<Files />);
    for (const cell of ['.nd-list-cell[data-width="l"]', '.nd-list-cell[data-width="s"]'])
      expect(new Set(all(cell).map((one) => Math.round(one.getBoundingClientRect().left))).size).toBe(1);
    expect(new Set(all('.nd-list-item .nd-button').map((one) => middle(one)[1])).size).toBe(1);
    expect(new Set(heights('.nd-list-item'))).toEqual(new Set([53]));
    await expectNoFaults();
  });

  test('a compact height is 40 px', async () => {
    await render(
      <List columns dense>
        <ListItem title="one" actions={<Button size="small">Open</Button>} />
      </List>,
    );
    expect(heights('.nd-list-item')).toEqual([41]);
  });

  test('a number stands on the line of the title in a narrow place', async () => {
    await page.viewport(360, 700);
    await render(
      <List columns dense>
        <ListItem
          title="one"
          cells={
            <>
              <ListCell>State</ListCell>
              <ListCell numeric>12 MB</ListCell>
            </>
          }
        />
      </List>,
    );
    const [title, size] = [...all('.nd-list-body'), ...all('.nd-list-cell[data-numeric]')].map(
      (one) => one.getBoundingClientRect().top,
    );
    expect(Math.abs((title ?? 0) - (size ?? 100))).toBeLessThan(2);
  });

  test('a narrow place cuts nothing', async () => {
    await page.viewport(360, 700);
    await render(<Files />);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    const [title, state] = [all('.nd-list-title')[0], all('.nd-list-cell[data-width="l"]')[0]];
    expect(state?.getBoundingClientRect().left).toBe(title?.getBoundingClientRect().left);
    await expectNoFaults();
  });

  test('with letters of 200 % on a phone, no word breaks into its letters', async () => {
    await page.viewport(390, 700);
    largeLetters();
    await render(<Files />);
    const [text] = all('.nd-list-body');
    const left = text?.getBoundingClientRect().left;
    for (const [selector, height] of [
      ['.nd-list-cell[data-numeric]', 60],
      ['.nd-button', 70],
    ] as const) {
      const [one] = all(selector);
      expect(one?.offsetHeight).toBeLessThan(height);
      expect(one?.getBoundingClientRect().left).toBe(left);
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  });

  test.each([736, 640, 360, 320])('a long button leaves room for the title, in %s px', async (width) => {
    await page.viewport(width, 700);
    await render(
      <List columns aria-label="Branches">
        <ListItem
          mark={<GitBranchIcon />}
          title="Verification settings"
          cells={
            <>
              <ListCell width="l">Not saved</ListCell>
              <ListCell width="s" numeric>
                1 GB
              </ListCell>
            </>
          }
          actions={<Button size="small">Überprüfungsschranke für Arbeitsverzeichnisse</Button>}
        >
          app/verification
        </ListItem>
      </List>,
    );
    expect(all('.nd-list-body')[0]?.offsetWidth).toBeGreaterThanOrEqual(128);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    const [item, action] = [...all('.nd-list-item'), ...all('.nd-button')].map((one) =>
      one.getBoundingClientRect(),
    );
    expect(action?.right).toBeLessThanOrEqual((item?.right ?? 0) + 0.5);
    expect(all('.nd-button')[0]?.scrollWidth).toBeLessThanOrEqual(all('.nd-button')[0]?.offsetWidth ?? 0);
  });

  test('the safe button stands where the first press was, and the focus goes there and back', async () => {
    await render(<Files />);
    const before = middle(button('Remove: one').element());
    await button('Remove: one').click();
    const keep = button('Cancel: It is lost then.');
    await expect.element(keep).toHaveFocus();
    expect(middle(keep.element())).toEqual(before);
    await expect.element(page.getByRole('group', { name: 'It is lost then.' })).toBeVisible();
    await expectNoFaults();
    // A second press in the same place does no harm.
    await userEvent.keyboard('{Enter}');
    await expect.element(button('Remove: one')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(keep).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(button('Remove: one')).toHaveFocus();
  });

  test('a row that is gone keeps its place with "Undo"', async () => {
    const remove = vi.fn<() => void>();
    await render(<Files remove={remove} />);
    const before = heights('.nd-list-item');
    await button('Remove all of it: two').click();
    await button('Lose it').click();
    expect(remove).toHaveBeenCalledTimes(1);
    const undo = button('Undo: Removed');
    await expect.element(undo).toHaveFocus();
    expect(heights('.nd-list-item')).toEqual(before);
    await expectNoFaults();
    await undo.click();
    await expect.element(button('Remove all of it: two')).toHaveFocus();
  });

  test('a row that comes back at a different place comes into view, and a second click presses nothing', async () => {
    const pressed = vi.fn<(name: string) => void>();
    await render(<Moves onPress={pressed} />);
    await button('Remove 2').click();
    await button('Undo: Removed').dblClick();
    const back = button('Remove 2');
    await expect.element(back).toHaveFocus();
    const { top, bottom } = back.element().getBoundingClientRect();
    expect([top >= 0, bottom <= window.innerHeight]).toEqual([true, true]);
    expect(back.element().closest('.nd-list-item')?.hasAttribute('data-nd-flash')).toBe(true);
    expect(pressed.mock.calls).toEqual([['2']]);
    await expectNoFaults();
  });

  test('it goes after 8 seconds, but not below the pointer', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const gone = vi.fn<() => void>();
    const screen = await render(
      <List columns>
        <ListItem title="one" gone={{ text: 'Removed', onUndo: nothing, onEnd: gone }} />
      </List>,
    );
    const list = document.querySelector('.nd-list');
    list?.dispatchEvent(new PointerEvent('pointerenter'));
    vi.advanceTimersByTime(9000);
    expect(gone).not.toHaveBeenCalled();
    // The focus came with a press, so it does not hold the row.
    document.dispatchEvent(new PointerEvent('pointerdown'));
    list?.dispatchEvent(new PointerEvent('pointerleave'));
    expect(gone).toHaveBeenCalledTimes(1);
    await screen.unmount();
  });
});

const answers: Record<'saving' | 'saved' | 'refused', Answer> = {
  saving: { kind: 'saving' },
  saved: { kind: 'saved', onUndo: nothing },
  refused: { kind: 'refused', text: 'Not saved. It is still off.', onRetry: nothing },
};

function Servers({ answer, columns }: { answer?: Answer | null; columns: boolean }): ReactElement {
  const rows = (
    <>
      {['one', undefined].map((text) => (
        <ListItem
          key={text ?? 'none'}
          mark={<GitBranchIcon />}
          title={`Server ${text ?? 'two'}`}
          cells={
            columns ? (
              <>
                <ListCell>Local</ListCell>
                <ListCell numeric>12</ListCell>
              </>
            ) : undefined
          }
          actions={<Switch aria-label={`Use ${text ?? 'two'}`} />}
          answer={answer}
        >
          {text}
        </ListItem>
      ))}
    </>
  );
  return columns ? <List columns>{rows}</List> : <List>{rows}</List>;
}

/** Where the parts of each row are, from the top of the row. */
const placesInRows = (): number[][] =>
  all('.nd-list-item').flatMap((row) => {
    const { top } = row.getBoundingClientRect();
    return ['.nd-list-title', '.nd-list-text', '.nd-list-cell', '.nd-switch'].flatMap((one) =>
      [...row.querySelectorAll(one)].map((part) => {
        const box = part.getBoundingClientRect();
        return [box.left, box.top - top, box.width, box.height].map(Math.round);
      }),
    );
  });

test.each([900, 360])('a form in the place of a row has the width of the list, in %s px', async (width) => {
  await page.viewport(width, 700);
  await render(
    <List columns aria-label="Hosts">
      <ListItem mark={<GitBranchIcon />} title="one" cells={<ListCell>Works</ListCell>} />
      <ListItem title={null}>
        <form aria-label="A new host">
          <Button>Add it</Button>
        </form>
      </ListItem>
      <ListItem mark={<GitBranchIcon />} title="two" cells={<ListCell>Works</ListCell>} />
    </List>,
  );
  const [list, form] = [...all('.nd-list'), ...all('form')].map((one) => one.getBoundingClientRect());
  expect([form?.left, form?.width]).toEqual([list?.left, list?.width]);
  // The lines of the list are above and below it.
  const lines = all('.nd-list-item').map((one) => getComputedStyle(one).borderBlockStartWidth);
  expect(new Set(lines)).toEqual(new Set(['1px']));
  await expectNoFaults();
});

const checks = [
  ['Runtime', 'Running.'],
  ['Program', `1.0.130 is installed. ${'It needs 1.0.127 or a newer one. '.repeat(8)}`],
  ['Sign-in', 'Signed in as octocat.'],
] as const;

const showChecks = async (list: { lines?: boolean } = {}, container?: HTMLElement): Promise<void> => {
  await render(
    <List compact="tight" {...list} aria-label="Checks">
      {checks.map(([name, text]) => (
        <ListItem key={name} mark={<GitBranchIcon />} title={name}>
          {text}
        </ListItem>
      ))}
    </List>,
    container && { container },
  );
};
const lefts = (selector: string): number[] =>
  all(selector).map((one) => Math.round(one.getBoundingClientRect().left));

const styleOf = (selector: string, at = 0): CSSStyleDeclaration | undefined => {
  const element = all(selector)[at];
  return element && getComputedStyle(element);
};

test.each([false, true])(
  'in a column of 275 px, two controls stand beside the words, compact: %s',
  async (compact) => {
    await page.viewport(275, 700);
    await render(
      <List compact={compact} aria-label="Servers">
        <ListItem
          mark={<GitBranchIcon />}
          title="Tools"
          actions={
            <>
              <Button size="small">Restart</Button>
              <Switch aria-label="Tools" />
            </>
          }
        >
          The server did not start
        </ListItem>
      </List>,
    );
    const [words, controls] = [...all('.nd-list-body'), ...all('.nd-list-actions')].map((one) =>
      one.getBoundingClientRect(),
    );
    expect(controls?.left).toBeGreaterThanOrEqual(words?.right ?? 275);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(275);
  },
);

describe('a tight list with a text', () => {
  test('the text stands beside the title in one line, and a row keeps its height', async () => {
    await showChecks({ lines: true });
    expect(heights('.nd-list-item')).toEqual([28, 28, 28]);
    const [title = 0] = lefts('.nd-list-title');
    expect(lefts('.nd-list-text')).toEqual([title + 228, title + 228, title + 228]);
    expect(styleOf('.nd-list-title')?.fontWeight).toBe('500');
    expect(all('.nd-list-item').map((row) => getComputedStyle(row).borderTopWidth)).toEqual([
      '1px',
      '1px',
      '1px',
    ]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(900);
    await expectNoFaults();
  });

  test('without lines, a row stays 24 px', async () => {
    await showChecks();
    expect(heights('.nd-list-item')).toEqual([24, 24, 24]);
  });

  test('the pointer shows the words of a text that is cut', async () => {
    await showChecks({ lines: true });
    for (const text of all('.nd-list-text')) await userEvent.hover(text);
    expect(all('.nd-list-text').map((one) => one.title)).toEqual(['', checks[1][1], '']);
  });

  test.each([390, 600])('in a narrow place, each text stands below its title: %s px', async (width) => {
    const place = document.createElement('div');
    place.style.inlineSize = `${String(width)}px`;
    document.body.append(place);
    onTestFinished(() => place.remove());
    await showChecks({ lines: true }, place);
    expect(lefts('.nd-list-text')).toEqual(lefts('.nd-list-title'));
    expect(heights('.nd-list-item')).toEqual([46, 46, 46]);
  });

  test.runIf(navigator.userAgent.includes('Chrome'))('a finger gets all words of the text', async () => {
    await page.viewport(390, 700);
    await finger(true);
    onTestFinished(() => finger(false));
    await showChecks({ lines: true });
    expect(all('.nd-list-text').every((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
    expect(heights('.nd-list-item')[1]).toBeGreaterThan(60);
  });

  test('with letters of 200 % on a phone, the title stays beside its mark', async () => {
    await page.viewport(358, 700);
    largeLetters();
    await showChecks({ lines: true });
    const mark = all('.nd-list-mark')[0]?.getBoundingClientRect();
    expect(lefts('.nd-list-title')[0]).toBeGreaterThan(mark?.right ?? 358);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(358);
  });

  test('a list of titles has no line above it, and a normal weight', async () => {
    await render(
      <List compact="tight" lines aria-label="Files">
        <ListItem title="one.txt" />
        <ListItem title={null}>
          Two <b>words</b>
        </ListItem>
      </List>,
    );
    expect(heights('.nd-list-item')[1]).toBe(28);
    expect(styleOf('.nd-list-item')?.borderTopWidth).toBe('0px');
    expect(styleOf('.nd-list-title')?.fontWeight).toBe('400');
    expect(styleOf('.nd-list-body', 1)?.display).toBe('block');
  });
});

describe('an answer in a row', () => {
  test.each([
    [900, true],
    [360, true],
    [900, false],
    [360, false],
  ])('moves nothing in the row, in %s px, with columns: %s', async (width, columns) => {
    await page.viewport(width, 700);
    const screen = await render(<Servers columns={columns} answer={null} />);
    const [places, high] = [placesInRows(), heights('.nd-list-item')];
    for (const [kind, answer] of Object.entries(answers)) {
      await screen.rerender(<Servers columns={columns} answer={answer} />);
      expect(placesInRows()).toEqual(places);
      // In columns with much room, only a reason has a line of its own.
      if (columns && width === 900 && kind !== 'refused') expect(heights('.nd-list-item')).toEqual(high);
      else expect(heights('.nd-list-item')[0]).toBeGreaterThan((high[0] ?? 0) + 20);
      const [reply, title, text] = ['.nd-reply', '.nd-list-title', '.nd-list-text'].map((one) =>
        all(one)[0]?.getBoundingClientRect(),
      );
      const isBeside = (reply?.left ?? 0) >= (title?.right ?? Infinity);
      expect(isBeside || (reply?.top ?? 0) >= (text?.bottom ?? Infinity)).toBe(true);
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    await expectNoFaults();
    await screen.rerender(<Servers columns={columns} answer={null} />);
    expect(heights('.nd-list-item')).toEqual(high);
  });

  test('a row without an answer keeps its places in a list that has one', async () => {
    const screen = await render(<Servers columns />);
    const before = placesInRows();
    await screen.rerender(<Servers columns answer={null} />);
    expect(placesInRows()).toEqual(before);
  });

  test('a screen reader hears it with the title, and "Undo" gives the focus back', async () => {
    const screen = await render(<Servers columns answer={null} />);
    await screen.rerender(<Servers columns answer={answers.saved} />);
    await expect
      .poll(() => document.querySelector('[role="status"]')?.textContent)
      .toMatch(/Server (one|two): Saved/);
    const undo = button('Undo').first();
    await expect.element(undo).toHaveAccessibleDescription('Server one');
    await undo.click();
    await expect.element(page.getByRole('switch', { name: 'Use one' })).toHaveFocus();
  });
});

test.runIf(navigator.userAgent.includes('Chrome'))('a finger has 44 px', async () => {
  await finger(true);
  onTestFinished(() => finger(false));
  await render(<Files />);
  expect(small()).toEqual([]);
});

test.runIf(navigator.userAgent.includes('Chrome'))(
  'a number and the control below it do not share an area',
  async () => {
    await page.viewport(360, 700);
    await finger(true);
    onTestFinished(() => finger(false));
    await render(
      <List columns aria-label="Servers">
        {['one', 'two', 'three'].map((name) => (
          <ListItem
            key={name}
            title={name}
            cells={
              <ListCell numeric>
                <Button variant="link">12 tools</Button>
              </ListCell>
            }
            actions={<Switch aria-label={`Use ${name}`} />}
          >
            {name === 'two' ? undefined : 'Local'}
          </ListItem>
        ))}
      </List>,
    );
    expect(small()).toEqual([]);
  },
);

test.runIf(navigator.userAgent.includes('Chrome'))(
  'a number for a finger does not move the text away from its title',
  async () => {
    await page.viewport(360, 700);
    await finger(true);
    onTestFinished(() => finger(false));
    await render(
      <List columns aria-label="Models">
        <ListItem
          title="Large"
          cells={
            <>
              <ListCell width="l">large-2</ListCell>
              <ListCell numeric>
                <Button variant="link">12 tools</Button>
              </ListCell>
            </>
          }
          actions={<Switch aria-label="Use Large" />}
        />
      </List>,
    );
    const [title, id] = ['.nd-list-title', '.nd-list-cell'].map((one) =>
      all(one)[0]?.getBoundingClientRect(),
    );
    expect((id?.top ?? 0) - (title?.bottom ?? 0)).toBeLessThan(8);
    expect(small()).toEqual([]);
  },
);

function Hosts(): ReactElement {
  const [asks, setAsks] = useState(false);
  return (
    <List>
      <ListItem
        title="git.example.org"
        actions={
          <>
            <Button size="small">Edit</Button>
            <Button size="small" onClick={() => setAsks(true)}>
              Remove…
            </Button>
          </>
        }
        question={
          asks
            ? { title: 'Remove it?', actions: <Button>Remove</Button>, onCancel: () => setAsks(false) }
            : null
        }
      />
    </List>
  );
}

test('after Cancel, the focus is on the button that asked', async () => {
  await render(<Hosts />);
  for (const end of ['{Enter}', '{Escape}']) {
    button('Remove…').element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(button('Cancel: Remove it?')).toHaveFocus();
    await userEvent.keyboard(end);
    await expect.element(button('Remove…')).toHaveFocus();
  }
});

function Hosted({ gone }: { gone: boolean }): ReactElement {
  return (
    <List columns>
      {['one', 'two'].map((name) => (
        <ListItem
          key={name}
          title={name}
          gone={gone && name === 'one' ? { text: 'Removed', onUndo: nothing } : null}
        />
      ))}
    </List>
  );
}

const titles = (): number[] => all('.nd-list-title').map((one) => one.getBoundingClientRect().left);

test('a row without a mark that is gone keeps the place of its words', async () => {
  const screen = await render(<Hosted gone={false} />);
  const before = titles();
  await screen.rerender(<Hosted gone />);
  expect(titles()).toEqual(before);
});
