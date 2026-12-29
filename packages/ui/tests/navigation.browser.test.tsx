import type { ReactElement } from 'react';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Carousel,
  CodeBlock,
  CommandPalette,
  Fieldset,
  HoverCard,
  Lightbox,
  Pagination,
  Splitter,
  Theme,
  Toolbar,
  Tour,
  Tree,
  Translation,
} from '../src/index.ts';
import { parts } from './parts.tsx';
import { because, expectNoFaults, setLook } from './setup.ts';

function focus(element: Element): void {
  if (!(element instanceof HTMLElement)) throw new Error('No control');
  element.focus();
}

test('Pagination uses links and shortens the page list in a narrow space', async () => {
  await page.viewport(720, 500);
  const screen = await render(
    <Pagination href={(n) => '/page/' + String(n)} label="Pages" count={20} value={4} />,
  );
  await expect.element(screen.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '/page/5');
  await expect.element(screen.getByRole('link', { name: 'Page 4' })).toHaveAttribute('aria-current', 'page');
  await page.viewport(320, 500);
  await screen.rerender(<Pagination label="Pages" count={20} defaultValue={1} />);
  await screen.getByText('Next').click();
  await expect.element(screen.getByText('2 / 20')).toBeVisible();
});

test('Steps and scroll areas keep their names at twice the text size', async () => {
  await page.viewport(320, 600);
  const screen = await render(
    <div dir="rtl">
      {parts.Steps}
      {parts.ScrollArea}
    </div>,
  );
  const root = document.documentElement;
  const size = root.style.fontSize;
  try {
    root.style.fontSize = '200%';
    expect(screen.getByRole('list').element().textContent).toContain('Review, failed');
    focus(screen.getByRole('region', { name: 'History' }).element());
    expect(root.scrollWidth).toBeLessThanOrEqual(320);
  } finally {
    root.style.fontSize = size;
  }
});

test('Tree loads children once, moves to a parent and supports typing and ranges', async () => {
  const load = vi.fn(() =>
    Promise.resolve([
      { value: 'a', label: 'Apple' },
      { value: 'p', label: 'Pear' },
    ]),
  );
  const change = vi.fn();
  const screen = await render(
    <Tree
      label="Fruit"
      multiple
      options={[
        { value: 'root', label: 'Fruit', children: load },
        { value: 'b', label: 'Banana' },
      ]}
      onValueChange={change}
    />,
  );
  const tree = screen.getByRole('tree');
  focus(tree.element());
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(screen.getByText('Apple')).toBeVisible();
  await userEvent.keyboard('{ArrowRight}{Enter}{Shift>}{ArrowDown}{/Shift}');
  expect(change).toHaveBeenLastCalledWith(['a', 'p']);
  await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
  await expect.element(screen.getByText('Apple')).not.toBeInTheDocument();
  await userEvent.keyboard('{ArrowRight}pe{Space}');
  expect(change).toHaveBeenLastCalledWith(['a']);
  expect(load).toHaveBeenCalledTimes(1);
  await userEvent.keyboard('{Control>}a{/Control}');
  expect(change).toHaveBeenLastCalledWith(['root', 'a', 'p', 'b']);
  await expect.element(tree).toHaveFocus();
});

test('Tree shows a window of 5000 rows and keeps a controlled selection', async () => {
  const options = Array.from({ length: 5000 }, (_, i) => ({ value: String(i), label: 'File ' + String(i) }));
  const change = vi.fn();
  const screen = await render(<Tree label="Files" value={['0']} options={options} onValueChange={change} />);
  const tree = screen.getByRole('tree');
  focus(tree.element());
  await userEvent.keyboard('{End}{Enter}');
  expect(change).toHaveBeenCalledWith(['4999']);
  await expect
    .element(screen.getByRole('treeitem', { name: 'File 4999' }))
    .toHaveAttribute('aria-selected', 'false');
  expect(tree.element().scrollTop).toBeGreaterThan(100000);
  expect(tree.element().querySelectorAll('[role=treeitem]').length).toBeLessThan(40);
  await userEvent.keyboard('{Home}{PageDown}{PageUp}{ArrowDown}{ArrowUp}');
  await expect
    .element(screen.getByRole('treeitem', { name: 'File 0' }))
    .toHaveAttribute('aria-selected', 'true');
});

