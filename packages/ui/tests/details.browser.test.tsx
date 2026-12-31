// Small things that a person with a keyboard, a phone or a slow server needs.
import { useRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Banner,
  Button,
  CopyButton,
  Dialog,
  IconLink,
  Note,
  Row,
  RowList,
  SettingsIcon,
  SkipLink,
  Stack,
  TextInput,
  toast,
  Toaster,
  Workspace,
} from '../src/index.ts';
import { finger } from './finger.ts';
import { wait } from './popups.tsx';
import { expectNoFaults, setLook } from './setup.ts';

const button = (name: string) => page.getByRole('button', { name, exact: true });
const box = (selector: string): DOMRect => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
};

/** A promise that the test ends. */
function later(): { text: Promise<string>; come: (text: string) => void; fail: () => void } {
  let come: (text: string) => void = vi.fn<(text: string) => void>();
  let fail: () => void = vi.fn<() => void>();
  const text = new Promise<string>((resolve, reject) => {
    come = resolve;
    fail = () => reject(new Error('no server'));
  });
  return { text, come, fail };
}

/** The clipboard of a browser, which waits for the text. */
function clipboard() {
  const got: string[] = [];
  const write = vi.spyOn(navigator.clipboard, 'write').mockImplementation(async ([item]) => {
    const blob = await item?.getType('text/plain');
    got.push((await blob?.text()) ?? '');
  });
  return { got, write };
}

function noText(): string {
  throw new Error('no text');
}

function MainPart(): ReactElement {
  const main = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={main} className="main-part" />
      <Toaster place="top" area={main} />
    </>
  );
}

function middleOfToaster(): number {
  const { left, right } = box('.nd-toaster');
  return (left + right) / 2;
}

async function show(place: 'top' | undefined, className?: string): Promise<void> {
  await render(<Toaster place={place} className={className} />);
  const close = [
    toast({ title: 'First message', timeout: 0 }),
    toast({ title: 'Second message', timeout: 0 }),
  ];
  onTestFinished(() => {
    for (const end of close) end();
  });
  await expect.element(page.getByText('Second message')).toBeVisible();
}

function style(css: string): void {
  const sheet = document.createElement('style');
  sheet.textContent = css;
  document.head.append(sheet);
  onTestFinished(() => sheet.remove());
}

const isOnTop = (element: Element): boolean => {
  const { left, top: y, width, height } = element.getBoundingClientRect();
  return document.elementFromPoint(left + width / 2, y + height / 2) === element;
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const noWords = (): string => {
  throw new Error('No text');
};

describe('CopyButton with words', () => {
  test('shows its label and then the result, and keeps its width', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const screen = await render(<CopyButton showLabel label="Copy code" text="abc" />);
    const worded = screen.getByRole('button');
    await expect.element(worded).toHaveAccessibleName('Copy code');
    const { width } = worded.element().getBoundingClientRect();
    // A test of an application has no CSS, and the name must be right there too.
    const read = (): string[] =>
      [...worded.element().querySelectorAll('.nd-copy-word:not([aria-hidden])')].map(
        (word) => word.textContent,
      );
    expect(read()).toEqual(['Copy code']);
    await worded.click();
    await expect.element(worded).toHaveAccessibleName('Copied');
    expect(read()).toEqual(['Copied']);
    expect(write).toHaveBeenCalledWith('abc');
    expect(worded.element().getBoundingClientRect().width).toBe(width);
    await screen.rerender(<CopyButton showLabel label="Copy code" text={noWords} />);
    await worded.click();
    await expect.element(worded).toHaveAccessibleName('Copy failed');
    expect(worded.element().getBoundingClientRect().width).toBe(width);
    await expectNoFaults();
    write.mockRestore();
  });
});

const said = (): DOMRect | undefined => document.querySelector('.nd-copy-said')?.getBoundingClientRect();

