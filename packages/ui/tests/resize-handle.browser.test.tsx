// The line of an application, and the width that it shares with a `Workspace`.
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ResizeHandle, Workspace } from '../src/index.ts';
import { expectNoFaultsInAnyLook } from './setup.ts';
import { handle, hold, width } from './workspace-tools.ts';

type Edge = 'start' | 'end' | 'top' | 'bottom';

function Part({
  start = 320,
  edge,
  onChange,
}: {
  start?: number;
  edge?: Edge;
  onChange?: (size: number) => void;
}): ReactElement {
  const [size, setSize] = useState(start);
  return (
    <div
      id="part"
      ref={(node) => {
        if (node) node.style.cssText = `position: relative; width: ${String(size)}px; height: 200px`;
      }}
    >
      <ResizeHandle
        label="Folders"
        controls="part"
        edge={edge}
        value={size}
        min={240}
        max={560}
        normal={320}
        onValueChange={(next) => {
          onChange?.(next);
          setSize(next);
        }}
      />
    </div>
  );
}

function App({ onChange, line }: { onChange?: (size: number) => void; line?: boolean }): ReactElement {
  const [size, setSize] = useState(400);
  const change = (next: number): void => {
    onChange?.(next);
    setSize(next);
  };
  return (
    <Workspace
      storageKey="app"
      resize={line ? 'line' : 'live'}
      sidebar={{ label: 'Folders', content: 'Inbox', size, onSizeChange: change }}
    >
      Text
    </Workspace>
  );
}

beforeEach(async () => {
  await page.viewport(1600, 800);
});
afterEach(() => {
  document.documentElement.dir = '';
  localStorage.clear();
});

describe('the line of an application', () => {
  test('a drag moves only the line, and gives the size one time', async () => {
    const change = vi.fn();
    const screen = await render(<Part onChange={change} />);
    const line = handle(screen, 'Folders');
    const drag = hold(line);
    for (let by = 1; by <= 50; by += 1) drag.move(by);
    expect(new DOMMatrix(getComputedStyle(line, '::before').transform).e).toBe(50);
    expect(line.getAttribute('aria-valuenow')).toBe('370');
    expect(document.getElementById('part')?.offsetWidth).toBe(320);
    expect(change).not.toHaveBeenCalled();
    drag.end();
    await expect.poll(() => document.getElementById('part')?.offsetWidth).toBe(370);
    expect(change).toHaveBeenCalledExactlyOnceWith(370);
    expect(getComputedStyle(line, '::before').transform).not.toContain('50');
  });

  test('Escape stops a drag, and a press alone changes nothing', async () => {
    const change = vi.fn();
    const screen = await render(<Part onChange={change} />);
    const line = handle(screen, 'Folders');
    const drag = hold(line);
    drag.move(80);
    await userEvent.keyboard('{Escape}');
    expect(line.getAttribute('aria-valuenow')).toBe('320');
    drag.end();
    hold(line).end();
    expect(change).not.toHaveBeenCalled();
  });

  test.each(['ltr', 'rtl'])('the keys move it inside the limits: %s', async (dir) => {
    document.documentElement.dir = dir;
    const change = vi.fn();
    const screen = await render(<Part onChange={change} />);
    const line = handle(screen, 'Folders');
    const larger = dir === 'ltr' ? 'ArrowRight' : 'ArrowLeft';
    line.focus();
    await userEvent.keyboard(`{${larger}}{Shift>}{${larger}}{/Shift}{Home}{End}{${larger}}{Enter}{Enter}`);
    // At the limit, and at the normal size, there is nothing new.
    expect(change.mock.calls.flat()).toEqual([336, 400, 240, 560, 320]);
    expect(line.getAttribute('aria-valuenow')).toBe('320');
  });

  test('a double press brings the normal size back', async () => {
    const screen = await render(<Part start={400} />);
    await userEvent.dblClick(screen.getByRole('separator', { name: 'Folders' }));
    expect(document.getElementById('part')?.offsetWidth).toBe(320);
  });

  test('a size outside of the limits stays until the user changes it', async () => {
    const change = vi.fn();
    const screen = await render(<Part start={900} onChange={change} />);
    const line = handle(screen, 'Folders');
    expect(line.getAttribute('aria-valuenow')).toBe('560');
    line.focus();
    await userEvent.keyboard('{End}');
    expect(change).not.toHaveBeenCalled();
  });

  test('a size that the application refuses is not said', async () => {
    const screen = await render(
      <ResizeHandle label="Folders" value={320} min={240} max={560} normal={320} onValueChange={vi.fn()} />,
    );
    const line = handle(screen, 'Folders');
    const drag = hold(line);
    drag.move(80);
    drag.end();
    expect(line.getAttribute('aria-valuenow')).toBe('320');
  });

  test.each<[Edge, string]>([
    ['start', 'left'],
    ['end', 'right'],
    ['top', 'top'],
    ['bottom', 'bottom'],
  ])('lies over the edge of its part: %s', async (edge, side) => {
    const screen = await render(<Part edge={edge} />);
    const line = handle(screen, 'Folders');
    const [own, part] = [
      line.getBoundingClientRect(),
      document.getElementById('part')?.getBoundingClientRect(),
    ];
    const across = edge === 'start' || edge === 'end';
    const middle = across ? own.left + own.width / 2 : own.top + own.height / 2;
    expect(middle).toBe(part?.toJSON()[side]);
    expect(across ? own.height : own.width).toBe(across ? 200 : 320);
    expect(line.getAttribute('aria-orientation')).toBe(across ? 'vertical' : 'horizontal');
  });

  test('has no fault', async () => {
    await render(<Part />);
    await expectNoFaultsInAnyLook();
  });
});

describe('a sidebar with the width of the application', () => {
  test.each([true, false])('tells each change, and the browser stores nothing: line %s', async (line) => {
    localStorage.setItem('app:sidebar', '500');
    const change = vi.fn();
    const screen = await render(<App onChange={change} line={line} />);
    expect(width(screen, 'side')).toBe(400);
    const drag = hold(handle(screen, 'Folders'));
    drag.move(60);
    expect(change).not.toHaveBeenCalled();
    drag.end();
    await expect.poll(() => width(screen, 'side')).toBe(460);
    handle(screen, 'Folders').focus();
    await userEvent.keyboard('{ArrowLeft}{Enter}');
    expect(width(screen, 'side')).toBe(320);
    expect(change.mock.calls.flat()).toEqual([460, 444, 320]);
    expect(localStorage.getItem('app:sidebar')).toBe('500');
  });

  test('a width that the application refuses goes back', async () => {
    const screen = await render(
      <Workspace sidebar={{ label: 'Folders', content: 'Inbox', size: 400, onSizeChange: vi.fn() }}>
        Text
      </Workspace>,
    );
    const drag = hold(handle(screen, 'Folders'));
    drag.move(60);
    expect(width(screen, 'side')).toBe(460);
    drag.end();
    expect(width(screen, 'side')).toBe(400);
  });

  test('a stored width also tells the application', async () => {
    const change = vi.fn();
    const screen = await render(
      <Workspace storageKey="app" sidebar={{ label: 'Folders', content: 'Inbox', onSizeChange: change }}>
        Text
      </Workspace>,
    );
    handle(screen, 'Folders').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(localStorage.getItem('app:sidebar')).toBe('336');
    await userEvent.keyboard('{Enter}');
    expect(localStorage.getItem('app:sidebar')).toBeNull();
    expect(change.mock.calls.flat()).toEqual([336, 320]);
  });
});
