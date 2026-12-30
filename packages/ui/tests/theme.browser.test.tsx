import { createRef, type ReactElement, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Bar,
  Button,
  Dot,
  Dialog,
  Menu,
  MenuItem,
  Popover,
  Progress,
  ProgressCircle,
  RailButton,
  Shell,
  Skeleton,
  Spinner,
  Theme,
  type ThemeProps,
} from '../src/index.ts';
import { lessMotion } from '../src/internal.ts';
import { setLook } from './setup.ts';

beforeEach(() => {
  setLook('paper', 'light');
});

afterEach(async () => {
  document.documentElement.removeAttribute('dir');
  await page.viewport(1024, 768);
});

const menu = (
  <Menu trigger={<Button>Actions</Button>}>
    <MenuItem>Copy</MenuItem>
  </Menu>
);

// The content policy of the project blocks style attributes in the code.
function cut(element: HTMLElement | null): void {
  if (element) element.style.cssText = 'overflow: hidden; width: 20px; height: 20px; transform: scale(0.5)';
}

function cover(element: HTMLElement | null): void {
  if (element) element.style.cssText = 'position: fixed; inset: 0; z-index: 1; background: red';
}

/** The containers of the themes, in the page. */
function containers(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.nd-theme-popups')];
}

function isOnTop(element: Element): boolean {
  const { left, top, width, height } = element.getBoundingClientRect();
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);
  return hit !== null && element.contains(hit);
}

const transitDark = 'rgb(38, 43, 47)';
const transitLight = 'rgb(255, 255, 255)';

describe('the popups of a Theme', () => {
  test.each<[string, (theme: ReactElement) => ReactNode]>([
    ['a fixed element beside it', (theme) => theme],
    ['a parent that cuts', (theme) => <div ref={cut}>{theme}</div>],
  ])('are above %s', async (_, around) => {
    await render(
      <>
        {around(
          <Theme look="transit" scheme="dark">
            <Dialog defaultOpen title="Settings">
              Text
            </Dialog>
          </Theme>,
        )}
        <div ref={cover} />
      </>,
    );
    const dialog = page.getByRole('dialog');
    await expect.element(dialog).toBeVisible();
    await expect.poll(() => isOnTop(dialog.element())).toBe(true);
    await expect.element(dialog).toHaveStyle({ colorScheme: 'dark' });
    expect(dialog.element().getBoundingClientRect().width).toBeGreaterThan(200);
  });

  test('go away with the theme, and are not in the server HTML', async () => {
    const theme = <Theme look="transit">Text</Theme>;
    expect(renderToString(theme)).toBe(
      '<div class="nd-theme nd" data-nd-look="transit">Text<div class="nd-part nd"></div></div>',
    );
    const screen = await render(theme);
    expect(containers()).toHaveLength(1);
    expect(containers()[0]?.parentElement).toBe(document.body);
    // It takes no place in the page.
    expect(containers()[0]?.getClientRects()).toHaveLength(0);
    await screen.unmount();
    expect(containers()).toHaveLength(0);
  });

  test.each<[string, ThemeProps['scheme'], string]>([
    ['the outer theme', 'dark', transitDark],
    ['the page', undefined, transitLight],
  ])('have the scheme of %s', async (_, scheme, color) => {
    await render(
      <Theme look="paper" scheme={scheme}>
        <Theme look="transit">{menu}</Theme>
      </Theme>,
    );
    await page.getByRole('button', { name: 'Actions' }).click();
    await expect.element(page.getByRole('menu')).toHaveStyle({ backgroundColor: color });
  });

  test('follow a change of the page, of the theme and of the direction', async () => {
    const screen = await render(<Theme look="transit">{menu}</Theme>);
    await page.getByRole('button', { name: 'Actions' }).click();
    const list = page.getByRole('menu');
    await expect.element(list).toHaveStyle({ backgroundColor: transitLight });
    setLook('paper', 'dark');
    await expect.element(list).toHaveStyle({ backgroundColor: transitDark });
    await screen.rerender(
      <Theme look="transit" scheme="light" lang="ar">
        {menu}
      </Theme>,
    );
    await expect.element(list).toHaveStyle({ backgroundColor: transitLight });
    document.documentElement.dir = 'rtl';
    await expect.poll(() => containers()[0]?.dir).toBe('rtl');
    expect(containers()[0]?.lang).toBe('ar');
    await screen.rerender(<Theme look="paper">{menu}</Theme>);
    await expect.poll(() => containers()[0]?.dataset['ndLook']).toBe('paper');
    // The menu is still the same one.
    await expect.element(list).toBeVisible();
  });

  test('a theme in the bar of Transit has dark popups', async () => {
    setLook('transit', 'light');
    await render(
      <Bar>
        <Theme look="transit">{menu}</Theme>
      </Bar>,
    );
    await page.getByRole('button', { name: 'Actions' }).click();
    await expect.element(page.getByRole('menu')).toHaveStyle({ backgroundColor: transitDark });
  });

  test('a popup of a theme in a dialog is above the dialog', async () => {
    await render(
      <Theme look="paper">
        <Dialog defaultOpen title="Settings">
          <Theme look="transit" scheme="dark">
            <Popover trigger={<Button>Filter</Button>} title="Filter">
              Text
            </Popover>
          </Theme>
        </Dialog>
      </Theme>,
    );
    await page.getByRole('button', { name: 'Filter' }).click();
    const filter = page.getByRole('dialog', { name: 'Filter' });
    await expect.element(filter).toHaveStyle({ backgroundColor: transitDark });
    await expect.poll(() => isOnTop(filter.element())).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.element(filter).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  });

  test.each<[string, (rail: ReactNode) => ReactNode]>([
    ['a theme', (rail) => <Theme look="transit">{rail}</Theme>],
    [
      'two themes',
      (rail) => (
        <Theme look="paper">
          <Theme look="transit">{rail}</Theme>
        </Theme>
      ),
    ],
  ])('the popups of %s in an open drawer are above the drawer', async (_, around) => {
    await page.viewport(400, 700);
    await render(
      <Theme look="paper" scheme="dark">
        <Shell bar={<RailButton />} rail={around(menu)}>
          Text
        </Shell>
      </Theme>,
    );
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('button', { name: 'Actions' }).click();
    const list = page.getByRole('menu');
    await expect.element(list).toHaveStyle({ backgroundColor: transitDark });
    await expect.poll(() => isOnTop(list.element())).toBe(true);
    await page.getByRole('menuitem', { name: 'Copy' }).click();
    await expect.element(list).not.toBeInTheDocument();
  });
});

