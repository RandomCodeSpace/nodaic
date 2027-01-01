// The place, the size and the anchor of a Popover.
import { createRef, useRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  ChoiceList,
  Menu,
  MenuItem,
  Popover,
  SearchInput,
  TextInput,
  type OpenDetails,
  type PopupAnchor,
} from '../src/index.ts';
import { corner, gone, popup, settle, wait } from './popups.tsx';
import './rooms.css';

const box = (): DOMRect => {
  const element = popup('Popover');
  if (!element) throw new Error('no popover');
  return element.getBoundingClientRect();
};
const many = Array.from({ length: 60 }, (_, line) => <p key={line}>Line {line} of the report</p>);

beforeEach(async () => {
  await page.viewport(1000, 700);
});
afterEach(() => {
  document.getSelection()?.removeAllRanges();
});

/** An open popover at a rectangle. */
function At({
  anchor,
  ...rest
}: {
  anchor: PopupAnchor | null;
  side?: 'left' | 'right';
  long?: boolean;
}): ReactElement {
  const { long = false, ...more } = rest;
  return (
    <Popover
      {...more}
      open
      onOpenChange={() => {}}
      anchor={anchor}
      title="Filter"
      description="For this list"
    >
      {long ? many : <Button>Apply</Button>}
    </Popover>
  );
}

describe('the side', () => {
  const anchor = { x: 480, y: 300, width: 40, height: 30 };

  test('is left or right, and level with the anchor', async () => {
    const screen = await render(<At anchor={anchor} side="right" />);
    await settle('Popover');
    expect(Math.round(box().left)).toBe(526);
    expect(Math.round(box().top)).toBe(300);
    await screen.rerender(<At anchor={anchor} side="left" />);
    await expect.poll(() => Math.round(box().right)).toBe(474);
  });

  test('changes if there is no room', async () => {
    await render(<At anchor={{ x: 20, y: 300, width: 40, height: 30 }} side="left" />);
    await settle('Popover');
    expect(Math.round(box().left)).toBe(66);
  });
});

test('the description belongs to the popover', async () => {
  await render(<At anchor={{ x: 50, y: 50 }} />);
  await expect
    .element(page.getByRole('dialog', { name: 'Filter' }))
    .toHaveAccessibleDescription('For this list');
});

test('a search field above a list is a line of the popover, and not a box in it', async () => {
  const field = createRef<HTMLInputElement>();
  await render(
    <Popover open onOpenChange={() => {}} anchor={{ x: 50, y: 50 }} aria-label="Files">
      <SearchInput ref={field} label="Search" />
      <ChoiceList field={field} label="Files" options={[{ value: 'a', label: 'One' }]} onTake={() => {}} />
    </Popover>,
  );
  await settle('Popover');
  const input = field.current;
  if (!input) throw new Error('no field');
  expect(document.activeElement).toBe(input);
  const { backgroundColor, boxShadow, outlineStyle } = getComputedStyle(input);
  expect([backgroundColor, boxShadow, outlineStyle]).toEqual(['rgba(0, 0, 0, 0)', 'none', 'none']);
  // It goes from edge to edge.
  const line = input.parentElement?.getBoundingClientRect();
  expect(line?.left).toBeCloseTo(box().left + 1, 0);
  expect(line?.right).toBeCloseTo(box().right - 1, 0);
});

describe('the size', () => {
  test.each([
    [1000, 700],
    [390, 640],
    [320, 480],
  ])('at %i × %i, it is in the window, the body scrolls and the title stays', async (width, height) => {
    await page.viewport(width, height);
    await render(<At long anchor={{ x: width / 2, y: height / 2, width: 20, height: 20 }} />);
    await settle('Popover');
    const { left, right, top, bottom } = box();
    expect(left).toBeGreaterThanOrEqual(7.5);
    expect(right).toBeLessThanOrEqual(width - 7.5);
    expect(top).toBeGreaterThanOrEqual(7.5);
    expect(bottom).toBeLessThanOrEqual(height - 7.5);
    const title = page.getByRole('heading', { name: 'Filter' });
    const before = title.element().getBoundingClientRect().top;
    const body = document.querySelector('.nd-popover .nd-body');
    body?.scrollTo(0, 400);
    expect(body?.scrollTop).toBe(400);
    expect(title.element().getBoundingClientRect().top).toBe(before);
    await expect
      .poll(() => document.querySelector('.nd-popover-body')?.hasAttribute('data-above'))
      .toBe(true);
  });

  test('is not wider than the window, also with a width of the application', async () => {
    await page.viewport(320, 480);
    await render(
      <Popover open onOpenChange={() => {}} anchor={{ x: 200, y: 20 }} aria-label="Wide">
        <div className="test-huge">Wide</div>
      </Popover>,
    );
    await settle('Popover');
    expect(box().left).toBeGreaterThanOrEqual(7.5);
    expect(box().right).toBeLessThanOrEqual(312.5);
  });
});