describe('CopyButton as an icon', () => {
  test.each([
    ['start', 'end'],
    ['end', 'start'],
  ])('at the %s of its box, the word stands at its %s, and nothing moves', async (place, side) => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await render(
      <Stack direction="row" justify={place === 'start' ? 'start' : 'between'}>
        {place === 'start' ? null : <span>Before</span>}
        <CopyButton text="abc" />
        {place === 'start' ? <span id="beside">After</span> : null}
      </Stack>,
    );
    const copy = button('Copy').element();
    const before = copy.getBoundingClientRect();
    const beside = document.querySelector('#beside')?.getBoundingClientRect().left;
    const { scrollWidth } = document.documentElement;
    await button('Copy').click();
    await expect.poll(said).toBeDefined();
    const word = said();
    expect(document.querySelector<HTMLElement>('.nd-copy-said')?.dataset['said']).toBe('Copied');
    if (side === 'end') expect(word?.left).toBeCloseTo(before.right, -1);
    else expect(word?.right).toBeCloseTo(before.left, -1);
    expect(copy.getBoundingClientRect().width).toBe(before.width);
    expect(document.querySelector('#beside')?.getBoundingClientRect().left).toBe(beside);
    expect(document.documentElement.scrollWidth).toBe(scrollWidth);
    // A screen reader hears it one time, and the name of the button stays.
    expect(document.querySelectorAll('[role=status]')).toHaveLength(1);
    await expect.element(button('Copy')).toHaveAccessibleName('Copy');
    await expectNoFaults();
    await expect.poll(said, { timeout: 2500 }).toBeUndefined();
    write.mockRestore();
  });
});

const colorOf = (value: string): string => {
  const probe = document.body.appendChild(document.createElement('i'));
  probe.style.color = value;
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
};

describe('the check mark of a CopyButton', () => {
  test.each([
    ['an icon', <CopyButton key="1" text="abc" />, true],
    ['words', <CopyButton key="2" showLabel text="abc" />, true],
    ['a primary button', <CopyButton key="3" showLabel variant="primary" text="abc" />, false],
  ] as const)('is green in %s', async (_, part, green) => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    onTestFinished(() => write.mockRestore());
    await render(part);
    await page.getByRole('button').click();
    await expect.poll(() => document.querySelector('.nd-copy-done')).not.toBeNull();
    const mark = document.querySelector('.nd-copy-done');
    if (!mark) throw new Error('No mark');
    expect(getComputedStyle(mark).color === colorOf('var(--nd-success)')).toBe(green);
  });
});

describe('CopyButton with a text that comes later', () => {
  const status = page.getByRole('status');

  test('gives the promise to the browser in the press, and says "Copied" only when it is true', async () => {
    const { got, write } = clipboard();
    const { text, come } = later();
    await render(<CopyButton text={() => text} />);
    // Safari permits it only before the event of the press ends.
    const steps: string[] = [];
    const start = (): number => steps.push('press');
    const end = (): number => steps.push(`end ${String(write.mock.calls.length)}`);
    window.addEventListener('click', start, { capture: true, once: true });
    window.addEventListener('click', end, { once: true });
    await button('Copy').click();
    expect(steps).toEqual(['press', 'end 1']);
    await expect.element(button('Copy')).toHaveAttribute('aria-busy', 'true');
    await expect.element(status).toHaveTextContent('Copying…');
    await wait(100);
    await expect.element(status).toHaveTextContent('Copying…');
    // More presses do not ask again.
    await userEvent.click(button('Copy'), { force: true });
    expect(write).toHaveBeenCalledOnce();
    come('from the server');
    await expect.element(status).toHaveTextContent('Copied');
    await expect.element(button('Copy')).not.toHaveAttribute('aria-busy');
    expect(got).toEqual(['from the server']);
  });

  test('says it if the text does not come', async () => {
    clipboard();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    const { text, fail } = later();
    await render(<CopyButton text={() => text} />);
    await button('Copy').click();
    fail();
    await expect.element(status).toHaveTextContent('Copy failed');
    expect(write).not.toHaveBeenCalled();
    await expect.element(button('Copy')).toHaveFocus();
  });

  test('says it if the function has a fault', async () => {
    await render(<CopyButton text={noText} />);
    await button('Copy').click();
    await expect.element(status).toHaveTextContent('Copy failed');
  });

  test('copies the text itself in a browser that takes no promise', async () => {
    vi.spyOn(navigator.clipboard, 'write').mockRejectedValue(new Error('not permitted'));
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const { text, come } = later();
    await render(<CopyButton text={() => text} />);
    await button('Copy').click();
    await wait(30);
    await expect.element(status).toHaveTextContent('Copying…');
    come('abc');
    await expect.element(status).toHaveTextContent('Copied');
    expect(write).toHaveBeenCalledExactlyOnceWith('abc');
  });

  test('works without a secure address, and does not take the focus from a different place', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    onTestFinished(() => {
      Reflect.deleteProperty(navigator, 'clipboard');
    });
    const old = vi.spyOn(document, 'execCommand').mockReturnValue(true);
    const { text, come } = later();
    await render(
      <>
        <CopyButton text={() => text} />
        <TextInput aria-label="Name" />
      </>,
    );
    await button('Copy').click();
    await page.getByRole('textbox').click();
    come('abc');
    await expect.element(status).toHaveTextContent('Copied');
    expect(old).toHaveBeenCalledExactlyOnceWith('copy');
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });
});