test('Splitter observes limits, collapses and restores in both directions', async () => {
  const panes = [
    { label: 'Files', content: 'List', min: 15, collapsible: true },
    { label: 'View', content: 'View', min: 20 },
    { label: 'Help', content: 'Help' },
  ];
  const change = vi.fn();
  const screen = await render(<Splitter panes={panes} defaultValue={[30, 40, 30]} onValueChange={change} />);
  const divider = screen.getByRole('separator', { name: 'Files' });
  focus(divider.element());
  await userEvent.keyboard('{ArrowRight}');
  expect(change).toHaveBeenLastCalledWith([35, 35, 30]);
  await userEvent.keyboard('{Home}{ArrowLeft}');
  await expect.element(divider).toHaveAttribute('aria-valuenow', '15');
  await userEvent.keyboard('{End}{Enter}');
  await expect.element(screen.getByText('List')).not.toBeVisible();
  await userEvent.keyboard('{Enter}');
  await expect.element(divider).toHaveAttribute('aria-valuenow', '50');
  await screen.rerender(
    <Splitter direction="column" panes={panes} value={[30, 40, 30]} onValueChange={change} />,
  );
  await userEvent.keyboard('{ArrowUp}');
  expect(change).toHaveBeenLastCalledWith([25, 45, 30]);
  await expect.element(divider).toHaveAttribute('aria-valuenow', '30');
});

test('Carousel selects a slide with buttons, dots and arrows', async () => {
  const screen = await render(
    <Carousel label="Views">
      <p>Graph</p>
      <p>List</p>
      <p>Table</p>
    </Carousel>,
  );
  await screen.getByText('Next').click();
  const dot = screen.getByRole('button', { name: 'Slide 2' });
  await expect.element(dot).toHaveAttribute('aria-current', 'true');
  focus(dot.element());
  await userEvent.keyboard('{ArrowRight}');
  await expect
    .element(screen.getByRole('button', { name: 'Slide 3' }))
    .toHaveAttribute('aria-current', 'true');
  await dot.click();
  await screen.getByText('Previous').click();
  await expect
    .element(screen.getByRole('button', { name: 'Slide 1' }))
    .toHaveAttribute('aria-current', 'true');
});

test('Toolbar has one tab stop and arrow key navigation', async () => {
  const run = vi.fn();
  const screen = await render(
    <Toolbar
      label="Edit"
      options={[
        { label: 'Copy', onClick: run },
        { label: 'Paste', onClick: run },
      ]}
    />,
  );
  focus(screen.getByText('Copy').element());
  await userEvent.keyboard('{ArrowRight}{Enter}');
  await expect.element(screen.getByText('Paste')).toHaveFocus();
  expect(run).toHaveBeenCalledOnce();
  await userEvent.keyboard('{Home}');
  await expect.element(screen.getByText('Copy')).toHaveFocus();
});

test('CodeBlock copies the original text of tokens without numbers', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
  try {
    const screen = await render(
      <CodeBlock
        code={[[{ text: 'let ', tone: 'info' }, { text: 'x;' }], [{ text: '<a>' }]]}
        marked={[2]}
        lineNumbers
      />,
    );
    await screen.getByRole('button', { name: 'Copy' }).click();
    expect(write).toHaveBeenCalledWith('let x;\n<a>');
    await expect.element(screen.getByRole('status')).toHaveTextContent('Copied');
  } finally {
    write.mockRestore();
  }
});

test('CommandPalette searches promised items, runs a command and keeps recent items', async () => {
  setLook('paper', 'light');
  const run = vi.fn();
  const options = Promise.resolve([
    { id: 'a', label: 'Add file', group: 'Files', run },
    { id: 'b', label: 'Build', shortcut: 'Ctrl+B', run },
  ]);
  const screen = await render(
    <Theme look="transit">
      <CommandPalette label="Commands" options={options} />
    </Theme>,
  );
  const trigger = screen.getByRole('button', { name: 'Commands' });
  focus(trigger.element());
  await userEvent.keyboard('{Control>}k{/Control}');
  const input = screen.getByLabelText('Search commands');
  await expect.element(input).toHaveFocus();
  await expect.element(screen.getByText('Files')).toBeVisible();
  expect(
    screen.getByRole('dialog').element().closest('.nd-theme-popups[data-nd-look="transit"]'),
  ).toBeTruthy();
  // A color in the middle of the opening is no design.
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
  await expectNoFaults();
  await userEvent.keyboard('bui');
  await expect.element(screen.getByText('Add file')).not.toBeInTheDocument();
  await userEvent.keyboard('{Enter}');
  expect(run).toHaveBeenCalledOnce();
  await expect.element(trigger).toHaveFocus();
  await trigger.click();
  await expect.element(screen.getByText('Recent')).toBeVisible();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard('{Control>}b{/Control}');
  expect(run).toHaveBeenCalledTimes(2);
  await expect.element(trigger).toHaveFocus();
  await trigger.click();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect.element(trigger).toHaveFocus();
});