/** A text, and a popover at the selected part of it. */
function Selected({ onPress }: { onPress: () => void }): ReactElement {
  const [range, setRange] = useState<Range | null>(null);
  return (
    <>
      <p id="text" className="test-text">
        Select a part of this sentence.
      </p>
      <button type="button" id="ask" onClick={() => setRange(document.getSelection()?.getRangeAt(0) ?? null)}>
        Ask
      </button>
      <Popover open={range !== null} onOpenChange={() => setRange(null)} anchor={range} aria-label="Marks">
        <Button onClick={onPress}>Mark</Button>
      </Popover>
    </>
  );
}

/** The press of the mouse opens the popover, before it ends. */
function Down(): ReactElement {
  const at = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" ref={at} onPointerDown={() => setOpen(true)}>
        Down
      </button>
      <Popover anchor={at} open={open} onOpenChange={setOpen} title="Filter">
        Text
      </Popover>
    </>
  );
}

describe('the anchor', () => {
  test('a selected text stays selected, also after a press in the popover', async () => {
    const press = vi.fn<() => void>();
    await render(<Selected onPress={press} />);
    const text = document.querySelector('#text')?.firstChild;
    if (!text) throw new Error('no text');
    // After a press on a text, Safari removes the selection with each move of the focus.
    await userEvent.click(text.parentElement ?? document.body);
    document.getSelection()?.setBaseAndExtent(text, 9, text, 13);
    const place = document.getSelection()?.getRangeAt(0).getBoundingClientRect();
    document.querySelector<HTMLElement>('#ask')?.click();
    await expect.poll(() => popup('Popover')).not.toBeNull();
    await settle('Popover');
    expect(document.getSelection()?.toString()).toBe('part');
    expect(Math.round(box().left)).toBe(Math.round(place?.left ?? 0));
    expect(Math.round(box().top)).toBe(Math.round((place?.bottom ?? 0) + 6));
    await page.getByRole('button', { name: 'Mark' }).click();
    expect(press).toHaveBeenCalledOnce();
    expect(document.getSelection()?.toString()).toBe('part');
  });

  test.each([
    ['opens it', true],
    ['changes it', false],
  ])('a press on it closes, also if the code of the application %s', async (_, always) => {
    const change = vi.fn<(open: boolean, details: OpenDetails) => void>();
    const press = vi.fn<() => void>();
    function Own(): ReactElement {
      const at = useRef<HTMLButtonElement>(null);
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button
            ref={at}
            onClick={() => {
              press();
              setOpen(always || !open);
            }}
          >
            <span>Own</span>
          </Button>
          <Popover
            anchor={at}
            open={open}
            title="Filter"
            onOpenChange={(next, details) => {
              change(next, details);
              setOpen(next);
            }}
          >
            <TextInput aria-label="Name" />
          </Popover>
        </>
      );
    }
    await render(<Own />);
    const own = page.getByRole('button', { name: 'Own', includeHidden: true });
    for (let count = 1; count < 3; count++) {
      await own.click();
      await expect.poll(() => popup('Popover')).not.toBeNull();
      await settle('Popover');
      await own.click();
      await gone('Popover');
      await wait(50);
      expect(popup('Popover')).toBeNull();
      expect(press).toHaveBeenCalledTimes(count);
      expect(change.mock.calls.map(([next, { reason }]) => [next, reason])).toEqual(
        Array.from({ length: count }, () => [false, 'press']),
      );
    }
    // The same with the keys. The popover stays while the focus is on its anchor.
    await own.click();
    await settle('Popover');
    own.element().focus();
    await wait(50);
    expect(popup('Popover')).not.toBeNull();
    await userEvent.keyboard('{Enter}');
    await gone('Popover');
    await wait(50);
    expect(popup('Popover')).toBeNull();
    // A press beside it is a press outside.
    await own.click();
    await settle('Popover');
    await userEvent.click(document.documentElement, { position: corner });
    await gone('Popover');
    expect(change.mock.lastCall?.[1].reason).toBe('outside');
  });

  test('the press that opened it does not close it', async () => {
    await render(<Down />);
    await page.getByRole('button', { name: 'Down' }).click();
    await wait(100);
    expect(popup('Popover')).not.toBeNull();
  });

  test('a press on the text of a selection is a press outside', async () => {
    await render(<Selected onPress={() => {}} />);
    const text = document.querySelector('#text')?.firstChild;
    if (!text) throw new Error('no text');
    document.getSelection()?.setBaseAndExtent(text, 9, text, 13);
    document.querySelector<HTMLElement>('#ask')?.click();
    await settle('Popover');
    await userEvent.click(text.parentElement ?? document.body);
    await gone('Popover');
  });

  test('keeps its place if the element goes away', async () => {
    const element = document.body.appendChild(document.createElement('div'));
    element.style.cssText = 'position: fixed; left: 300px; top: 200px; width: 50px; height: 20px';
    const screen = await render(<At anchor={element} />);
    await settle('Popover');
    const before = [box().left, box().top];
    expect(before.map(Math.round)).toEqual([300, 226]);
    element.remove();
    window.dispatchEvent(new Event('resize'));
    await wait(100);
    expect([box().left, box().top]).toEqual(before);
    await screen.unmount();
  });

  test('covers an anchor that is as large as the window', async () => {
    await render(<At anchor={{ x: 0, y: 0, width: 1000, height: 700 }} />);
    await settle('Popover');
    expect(box().top).toBeGreaterThanOrEqual(8);
    expect(box().bottom).toBeLessThanOrEqual(692);
    // It goes away with an anchor that nobody sees.
    await render(<At anchor={{ x: 0, y: 900, width: 100, height: 20 }} />);
    await expect
      .poll(() => [...document.querySelectorAll('.nd-popover')].at(-1)?.getBoundingClientRect().top)
      .toBeGreaterThan(690);
  });

  test('goes with an element that something else in the page moves', async () => {
    const list = document.body.appendChild(document.createElement('div'));
    const [above, element] = [document.createElement('div'), document.createElement('div')];
    element.style.cssText = 'width: 50px; height: 20px';
    list.append(above, element);
    const screen = await render(<At anchor={element} />);
    await settle('Popover');
    const { top } = box();
    above.style.height = '120px';
    await expect.poll(() => box().top).toBe(top + 120);
    // Also the next time
    above.style.height = '40px';
    await expect.poll(() => box().top).toBe(top + 40);
    await screen.unmount();
    list.remove();
  });

  test('a value that is no place does not break the page', async () => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an application in JavaScript can give this
    for (const wrong of ['x', 3, {}, { x: Number.NaN, y: 2 }] as unknown as PopupAnchor[]) {
      const screen = await render(<At anchor={wrong} />);
      await settle('Popover');
      expect(box().left).toBeGreaterThanOrEqual(0);
      await screen.unmount();
    }
  });
});

