import { useState, type ReactElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  ConfirmDialog,
  DocumentTabPanel,
  DocumentTabs,
  Translation,
  type DocumentTab,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const files: DocumentTab[] = [
  { value: 'home', label: 'Overview', fixed: true },
  { value: 'app', label: 'application-shell.tsx', tooltip: 'src/application-shell.tsx', detail: '3/7' },
  { value: 'css', label: 'app.css' },
  { value: 'log', label: 'Log' },
];

interface FilesProps {
  tabs?: readonly DocumentTab[];
  start?: string;
  choose?: (value: string) => void;
  close?: (value: string) => void;
}

function Files({ tabs = files, start = 'home', choose, close }: FilesProps): ReactElement {
  const [open, setOpen] = useState(tabs);
  const [value, setValue] = useState<string | undefined>(start);
  return (
    <>
      <DocumentTabs
        id="files"
        label="Open files"
        options={open}
        value={value}
        onValueChange={(next) => {
          choose?.(next);
          setValue(next);
        }}
        onClose={(gone) => {
          close?.(gone);
          setOpen((all) => all.filter((tab) => tab.value !== gone));
        }}
      />
      <DocumentTabPanel tabs="files" value={value ?? ''}>
        Content of {value}
      </DocumentTabPanel>
    </>
  );
}

const tab = (name: RegExp | string): HTMLElement => {
  const element = page.getByRole('tab', { name }).element();
  if (!(element instanceof HTMLElement)) throw new Error('No tab');
  return element;
};

function cross(name: RegExp | string): HTMLElement {
  const element = tab(name).querySelector<HTMLElement>('.nd-document-tab-close');
  if (!element) throw new Error('No cross');
  return element;
}

const chosen = (): string | null | undefined =>
  document.querySelector('[role="tab"][aria-selected="true"]')?.getAttribute('id');

/** Where each tab and each part of it is. */
function places(): string {
  const all = document.querySelectorAll('[role="tab"], [role="tab"] *');
  return JSON.stringify([...all].map((one) => one.getBoundingClientRect()));
}

const width = (element: Element): number => element.getBoundingClientRect().width;

function part(name: RegExp | string, selector: string): HTMLElement {
  const element = tab(name).querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}

afterEach(async () => {
  document.documentElement.removeAttribute('dir');
  await page.viewport(1024, 768);
  vi.restoreAllMocks();
});

describe('keys', () => {
  test('the row is one stop, and the arrows choose at once and go around', async () => {
    const choose = vi.fn<(value: string) => void>();
    await render(<Files choose={choose} />);
    expect([...document.querySelectorAll('[role="tab"]')].map((one) => one.getAttribute('tabindex'))).toEqual(
      ['0', '-1', '-1', '-1'],
    );
    tab('Overview').focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(choose).toHaveBeenLastCalledWith('log');
    await expect.element(page.getByRole('tab', { name: 'Log' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(chosen()).toBe('files-tab-home');
    await userEvent.keyboard('{End}');
    expect(chosen()).toBe('files-tab-log');
    await userEvent.keyboard('{Home}');
    expect(chosen()).toBe('files-tab-home');
    await expect.element(page.getByRole('tabpanel')).toHaveTextContent('Content of home');
  });

  test('in a page from right to left, the arrows follow the direction', async () => {
    document.documentElement.dir = 'rtl';
    await render(<Files />);
    tab('Overview').focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(chosen()).toBe('files-tab-app');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(chosen()).toBe('files-tab-log');
    const first = tab('Overview').getBoundingClientRect();
    expect(tab('Log').getBoundingClientRect().left).toBeLessThan(first.left);
  });

  test('Delete closes the chosen tab, and its neighbor gets the choice and the focus', async () => {
    const close = vi.fn<(value: string) => void>();
    await render(<Files start="app" close={close} />);
    tab(/application/).focus();
    await userEvent.keyboard('{Delete}');
    expect(close).toHaveBeenCalledExactlyOnceWith('app');
    await expect.element(page.getByRole('tab', { name: 'app.css' })).toHaveFocus();
    expect(chosen()).toBe('files-tab-css');
    await userEvent.keyboard('{End}{Delete}');
    // It was the last one, so the one before it is next.
    await expect.element(page.getByRole('tab', { name: 'app.css' })).toHaveFocus();
    expect(chosen()).toBe('files-tab-css');
  });

  test('Delete does nothing on a fixed tab', async () => {
    const close = vi.fn<(value: string) => void>();
    await render(<Files close={close} />);
    tab('Overview').focus();
    await userEvent.keyboard('{Delete}');
    expect(close).not.toHaveBeenCalled();
  });
});

describe('closing with the pointer', () => {
  test('the cross closes a tab and does not choose it, and the focus stays', async () => {
    const choose = vi.fn<(value: string) => void>();
    await render(
      <>
        <input aria-label="Editor" />
        <Files choose={choose} />
      </>,
    );
    const editor = page.getByRole('textbox', { name: 'Editor' });
    await editor.click();
    await userEvent.click(cross('app.css'));
    await expect.element(page.getByRole('tab', { name: 'app.css' })).not.toBeInTheDocument();
    expect(choose).not.toHaveBeenCalled();
    await expect.element(editor).toHaveFocus();
  });

  test('after the cross of the chosen tab, its neighbor has the choice and the focus', async () => {
    await render(<Files start="css" />);
    await userEvent.click(cross('app.css'));
    await expect.element(page.getByRole('tab', { name: 'Log' })).toHaveFocus();
    expect(chosen()).toBe('files-tab-log');
  });

  test('a press with the middle button closes, but not a fixed tab', async () => {
    const close = vi.fn<(value: string) => void>();
    await render(<Files close={close} />);
    await userEvent.click(tab('Overview'), { button: 'middle' });
    await userEvent.click(tab('Log'), { button: 'middle' });
    expect(close).toHaveBeenCalledExactlyOnceWith('log');
    expect(chosen()).toBe('files-tab-home');
  });

  test('a press on the tab chooses it', async () => {
    await render(<Files />);
    await page.getByRole('tab', { name: 'Log' }).click();
    expect(chosen()).toBe('files-tab-log');
  });
});

function Ask(): ReactElement {
  const [open, setOpen] = useState(files);
  const [value, setValue] = useState<string | undefined>('app');
  const [asked, setAsked] = useState<string>();
  return (
    <>
      <DocumentTabs
        id="files"
        label="Open files"
        options={open}
        value={value}
        onValueChange={setValue}
        onClose={setAsked}
      />
      <DocumentTabPanel tabs="files" value={value ?? ''} />
      <ConfirmDialog
        open={asked !== undefined}
        onOpenChange={(next) => {
          if (!next) setAsked(undefined);
        }}
        title="Close without saving?"
        confirmLabel="Close it"
        onConfirm={() => setOpen((all) => all.filter((one) => one.value !== asked))}
      />
    </>
  );
}

test('after a question in a dialog, the neighbor gets the choice and the focus', async () => {
  await render(<Ask />);
  tab(/application/).focus();
  await userEvent.keyboard('{Delete}');
  await page.getByRole('button', { name: 'Close it' }).click();
  await expect.element(page.getByRole('tab', { name: 'app.css' })).toHaveFocus();
  expect(chosen()).toBe('files-tab-css');
});

test('if the application removes the chosen tab, the neighbor is chosen and the focus does not move', async () => {
  const choose = vi.fn<(value: string) => void>();
  function Outside(): ReactElement {
    const [open, setOpen] = useState(files);
    const [value, setValue] = useState<string | undefined>('app');
    return (
      <>
        <button type="button" onClick={() => setOpen((all) => all.filter((one) => one.value !== 'app'))}>
          Remove
        </button>
        <DocumentTabs
          id="files"
          label="Open files"
          options={open}
          value={value}
          onValueChange={(next) => {
            choose(next);
            setValue(next);
          }}
          onClose={() => undefined}
        />
        <DocumentTabPanel tabs="files" value={value ?? ''} />
      </>
    );
  }
  await render(<Outside />);
  const remove = page.getByRole('button', { name: 'Remove' });
  remove.element().focus();
  await userEvent.keyboard('{Enter}');
  expect(choose).toHaveBeenCalledExactlyOnceWith('css');
  await expect.element(remove).toHaveFocus();
});

describe('names', () => {
  test('a screen reader gets the full label, the detail and the key that closes', async () => {
    await render(<Files start="app" />);
    await expect.element(page.getByRole('tablist', { name: 'Open files' })).toBeVisible();
    const app = page.getByRole('tab', { name: 'application-shell.tsx 3/7' });
    await expect.element(app).toHaveAccessibleName('application-shell.tsx 3/7');
    await expect.element(app).toHaveAttribute('aria-selected', 'true');
    await expect.element(app).toHaveAttribute('aria-keyshortcuts', 'Delete');
    await expect.element(app).toHaveAccessibleDescription('Delete closes this tab');
    await expect.element(app).toHaveAttribute('aria-controls', 'files-panel');
    await expect.element(page.getByRole('tabpanel')).toHaveAccessibleName('application-shell.tsx 3/7');
    const home = page.getByRole('tab', { name: 'Overview' });
    await expect.element(home).not.toHaveAttribute('aria-keyshortcuts');
    await expect.element(home).not.toHaveAttribute('aria-describedby');
    await expect.element(home).not.toHaveAttribute('aria-controls');
    expect(cross(/application/).getAttribute('aria-hidden')).toBe('true');
    await expectNoFaults();
  });

  test('a translation changes the description', async () => {
    await render(
      <Translation words={{ closeTabHint: 'Entf schließt diesen Tab' }}>
        <Files />
      </Translation>,
    );
    await expect
      .element(page.getByRole('tab', { name: 'app.css' }))
      .toHaveAccessibleDescription('Entf schließt diesen Tab');
  });

  test('the focus shows the full text, and the tab keeps its description', async () => {
    await render(<Files />);
    tab('Overview').focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('src/application-shell.tsx');
    await expect
      .element(page.getByRole('tab', { name: /application/ }))
      .toHaveAccessibleDescription('Delete closes this tab src/application-shell.tsx');
  });

  test('the cross has a tooltip, and the pointer over a tab moves nothing', async () => {
    await render(<Files />);
    const before = places();
    await userEvent.hover(tab(/application/));
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('src/application-shell.tsx');
    expect(places()).toBe(before);
    await userEvent.hover(cross(/application/));
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Close');
    expect(places()).toBe(before);
  });
});

describe('sizes', () => {
  const long = 'the-very-long-name-of-a-component-file.tsx';
  const many: DocumentTab[] = [
    { value: 'home', label: 'Overview', fixed: true },
    ...Array.from({ length: 6 }, (_, index) => ({
      value: `f${String(index)}`,
      label: `${String(index)}${long}`,
    })),
    { value: 'run', label: `pnpm run ${long}`, shrinks: true },
  ];
  test.each(['ltr', 'rtl'])(
    'a long label is cut in the middle, and its end stays visible: %s',
    async (dir) => {
      document.documentElement.dir = dir;
      setLook('transit', 'light');
      await render(<Files tabs={many} />);
      const first = tab(new RegExp(`^0${long}`));
      expect(width(first)).toBeLessThanOrEqual(240);
      expect(width(first)).toBeGreaterThanOrEqual(104);
      const head = part(/^0the/, '.nd-document-tab-head');
      const tail = head.nextElementSibling;
      if (!(tail instanceof HTMLElement)) throw new Error('No end');
      expect(tail.textContent).toBe('ile.tsx');
      expect(head.scrollWidth).toBeGreaterThan(head.clientWidth);
      // The end is complete and inside the tab, and a text from left to right keeps its order.
      expect(tail.scrollWidth).toBeLessThanOrEqual(tail.clientWidth + 1);
      expect(tail.getBoundingClientRect().left).toBeGreaterThanOrEqual(
        head.getBoundingClientRect().right - 1,
      );
      expect(tail.getBoundingClientRect().right).toBeLessThanOrEqual(first.getBoundingClientRect().right);
    },
  );

  test('in a crowded row, all of a tab stays in the tab', async () => {
    await page.viewport(360, 600);
    const full = many.map((one) => Object.assign({ detail: '12/34' }, one));
    await render(<Files tabs={full} />);
    for (const one of document.querySelectorAll('[role="tab"]')) {
      const box = one.getBoundingClientRect();
      for (const inner of one.querySelectorAll('.nd-document-tab-row > span')) {
        const place = inner.getBoundingClientRect();
        expect(place.left).toBeGreaterThanOrEqual(box.left);
        expect(place.right).toBeLessThanOrEqual(box.right);
      }
      const name = one.querySelector('.nd-document-tab-name');
      expect(name?.scrollWidth).toBeLessThanOrEqual((name?.clientWidth ?? 0) + 1);
    }
  });

  test('a tab of 9 characters or fewer is not cut and never shrinks', async () => {
    await page.viewport(360, 600);
    await render(<Files tabs={[...many, { value: 's', label: 'short.tsx' }]} />);
    const short = tab('short.tsx');
    expect(short.querySelector('.nd-document-tab-head')).toBeNull();
    const name = part('short.tsx', '.nd-document-tab-name');
    expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
  });

  test('a tab that shrinks first gives up its width before the others', async () => {
    const two: DocumentTab[] = [
      { value: 'a', label: long },
      { value: 'b', label: `pnpm run ${long}`, shrinks: true },
    ];
    await render(
      <div className="test-width">
        <Files tabs={two} start="a" />
      </div>,
    );
    const room = document.querySelector<HTMLElement>('.test-width');
    if (!room) throw new Error('No room');
    room.style.inlineSize = '400px';
    await expect.poll(() => width(tab(new RegExp(`^${long}`)))).toBeGreaterThan(230);
    expect(width(tab(/^pnpm/))).toBeLessThan(170);
    expect(width(tab(/^pnpm/))).toBeGreaterThanOrEqual(104);
  });

  test('the height is 32 and the cross is 24', async () => {
    await render(<Files />);
    expect(tab('Overview').getBoundingClientRect().height).toBe(32);
    expect(tab(/application/).getBoundingClientRect().height).toBe(32);
    const box = cross(/application/).getBoundingClientRect();
    expect([box.width, box.height]).toEqual([24, 24]);
    // The row of the tab is in the middle of its height.
    for (const one of document.querySelectorAll('[role="tab"]')) {
      const outer = one.getBoundingClientRect();
      const inner = one.firstElementChild?.getBoundingClientRect() ?? outer;
      expect(inner.top - outer.top).toBeCloseTo(outer.bottom - inner.bottom, 0);
    }
  });

  test.each(['ltr', 'rtl'])(
    'a row that is too long scrolls, says so at the edges and shows the chosen tab: %s',
    async (dir) => {
      document.documentElement.dir = dir;
      await page.viewport(400, 600);
      await render(<Files tabs={many} />);
      const box = document.querySelector('.nd-document-tabs');
      const list = page.getByRole('tablist').element();
      const [start, end] = dir === 'rtl' ? ['right', 'left'] : ['left', 'right'];
      const inView = (element: Element): void => {
        const room = list.getBoundingClientRect();
        const place = element.getBoundingClientRect();
        expect(place.left).toBeGreaterThanOrEqual(room.left - 1);
        expect(place.right).toBeLessThanOrEqual(room.right + 1);
      };
      await expect.poll(() => box?.hasAttribute(`data-more-${end}`)).toBe(true);
      expect(box?.hasAttribute(`data-more-${start}`)).toBe(false);
      expect(list.clientHeight).toBe(list.scrollHeight);
      tab('Overview').focus();
      await userEvent.keyboard('{End}');
      await expect.poll(() => box?.hasAttribute(`data-more-${end}`)).toBe(false);
      expect(box?.hasAttribute(`data-more-${start}`)).toBe(true);
      inView(tab(/^pnpm/));
      await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
      inView(document.activeElement ?? list);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(400);
      expect(document.documentElement.scrollLeft).toBe(0);
    },
  );
});

function row(tabs: readonly DocumentTab[]): ReactElement {
  return (
    <DocumentTabs
      id="files"
      label="Open files"
      options={tabs}
      value="0"
      onValueChange={() => undefined}
      onClose={() => undefined}
    />
  );
}

test('a change of one tab draws only this tab', async () => {
  const drawn: string[] = [];
  // Each tab splits its label when it draws.
  const match = vi.spyOn(String.prototype, 'match');
  const read = (): void => {
    drawn.length = 0;
    for (const text of match.mock.contexts)
      if (typeof text === 'string' && text.startsWith('file ')) drawn.push(text);
    match.mockClear();
  };
  const all = Array.from({ length: 30 }, (_, index) => ({
    value: String(index),
    label: `file ${String(index)}`,
    detail: '1/2',
  }));
  const screen = await render(row(all));
  read();
  expect(drawn.length).toBeGreaterThanOrEqual(30);
  await screen.rerender(
    row(all.map((one) => Object.assign({}, one, one.value === '7' && { detail: '2/2' }))),
  );
  read();
  expect(drawn).toEqual(['file 7']);
});

test('an arrow at an edge takes the press, moves the row and never closes the tab below it', async () => {
  await page.viewport(390, 600);
  const close = vi.fn<(value: string) => void>();
  const choose = vi.fn<(value: string) => void>();
  const many = Array.from({ length: 9 }, (_, index) => ({
    value: String(index),
    label: `f${String(index)}.ts`,
  }));
  await render(<Files tabs={many} start="0" close={close} choose={choose} />);
  const list = page.getByRole('tablist').element();
  const arrow = document.querySelector<HTMLElement>('.nd-document-tabs-more[data-side="right"]');
  if (!arrow) throw new Error('No arrow');
  await expect.poll(() => arrow.checkVisibility()).toBe(true);
  const { left, right, top, bottom } = arrow.getBoundingClientRect();
  // At each place of the arrow, the press goes to it.
  for (let x = left + 1; x < right; x += 4)
    expect(document.elementFromPoint(x, (top + bottom) / 2)?.closest('.nd-document-tabs-more')).toBe(arrow);
  // The first look at the sizes moves the row to the chosen tab.
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  arrow.click();
  await expect
    .poll(() => list.scrollLeft)
    .toBeGreaterThan(Math.min(list.clientWidth * 0.7, list.scrollWidth - list.clientWidth - 2));
  expect(close).not.toHaveBeenCalled();
  expect(choose).not.toHaveBeenCalled();
  await expectNoFaults();
});