/** The time of one turn of the ring in a busy button. */
function ring(): string {
  const button = document.querySelector('[aria-busy]');
  return button ? getComputedStyle(button, '::before').animationDuration : '';
}

/** The name, the timing and the state of a movement. */
function movement(selector: string, pseudo?: string): string {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  const { animationName, animationTimingFunction, animationPlayState } = getComputedStyle(element, pseudo);
  return `${animationName} ${animationTimingFunction} ${animationPlayState}`;
}

/** The marks of running work, and a mark that stays still with less movement. */
const marks = (): Record<string, string> => ({
  spinner: movement('.nd-spinner:not([data-kind])'),
  dots: movement('.nd-spinner-dot'),
  button: movement('[aria-busy]', '::before'),
  circle: movement('.nd-progress-circle-ring'),
  bar: movement('.nd-progress-bar'),
  skeleton: movement('.nd-skeleton-line'),
});

describe('less movement', () => {
  afterEach(() => {
    delete document.documentElement.dataset['ndMotion'];
  });

  test('follows the attribute of the page', async () => {
    await render(<Button busy>Save</Button>);
    expect(ring()).toBe('0.8s');
    expect(lessMotion()).toBe(false);
    document.documentElement.dataset['ndMotion'] = 'less';
    expect(ring()).toBe('4s');
    expect(getComputedStyle(document.documentElement).getPropertyValue('--nd-fast')).toMatch(/^0m?s$/);
    expect(lessMotion()).toBe(true);
  });

  test('is possible for one theme and its popups', async () => {
    const screen = await render(
      <>
        <Theme look="paper">{null}</Theme>
        <Theme look="paper" motion="less">
          <Button busy>Save</Button>
        </Theme>
      </>,
    );
    expect(ring()).toBe('4s');
    expect(lessMotion(screen.container)).toBe(false);
    expect(lessMotion(document.querySelector('[aria-busy]'))).toBe(true);
    expect(containers().map((container) => container.dataset['ndMotion'])).toEqual([undefined, 'less']);
  });

  const running = (
    <>
      <Spinner />
      <Spinner kind="dots" />
      <Button busy>Save</Button>
      <ProgressCircle label="Build" />
      <Progress label="Copy" />
      <Skeleton lines={2} />
    </>
  );

  test('with "steps", only the marks of running work move, and in steps', async () => {
    document.documentElement.dataset['ndMotion'] = 'steps';
    await render(running);
    expect(marks()).toEqual({
      spinner: 'nd-turn steps(32) running',
      dots: 'nd-dots steps(2) running',
      button: 'nd-turn steps(32) running',
      circle: 'nd-circle-turn steps(32) running',
      bar: 'nd-pass steps(11) running',
      skeleton: expect.stringMatching(/^none /),
    });
    expect(lessMotion()).toBe(true);
    expect(getComputedStyle(document.documentElement).getPropertyValue('--nd-fast')).toMatch(/^0m?s$/);
  });

  test('with "none", nothing moves, and each mark is still visible', async () => {
    document.documentElement.dataset['ndMotion'] = 'none';
    await render(
      <>
        {running}
        <Dot busy label="Works" />
      </>,
    );
    const moving = document.getAnimations().map((one) => one instanceof CSSAnimation && one.animationName);
    expect(moving).toEqual([]);
    for (const mark of [
      '.nd-spinner',
      '.nd-spinner-dot',
      '.nd-dot',
      '.nd-progress-bar',
      '.nd-progress-circle-ring',
    ]) {
      const element = document.querySelector(mark);
      const style = element ? getComputedStyle(element) : undefined;
      expect(Number(style?.opacity), mark).toBeGreaterThan(0.3);
      expect(element?.getBoundingClientRect().width, mark).toBeGreaterThan(1);
    }
    expect(lessMotion()).toBe(true);
  });

  // The other browsers give only complete milliseconds.
  test.skipIf(server.browser !== 'chromium')('a change to "none" is cheap on a large page', async () => {
    await render(
      <>
        {running}
        <div>
          {Array.from({ length: 10_000 }, (_, at) => (
            <span key={at} className="nd-text nd" />
          ))}
        </div>
      </>,
    );
    const { dataset } = document.documentElement;
    const time = (value: string): number => {
      dataset['ndMotion'] = value;
      const start = performance.now();
      const { animationName } = getComputedStyle(document.querySelector('.nd-spinner') ?? document.body);
      expect(animationName).toBe(value === 'none' ? 'none' : 'nd-turn');
      return performance.now() - start;
    };
    time('steps');
    const times = Array.from({ length: 10 }, (_, at) => time(at % 2 === 0 ? 'none' : 'steps'));
    // A variable that each element gets costs time for the complete page, so it is the measure on each computer.
    const all = Array.from({ length: 5 }, (_, at) => {
      document.documentElement.style.setProperty('--test', String(at));
      const start = performance.now();
      expect(getComputedStyle(document.querySelector('.nd-spinner') ?? document.body).color).not.toBe('');
      return performance.now() - start;
    });
    document.documentElement.style.removeProperty('--test');
    expect(Math.min(...times)).toBeLessThan(Math.max(2, Math.min(...all) / 2));
  });

  test.each([undefined, 'less', 'steps', 'none'])(
    'a late mark shows after a short time (motion: %s)',
    async (motion) => {
      if (motion) document.documentElement.dataset['ndMotion'] = motion;
      await render(
        <>
          <Spinner late label="Loads the list" />
          <Spinner late kind="dots" />
        </>,
      );
      // A screen reader has the words from the start.
      await expect.element(page.getByRole('img', { name: 'Loads the list' })).toBeInTheDocument();
      const late = [...document.querySelectorAll('[data-late]')].map((mark) => {
        const found = mark
          .getAnimations()
          .find((one) => one instanceof CSSAnimation && one.animationName === 'nd-spinner-late');
        if (!found) throw new Error('It shows immediately');
        found.pause();
        const at = (time: number): string => {
          found.currentTime = time;
          return getComputedStyle(mark).opacity;
        };
        return [at(0), at(299), at(301)];
      });
      expect(late).toEqual([
        ['0', '0', '1'],
        ['0', '0', '1'],
      ]);
    },
  );

  test('an endless mark stops in an inert part', async () => {
    const part = createRef<HTMLDivElement>();
    await render(<div ref={part}>{running}</div>);
    expect(new Set(Object.values(marks()).map((mark) => mark.split(' ').at(-1)))).toEqual(
      new Set(['running']),
    );
    if (part.current) part.current.inert = true;
    expect(new Set(Object.values(marks()).map((mark) => mark.split(' ').at(-1)))).toEqual(
      new Set(['paused']),
    );
  });
});