const fieldBox = (): DOMRect => {
  const element = document.querySelector('[data-testid=field]');
  if (!element) throw new Error('no field');
  return element.getBoundingClientRect();
};

function InField({ kind, count = 3 }: { kind: 'menu' | 'popover'; count?: number }): ReactElement {
  const anchor = useRef<HTMLDivElement>(null);
  const lines = Array.from({ length: count }, (_, line) => line);
  return (
    <div className="low" ref={anchor} data-testid="field">
      <TextInput aria-label="Note" />
      {kind === 'menu' ? (
        <Menu anchor={anchor} align="end" trigger={<Button>Add</Button>}>
          {lines.map((line) => (
            <MenuItem key={line}>Line {line}</MenuItem>
          ))}
        </Menu>
      ) : (
        <Popover anchor={anchor} align="end" title="Add" trigger={<Button>Add</Button>}>
          {lines.map((line) => (
            <p key={line}>Line {line}</p>
          ))}
        </Popover>
      )}
    </div>
  );
}

const panelBox = (): DOMRect => {
  const element = document.querySelector('.nd-menu, .nd-popover');
  if (!element) throw new Error('no panel');
  return element.getBoundingClientRect();
};
const placeAt = (margin: string): void => {
  document.querySelector('.low')?.setAttribute('style', `margin:${margin};width:500px;padding:20px`);
};

describe('a button with a different anchor', () => {
  test.each(['menu', 'popover'] as const)('a %s stands 6 px outside of it, at its edge', async (kind) => {
    await render(<InField kind={kind} />);
    placeAt('100px 0 0 200px');
    await userEvent.click(page.getByRole('button', { name: 'Add' }));
    await expect.poll(() => Math.round(panelBox().top - fieldBox().bottom)).toBe(6);
    expect(panelBox().right).toBeCloseTo(fieldBox().right, 0);
    // The button closes it, and not the anchor.
    await userEvent.click(page.getByRole('button', { name: 'Add' }));
    await expect.poll(() => document.querySelector('.nd-menu, .nd-popover')).toBeNull();
    await expect.element(page.getByRole('button', { name: 'Add' })).toHaveFocus();
  });

  test.each(['menu', 'popover'] as const)('a long %s scrolls, and never covers it', async (kind) => {
    await render(<InField kind={kind} count={80} />);
    placeAt('400px 0 0 200px');
    await userEvent.click(page.getByRole('button', { name: 'Add' }));
    // A popover can also stand at the side, if there is room only there.
    const gap = (): number => {
      const [field, panel] = [fieldBox(), panelBox()];
      return Math.round(
        Math.max(field.top - panel.bottom, panel.top - field.bottom, panel.left - field.right),
      );
    };
    await expect.poll(gap).toBe(6);
    expect(panelBox().top).toBeGreaterThanOrEqual(8);
    expect(panelBox().bottom).toBeLessThanOrEqual(innerHeight - 8);
    // The field grows with its words.
    document.querySelector<HTMLElement>('.low')?.style.setProperty('padding', '40px');
    await expect.poll(gap).toBe(6);
  });
});