const messages = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-toast')];
const middle = (text: string): number => {
  const { top, height } = page.getByText(text).element().getBoundingClientRect();
  return top + height / 2;
};

describe('Toaster at the top', () => {
  test.each([
    [1000, 'ltr'],
    [1000, 'rtl'],
    [360, 'ltr'],
  ])('is in the middle of the upper edge, %s px, %s', async (width, direction) => {
    document.documentElement.dir = direction;
    onTestFinished(() => document.documentElement.removeAttribute('dir'));
    await page.viewport(width, 700);
    await show('top');
    const { left, right, top } = box('.nd-toaster');
    expect(Math.abs(left - (width - right))).toBeLessThanOrEqual(1);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(top).toBeGreaterThanOrEqual(8);
    expect(top).toBeLessThanOrEqual(16);
    // The newest one is at the edge.
    const first = page.getByText('First message').element().getBoundingClientRect();
    const second = page.getByText('Second message').element().getBoundingClientRect();
    expect(second.top).toBeLessThan(first.top);
    await expectNoFaults();
  });

  test('is one line if there is room, and breaks on a phone', async () => {
    await page.viewport(1000, 700);
    await render(<Toaster place="top" />);
    const options = { action: { label: 'Undo', onClick: () => undefined }, timeout: 0 };
    toast({ title: 'Settled', ...options });
    toast({ title: 'Moved', description: 'The run is in the archive now.', ...options });
    await expect.element(page.getByText('Moved')).toBeVisible();
    expect(messages().map((one) => one.offsetHeight)).toEqual([42, 42]);
    // Each is as wide as its text, and a press beside it goes to the page.
    const [moved, settled] = messages().map((one) => one.getBoundingClientRect());
    if (!moved || !settled) throw new Error('No message');
    expect(settled.width).toBeLessThan(260);
    expect(moved.width).toBeGreaterThan(settled.width + 100);
    expect(document.elementFromPoint(settled.left - 20, settled.top + 10)?.closest('.nd-toaster')).toBeNull();
    // The title, the text and the button have one baseline.
    expect(Math.abs(middle('Moved') - middle('The run is in the archive now.'))).toBeLessThan(3);
    await page.viewport(360, 700);
    expect(messages()[0]?.offsetHeight).toBeGreaterThan(50);
    expect(messages()[1]?.offsetHeight).toBe(42);
    expect(messages()[0]?.getBoundingClientRect().right).toBeLessThanOrEqual(352);
    await expectNoFaults();
  });

  test.each(['ltr', 'rtl'])(
    'can stand in the middle of a part of the page, and follows it: %s',
    async (direction) => {
      await page.viewport(1000, 700);
      document.documentElement.dir = direction;
      onTestFinished(() => document.documentElement.removeAttribute('dir'));
      style('.main-part { position: absolute; left: 300px; right: 0; height: 100px }');
      await render(<MainPart />);
      onTestFinished(toast({ title: 'A message', timeout: 0 }));
      await expect.element(page.getByText('A message')).toBeVisible();
      await expect.poll(middleOfToaster).toBeCloseTo(650, 0);
      style('.main-part { left: 100px }');
      await expect.poll(middleOfToaster).toBeCloseTo(550, 0);
      await page.viewport(800, 700);
      await expect.poll(middleOfToaster).toBeCloseTo(450, 0);
    },
  );

  test('is in the lower corner without `place`', async () => {
    await show(undefined);
    const { right, bottom } = box('.nd-toaster');
    expect(right).toBeCloseTo(984, 0);
    expect(bottom).toBeCloseTo(684, 0);
  });

  test.each(['top', undefined] as const)(
    'the application gives the distance to the edge: %s',
    async (place) => {
      style('.distance { margin-block: 90px }');
      await show(place, 'distance');
      const { left, right, top, bottom } = box('.nd-toaster');
      if (place === 'top') {
        expect(top).toBeCloseTo(90, 0);
        expect(Math.abs(left - (1000 - right))).toBeLessThanOrEqual(1);
      } else expect(bottom).toBeCloseTo(610, 0);
    },
  );
});