test('Lightbox changes the image, zooms and restores focus', async () => {
  const src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="40"/%3E';
  const screen = await render(
    <Lightbox
      label="Gallery"
      images={[
        { src, alt: 'North' },
        { src, alt: 'South' },
      ]}
    />,
  );
  const trigger = screen.getByRole('button', { name: 'Gallery' });
  focus(trigger.element());
  await userEvent.keyboard('{Enter}');
  const dialog = screen.getByRole('dialog');
  await expect.element(dialog).toBeVisible();
  await expectNoFaults();
  await expect.poll(() => dialog.element().contains(document.activeElement)).toBe(true);
  await userEvent.keyboard('{ArrowRight}+');
  await expect.element(screen.getByRole('img', { name: 'South' })).toBeVisible();
  await expect.element(screen.getByRole('region', { name: 'Image' })).toHaveAttribute('data-zoom', '2');
  await userEvent.keyboard('-{ArrowLeft}{Escape}');
  await expect.element(trigger).toHaveFocus();
});

test('Tour follows the targets and returns focus after the last step', async () => {
  const screen = await render(
    <>
      <h2 id="files">Files</h2>
      <p id="edit">Edit</p>
      <Tour
        label="Guide"
        steps={[
          { title: 'First', description: 'Find a file.', target: () => document.querySelector('#files') },
          { title: 'Second', description: 'Change it.', target: () => document.querySelector('#edit') },
        ]}
      />
    </>,
  );
  const trigger = screen.getByRole('button', { name: 'Guide' });
  focus(trigger.element());
  await userEvent.keyboard('{Enter}');
  await expect.element(screen.getByText('First')).toBeVisible();
  await expectNoFaults();
  const next = screen.getByText('Next');
  focus(next.element());
  await userEvent.keyboard('{Enter}');
  await expect.element(screen.getByText('Finish')).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(trigger).toHaveFocus();
});

test('CommandPalette does not open with its key in a group that is off', async () => {
  const change = vi.fn<(open: boolean) => void>();
  const palette = (disabled: boolean): ReactElement => (
    <Fieldset legend="Tools" disabled={disabled}>
      <CommandPalette label="Commands" options={[]} onOpenChange={change} />
    </Fieldset>
  );
  const screen = await render(palette(true));
  await userEvent.keyboard('{Control>}k{/Control}');
  expect(change).not.toHaveBeenCalled();
  await screen.rerender(palette(false));
  await userEvent.keyboard('{Control>}k{/Control}');
  expect(change).toHaveBeenCalledExactlyOnceWith(true, because('press'));
});

test('HoverCard keeps the preview inside the theme', async () => {
  const screen = await render(
    <Theme look="paper">
      <HoverCard href="/files" preview="Recent files">
        Files
      </HoverCard>
    </Theme>,
  );
  await screen.getByRole('link').hover();
  await expect.element(screen.getByText('Recent files')).toBeVisible();
  await expectNoFaults();
  expect(
    screen.getByText('Recent files').element().closest('.nd-theme-popups[data-nd-look="paper"]'),
  ).toBeTruthy();
});

test('Tree expands to the left in RTL and retries a failed load', async () => {
  const load = vi
    .fn<() => Promise<{ value: string; label: string }[]>>()
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue([{ value: 'file', label: 'Report' }]);
  const options = [{ value: 'root', label: 'Files', children: load }];
  const change = vi.fn();
  const screen = await render(
    <Tree label="Files" dir="rtl" options={options} expanded={[]} onExpandedChange={change} />,
  );
  focus(screen.getByRole('tree').element());
  await userEvent.keyboard('{ArrowLeft}');
  expect(change).toHaveBeenCalledWith(['root']);
  expect(load).not.toHaveBeenCalled();
  await screen.rerender(
    <Tree label="Files" dir="rtl" options={options} expanded={['root']} onExpandedChange={change} />,
  );
  await expect.element(screen.getByText(/Loading failed/)).toBeVisible();
  await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
  await expect.element(screen.getByText('Report')).toBeVisible();
  expect(load).toHaveBeenCalledTimes(2);
});