/** The application takes the part out of the page, or it only closes it. */
function Removed(): ReactElement {
  const [there, setThere] = useState(true);
  return there ? (
    <Note title="News" onOpenChange={setThere}>
      Text
    </Note>
  ) : (
    <p>Gone</p>
  );
}

describe('a note with a close button', () => {
  test('goes away, and the focus goes to the next control', async () => {
    const change = vi.fn<(open: boolean) => void>();
    await render(
      <main>
        <Button>Before</Button>
        <Note title="News" onOpenChange={change}>
          <p>Text</p>
        </Note>
        <Button disabled>Off</Button>
        <Button>After</Button>
      </main>,
    );
    await expectNoFaults();
    button('Close').element().focus();
    await userEvent.keyboard('{Enter}');
    expect(change).toHaveBeenCalledExactlyOnceWith(false);
    await expect.element(page.getByText('News')).not.toBeInTheDocument();
    await expect.element(button('After')).toHaveFocus();
  });

  test('without a control behind it, the focus goes to the one before it, and not out of a dialog', async () => {
    await render(
      <>
        <Dialog defaultOpen title="Settings">
          <TextInput aria-label="Name" />
          <Note title="News" defaultOpen />
        </Dialog>
        <Button>Outside</Button>
      </>,
    );
    const field = page.getByRole('textbox', { name: 'Name' });
    await expect.element(field).toHaveFocus();
    page.getByText('News').element().closest('.nd-note')?.querySelector('button')?.focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('News')).not.toBeInTheDocument();
    await expect.element(field).toHaveFocus();
  });

  test('without a control, the focus goes to the main part', async () => {
    await render(
      <main tabIndex={-1}>
        <Note title="News" defaultOpen />
      </main>,
    );
    button('Close').element().focus();
    await userEvent.keyboard(' ');
    await expect.poll(() => document.activeElement?.tagName).toBe('MAIN');
  });

  test('the application can remove it, and a banner does the same', async () => {
    const screen = await render(
      <>
        <Removed />
        <Button>After</Button>
      </>,
    );
    await button('Close').click();
    await expect.element(page.getByText('Gone')).toBeVisible();
    await expect.element(button('After')).toHaveFocus();
    await screen.rerender(
      <>
        <Banner title="Maintenance" />
        <Button>After</Button>
      </>,
    );
    await button('Close').click();
    await expect.element(page.getByText('Maintenance')).not.toBeInTheDocument();
    await expect.element(button('After')).toHaveFocus();
  });

  test('stays open while the application says so, and a normal note has no button', async () => {
    const screen = await render(<Note title="News" open onOpenChange={() => undefined} />);
    await button('Close').click();
    await expect.element(page.getByText('News')).toBeVisible();
    await screen.rerender(<Note title="News" open={false} onOpenChange={() => undefined} />);
    await expect.element(page.getByText('News')).not.toBeInTheDocument();
    await screen.rerender(<Note title="News" />);
    await expect.element(page.getByText('News')).toBeVisible();
    await expect.element(button('Close')).not.toBeInTheDocument();
  });

  test('the button does not make a note with one line higher', async () => {
    await render(
      <>
        <Note title="News" id="plain" />
        <Note title="News" id="close" defaultOpen />
      </>,
    );
    expect(box('#close').height).toBeCloseTo(box('#plain').height, 0);
  });
});

describe('SkipLink', () => {
  test('is the first stop, shows only with the focus, and goes to the content', async () => {
    onTestFinished(() => history.replaceState(null, '', location.pathname + location.search));
    await render(
      <>
        <SkipLink href="#content" />
        <Button>Navigation</Button>
        <main id="content" tabIndex={-1}>
          <Button>In the content</Button>
        </main>
      </>,
    );
    const link = page.getByRole('link', { name: 'Skip to the content' });
    expect(link.element().getBoundingClientRect().width).toBeLessThanOrEqual(1);
    await userEvent.tab();
    await expect.element(link).toHaveFocus();
    expect(link.element().getBoundingClientRect().height).toBeGreaterThan(24);
    expect(isOnTop(link.element())).toBe(true);
    await expectNoFaults();
    await userEvent.keyboard('{Enter}');
    expect(location.hash).toBe('#content');
    await userEvent.tab();
    await expect.element(button('In the content')).toHaveFocus();
    expect(link.element().getBoundingClientRect().width).toBeLessThanOrEqual(1);
  });

  test('gives the focus to the content of a Workspace, and is above all parts', async () => {
    await render(
      <>
        <SkipLink onClick={() => document.querySelector('main')?.focus()}>To the text</SkipLink>
        <Workspace sidebar={{ label: 'Pages', content: <Button>Navigation</Button> }}>
          <Button>In the content</Button>
        </Workspace>
        <Toaster place="top" />
      </>,
    );
    await userEvent.tab();
    const link = button('To the text');
    await expect.element(link).toHaveFocus();
    expect(isOnTop(link.element())).toBe(true);
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement?.tagName).toBe('MAIN');
    await userEvent.tab();
    await expect.element(button('In the content')).toHaveFocus();
  });
});

const ground = (selector: string): string => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return getComputedStyle(element).backgroundColor;
};

describe('a quiet button of the present page', () => {
  const line = (
    <Stack direction="row" gap="s">
      <IconLink href="#settings" label="Settings" size="small" aria-current="page">
        <SettingsIcon />
      </IconLink>
      <Button variant="quiet" size="small" aria-current="page">
        Usage
      </Button>
      <Button variant="quiet" size="small">
        Help
      </Button>
      <RowList label="Pages">
        <Row chosen onClick={() => undefined}>
          Home
        </Row>
      </RowList>
    </Stack>
  );
  test.each(['light', 'dark'])('has the ground of a chosen row, %s', async (scheme) => {
    setLook('paper', scheme);
    await render(line);
    const row = ground('.nd-row[data-chosen]');
    expect(ground('a.nd-button')).toBe(row);
    expect(ground('button.nd-button[aria-current]')).toBe(row);
    expect(ground('button.nd-button:not([aria-current])')).toBe('rgba(0, 0, 0, 0)');
    await expectNoFaults();
  });

  test.runIf(navigator.userAgent.includes('Chrome'))('with a finger, only the area grows', async () => {
    onTestFinished(() => finger(false));
    await finger(true);
    await render(line);
    const settings = page.getByRole('link', { name: 'Settings' }).element();
    expect(settings.getBoundingClientRect().height).toBe(28);
    expect(Number.parseFloat(getComputedStyle(settings, '::after').height)).toBe(44);
  });
});