test('Splitter can collapse the last pane and moves left to grow the first pane in RTL', async () => {
  const screen = await render(
    <Splitter
      dir="rtl"
      panes={[
        { label: 'Main', content: 'Report' },
        { label: 'Details', content: 'Size', collapsible: true },
      ]}
    />,
  );
  const divider = screen.getByRole('separator');
  focus(divider.element());
  await userEvent.keyboard('{ArrowLeft}{Enter}');
  await expect.element(screen.getByText('Size')).not.toBeVisible();
  await userEvent.keyboard('{Enter}');
  await expect.element(divider).toHaveAttribute('aria-valuenow', '55');
});

test('Carousel reports an arrow press and keeps the slide set by the application', async () => {
  const change = vi.fn();
  const screen = await render(
    <Carousel dir="rtl" label="Pages" value={0} onValueChange={change}>
      <p>One</p>
      <p>Two</p>
    </Carousel>,
  );
  focus(screen.getByRole('button', { name: 'Slide 1' }).element());
  await userEvent.keyboard('{ArrowLeft}');
  expect(change).toHaveBeenCalledWith(1);
  await expect
    .element(screen.getByRole('button', { name: 'Slide 1' }))
    .toHaveAttribute('aria-current', 'true');
});

test('CommandPalette follows the application and runs the next command', async () => {
  const change = vi.fn();
  const run = vi.fn();
  const options = [
    { id: 'a', label: 'First', run: () => undefined },
    { id: 'b', label: 'Second', run },
  ];
  const screen = await render(
    <CommandPalette open={false} label="Find" options={options} onOpenChange={change} />,
  );
  await screen.getByRole('button', { name: 'Find' }).click();
  expect(change).toHaveBeenCalledWith(true, because('press'));
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  await screen.rerender(<CommandPalette open label="Find" options={options} onOpenChange={change} />);
  await expect.element(screen.getByText('First')).toBeVisible();
  await expect.element(screen.getByLabelText('Search commands')).toHaveFocus();
  await expect
    .element(screen.getByRole('option', { name: 'First' }))
    .toHaveAttribute('aria-selected', 'true');
  await userEvent.keyboard('{ArrowDown}');
  await expect
    .element(screen.getByRole('option', { name: 'Second' }))
    .toHaveAttribute('aria-selected', 'true');
  await userEvent.keyboard('{Enter}');
  expect(run).toHaveBeenCalledOnce();
  expect(change).toHaveBeenLastCalledWith(false, because('item'));
});

test('a controlled swipe never writes the old slide back', async () => {
  const change = vi.fn();
  const screen = await render(
    <Carousel label="Pages" value={0} onValueChange={change}>
      <p>A</p>
      <p>B</p>
    </Carousel>,
  );
  const track = screen.getByText('A').element().parentElement?.parentElement;
  if (!track) throw new Error('No track');
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  track.scrollLeft = track.clientWidth;
  await expect.poll(() => change.mock.calls.length).toBeGreaterThan(0);
  expect(track.scrollLeft).toBe(track.clientWidth);
});

test('Splitter restores a pane across a collapsed neighbour', async () => {
  const panes = ['First', 'Second', 'Third'].map((label) => ({ label, content: label, collapsible: true }));
  const screen = await render(<Splitter panes={panes} defaultValue={[30, 30, 40]} />);
  for (const name of ['First', 'Second', 'First']) {
    focus(screen.getByRole('separator', { name }).element());
    await userEvent.keyboard('{Enter}');
  }
  expect(screen.getByRole('separator', { name: 'First' }).element().getAttribute('aria-valuenow')).toBe('30');
  expect(screen.getByRole('separator', { name: 'Second' }).element().getAttribute('aria-valuenow')).toBe('0');
});

test('the largest server pane has ten shares', async () => {
  const screen = await render(
    <div className="nd-pane" data-share="10">
      Pane
    </div>,
  );
  expect(getComputedStyle(screen.getByText('Pane').element()).flexGrow).toBe('10');
});

test('Tour can finish after steps are removed', async () => {
  const steps = ['First', 'Second', 'Third'].map((title) => ({
    title,
    description: 'Read this.',
    target: () => document.body,
  }));
  const screen = await render(<Tour label="Guide" steps={steps} defaultOpen />);
  await screen.getByText('Next').click();
  await screen.getByText('Next').click();
  await screen.rerender(<Tour label="Guide" steps={steps.slice(0, 1)} defaultOpen />);
  expect(screen.getByRole('dialog').element().textContent).toContain('1 / 1');
  await screen.getByText('Finish').click();
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
});

test('Tree keeps its observer while scrolling', async () => {
  const options = Array.from({ length: 500 }, (_, i) => ({ value: String(i), label: String(i) }));
  const screen = await render(<Tree label="Files" options={options} />);
  const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
  try {
    const tree = screen.getByRole('tree').element();
    tree.scrollTop = 5000;
    await expect.poll(() => tree.querySelector('[aria-posinset="2"]')).toBeNull();
    expect(observe.mock.calls.filter(([node]) => node === tree)).toHaveLength(0);
  } finally {
    observe.mockRestore();
  }
});

test('Toolbar reads direction only on mount', async () => {
  const screen = await render(
    <Toolbar label="Edit" options={[{ label: 'Bold', onClick: () => undefined }]} />,
  );
  const button = screen.getByRole('button').element();
  const read = vi.spyOn(window, 'getComputedStyle');
  try {
    await screen.rerender(
      <Toolbar label="Edit" options={[{ label: 'Bold', pressed: true, onClick: () => undefined }]} />,
    );
    expect(read.mock.calls.filter(([node]) => node === button)).toHaveLength(0);
  } finally {
    read.mockRestore();
  }
});

test('CommandPalette ignores other modifier keys', async () => {
  const change = vi.fn();
  await render(<CommandPalette label="Find" options={[]} open={false} onOpenChange={change} />);
  for (const key of ['shiftKey', 'altKey'])
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, [key]: true }));
  expect(change).not.toHaveBeenCalled();
});

test('CommandPalette keeps one shortcut listener across renders', async () => {
  const screen = await render(<CommandPalette label="Find" options={[]} />);
  const add = vi.spyOn(document, 'addEventListener');
  try {
    await screen.rerender(<CommandPalette label="Search" options={[]} />);
    expect(add.mock.calls.filter(([name]) => name === 'keydown')).toHaveLength(0);
  } finally {
    add.mockRestore();
  }
});

test('CommandPalette does not load a synchronous list again', async () => {
  const screen = await render(
    <CommandPalette
      label="Find"
      open
      onOpenChange={() => {}}
      options={[{ id: 'b', label: 'Build', run: () => undefined }]}
    />,
  );
  await expect.element(screen.getByText('Build')).toBeVisible();
  const changes: string[] = [];
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      changes.push(record.oldValue ?? '');
      for (const node of record.addedNodes) changes.push(node.textContent ?? '');
    }
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    characterDataOldValue: true,
  });
  try {
    await screen.rerender(
      <CommandPalette
        label="Find"
        open
        onOpenChange={() => {}}
        options={[{ id: 'a', label: 'Add', run: () => undefined }]}
      />,
    );
    await expect.element(screen.getByText('Add')).toBeVisible();
    expect(changes.join('')).not.toContain('Loading commands');
  } finally {
    observer.disconnect();
  }
});

test('CodeBlock announces the second copy and stays quiet on blur', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
  try {
    const screen = await render(<CodeBlock code="Text" />);
    const button = screen.getByRole('button');
    await button.click();
    const first = screen.getByRole('status').element().firstElementChild;
    expect(first?.textContent).toBe('Copied');
    await button.click();
    expect(write).toHaveBeenCalledTimes(2);
    expect(first?.isConnected).toBe(false);
    await userEvent.keyboard('{Tab}');
    expect(screen.getByRole('status').element().textContent).toBe('Copied');
  } finally {
    write.mockRestore();
  }
});

test('empty lists never report a first item', async () => {
  const screen = await render(
    <>
      <Pagination label="Pages" count={0} />
      <Carousel label="Photos" />
    </>,
  );
  expect(screen.container.textContent).not.toMatch(/1 (?:of|\/) 0/);
});

test('Carousel translates both the slide label and its announcement', async () => {
  const words = {
    next: 'Weiter',
    previous: 'Zurück',
    slidePosition: (n: number, total: number) => String(n) + ' von ' + String(total),
  };
  const screen = await render(
    <Translation words={words}>
      <Carousel label="Fotos">
        <p>Bild</p>
      </Carousel>
    </Translation>,
  );
  expect(screen.container.textContent).toContain('Zurück');
  expect(screen.container.textContent).toContain('1 von 1');
  expect(screen.getByRole('group').element().getAttribute('aria-label')).toBe('1 von 1');
});
