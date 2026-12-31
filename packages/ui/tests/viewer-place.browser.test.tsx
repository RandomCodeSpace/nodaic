// A picture that opens in the place of the content of a page, and not in a window.
import * as React from 'react';
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ImageStrip, Lightbox, ProseImage, ViewerPlace, Workspace } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import './rooms.css';

const drawing = (width: number, height: number, color = '#1b51a5'): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}"><rect width="100%" height="100%" fill="${color}"/></svg>`)}`;
const images = [
  { src: drawing(640, 400), alt: 'Sales' },
  { src: drawing(300, 900, '#a00'), alt: 'Costs', facts: '3 KB' },
];
const nothing = (): void => undefined;

const viewer = page.getByRole('dialog');
const button = (name: string) => page.getByRole('button', { name, exact: true });
const picture = page.getByRole('button', { name: 'Sales' });
const lineOf = (name: string | RegExp, role: 'button' | 'link' = 'button'): DOMRect =>
  viewer.getByRole(role, { name, exact: true }).element().getBoundingClientRect();
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const boxOf = (selector: string): number[] => {
  const { x, y, width, height } = find(selector).getBoundingClientRect();
  return [x, y, width, height].map(Math.round);
};
/** The browser draws nothing of the content, and gives it no focus. */
const isCovered = (): boolean =>
  getComputedStyle(find('.nd-viewer-below')).contentVisibility === 'hidden' || find('.nd-viewer-below').inert;
const percent = (): string => find('.nd-viewer-percent').textContent;
const after = async (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));
/** From now on, a picture does not come, until the test calls the result. */
function holdPictures(): () => void {
  const late: Element[] = [];
  const hold = (event: Event): void => {
    if (!(event.target instanceof HTMLImageElement)) return;
    event.stopImmediatePropagation();
    late.push(event.target);
  };
  // The window does not hear it.
  document.addEventListener('load', hold, true);
  return () => {
    document.removeEventListener('load', hold, true);
    for (const image of late) image.dispatchEvent(new Event('load'));
  };
}
const isOpen = async (): Promise<void> => {
  await expect.element(viewer).toBeVisible();
  await expect.poll(() => document.querySelector('[data-there]')).not.toBeNull();
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
};
const lines = Array.from({ length: 60 }, (_, index) => <p key={index}>Line {index}</p>);

function App({ foot = true, onSide = nothing }: { foot?: boolean; onSide?: () => void }): ReactElement {
  const [text, setText] = useState('');
  return (
    <Workspace
      sidebar={{
        label: 'Folders',
        content: (
          <button type="button" onClick={onSide}>
            Inbox
          </button>
        ),
      }}
    >
      <ViewerPlace
        foot={
          foot ? (
            <input
              aria-label="Message"
              value={text}
              onChange={({ currentTarget }) => setText(currentTarget.value)}
            />
          ) : undefined
        }
      >
        {lines}
        <ProseImage
          src={drawing(640, 400)}
          alt="Sales"
          width={640}
          height={400}
          fileName="sales.png"
          facts="47 KB"
          original="/original.png"
          download="/sales.png"
        />
        {lines}
      </ViewerPlace>
    </Workspace>
  );
}

const MayGo = ({ there }: { there: boolean }): ReactElement => (
  <ViewerPlace className="test-box">
    <p>Text</p>
    {there ? <ProseImage src={drawing(640, 400)} alt="Sales" /> : null}
  </ViewerPlace>
);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1440, 900);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('a picture in the place of the content', () => {
  test('stands beside the sidebar, which stays in use, and the content keeps its place', async () => {
    const side = vi.fn();
    await render(<App onSide={side} />);
    picture.element().scrollIntoView({ block: 'center' });
    const { scrollTop } = find('.nd-viewer-below');
    expect(scrollTop).toBeGreaterThan(100);
    expect(document.querySelector('.nd-viewer-foot')).toBeNull();
    await picture.click();
    await isOpen();
    await expect.element(viewer).toHaveAccessibleName('sales.png');
    expect(boxOf('.nd-viewer-over')).toEqual([320, 0, 1120, 900]);
    expect(boxOf('.nd-viewer-head')).toEqual([320, 0, 1120, 48]);
    expect(find('.nd-viewer-facts').textContent).toBe('640 × 400, 47 KB');
    // It fills the place without 16 px at each side: 1088 of 640.
    expect(percent()).toBe('170%');
    expect(document.querySelector('.nd-backdrop')).toBeNull();
    expect(isCovered()).toBe(true);
    expect(document.activeElement).toBe(find('.nd-viewer-box'));
    await expectNoFaults();
    await button('Inbox').click();
    expect(side).toHaveBeenCalledOnce();
    await expect.element(viewer).toBeVisible();
    await button('Close').click();
    await expect.element(viewer).not.toBeInTheDocument();
    await expect.element(picture).toHaveFocus();
    expect(isCovered()).toBe(false);
    expect(find('.nd-viewer-below').scrollTop).toBe(scrollTop);
  });

  test('has a link to the original and one that saves the file', async () => {
    await render(<App />);
    await picture.click();
    await isOpen();
    const original = page.getByRole('link', { name: 'Open original' });
    await expect.element(original).toHaveAttribute('target', '_blank');
    const save = page.getByRole('link', { name: 'Download' });
    await expect.element(save).toHaveAttribute('href', '/sales.png');
    await expect.element(save).toHaveAttribute('download', 'sales.png');
  });

  test('closes with Escape, but not from a field with a text', async () => {
    await render(<App />);
    await picture.click();
    await isOpen();
    await userEvent.type(page.getByRole('textbox', { name: 'Message' }), 'Hi{Escape}');
    await expect.element(viewer).toBeVisible();
    await userEvent.keyboard('{Backspace}{Backspace}{Escape}');
    await expect.element(viewer).not.toBeInTheDocument();
    await expect.element(picture).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await isOpen();
    // The focus is nowhere.
    find('.nd-viewer-box').blur();
    await userEvent.keyboard('{Escape}');
    await expect.element(viewer).not.toBeInTheDocument();
  });

  test('in a panel, Escape closes the picture first', async () => {
    const change = vi.fn();
    const key = vi.fn();
    await render(
      <Workspace
        panel={{
          id: 'files',
          label: 'Files',
          open: true,
          onOpenChange: change,
          content: (
            <ViewerPlace>
              {/* For React, the viewer is in this part. */}
              <div role="presentation" onKeyDown={key}>
                <ProseImage src={drawing(640, 400)} alt="Sales" />
              </div>
            </ViewerPlace>
          ),
        }}
      />,
    );
    await picture.click();
    await isOpen();
    await userEvent.keyboard('+{ArrowDown}');
    await userEvent.keyboard('{Escape}');
    await expect.element(viewer).not.toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
    expect(key).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledWith(false, { reason: 'escape' });
  });

  test('closes with Back, and leaves no entry', async () => {
    history.replaceState({ own: 'state' }, '');
    await render(<App />);
    await picture.click();
    await isOpen();
    await expect.poll(() => 'ndSheet' in history.state).toBe(true);
    history.back();
    await expect.element(viewer).not.toBeInTheDocument();
    await expect.element(picture).toHaveFocus();
    expect(history.state).toEqual({ own: 'state' });
    history.replaceState(null, '');
  });

  test('zooms with the keys, the buttons and the wheel, and "Fit" brings it back', async () => {
    await render(<App foot={false} />);
    await picture.click();
    await isOpen();
    await userEvent.keyboard('+');
    expect(percent()).toBe('213%');
    await userEvent.keyboard('-');
    expect(percent()).toBe('170%');
    await button('Zoom in').click();
    await button('Fit').click();
    expect(percent()).toBe('170%');
    await page.getByRole('button', { name: /^\d+%$/ }).click();
    expect(percent()).toBe('100%');
    find('.nd-viewer-box').dispatchEvent(
      new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true }),
    );
    expect(percent()).toBe('132%');
    await page.viewport(1300, 800);
    await new Promise((done) => setTimeout(done, 60));
    // The choice of the person stays.
    expect(percent()).toBe('132%');
    find('.nd-viewer-box').focus();
    await userEvent.keyboard('0');
    expect(percent()).toBe('148%');
  });
});

describe('the content below a picture', () => {
  test('takes no focus and no press', async () => {
    const press = vi.fn();
    await render(
      <ViewerPlace className="test-box">
        <Lightbox label="Open" images={[{ src: drawing(640, 400), alt: 'Sales' }]} />
        <button type="button" onClick={press}>
          Below
        </button>
        {lines}
      </ViewerPlace>,
    );
    // It scrolls, so it has a stop for the Tab key.
    await expect.poll(() => find('.nd-viewer-below').tabIndex).toBe(0);
    const { x, y } = button('Below').element().getBoundingClientRect();
    await button('Open').click();
    await isOpen();
    expect(find('.nd-viewer-below').tabIndex).toBe(-1);
    const below = document.querySelectorAll<HTMLElement>('.nd-viewer-below button');
    expect(below).toHaveLength(2);
    expect(document.elementFromPoint(x + 5, y + 5)?.closest('.nd-viewer-over')).not.toBeNull();
    for (let count = 0; count < 12; count += 1) {
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
      expect(document.activeElement?.closest('.nd-viewer-below')).toBeNull();
    }
    for (const each of below) expect(each.checkVisibility()).toBe(false);
    await button('Close').click();
    await expect.poll(() => find('.nd-viewer-below').tabIndex).toBe(0);
  });

  test.each([[true], [false]])(
    'gets no new style for each element if the browser can skip it: %s',
    async (skips) => {
      if (!skips) vi.spyOn(CSS, 'supports').mockReturnValue(false);
      await render(<App />);
      await picture.click();
      await isOpen();
      expect(find('.nd-viewer-below').inert).toBe(!skips);
      await button('Close').click();
      await expect.element(picture).toHaveFocus();
      expect(isCovered()).toBe(false);
    },
  );

  test.each([
    ['row', [200, 0, 800, 600]],
    ['column', [0, 50, 1000, 550]],
  ])('takes the space that is left in a %s', async (way, box) => {
    await page.viewport(1000, 800);
    await render(
      <div className={`test-flex test-flex-${way}`}>
        <div className="test-flex-side" />
        <ViewerPlace>
          <ProseImage src={drawing(64, 40)} alt="Sales" />
        </ViewerPlace>
      </div>,
    );
    const { x, y } = find('.test-flex').getBoundingClientRect();
    const place = (): number[] => boxOf('.nd-viewer-place').map((each, at) => each - ([x, y][at] ?? 0));
    expect(place()).toEqual(box);
    await picture.click();
    await isOpen();
    expect(place()).toEqual(box);
    expect(boxOf('.nd-viewer')).toEqual(boxOf('.nd-viewer-place'));
  });

  test('keeps the height of a place that has none of its own', async () => {
    await render(
      <ViewerPlace>
        {lines}
        <ProseImage src={drawing(640, 400)} alt="Sales" />
      </ViewerPlace>,
    );
    await picture.click();
    const { height } = find('.nd-viewer-place').getBoundingClientRect();
    expect(height).toBeGreaterThan(1000);
    await isOpen();
    expect(find('.nd-viewer-place').getBoundingClientRect().height).toBeCloseTo(height, 0);
  });

  test('gives the focus to the place if what opened the picture is gone', async () => {
    const screen = await render(<MayGo there />);
    await picture.click();
    await isOpen();
    await screen.rerender(<MayGo there={false} />);
    await expect.element(viewer).not.toBeInTheDocument();
    await expect.poll(() => document.activeElement).toBe(find('.nd-viewer-below'));
  });

  test('costs nothing in a drag: no size is asked for, and no text changes', async () => {
    await render(<App />);
    await picture.click();
    await isOpen();
    await userEvent.keyboard('+');
    const box = find('.nd-viewer-box');
    const send = (type: string, x: number): boolean =>
      box.dispatchEvent(
        new PointerEvent(type, { pointerId: 1, clientX: x, clientY: 400, button: 0, bubbles: true }),
      );
    vi.spyOn(box, 'setPointerCapture').mockReturnValue();
    send('pointerdown', 700);
    const asked = [
      vi.spyOn(Element.prototype, 'getBoundingClientRect'),
      vi.spyOn(Element.prototype, 'clientWidth', 'get'),
      vi.spyOn(Element.prototype, 'clientHeight', 'get'),
    ];
    const texts = new MutationObserver(() => undefined);
    texts.observe(find('.nd-viewer-head'), { childList: true, characterData: true, subtree: true });
    const { transform } = find('.nd-viewer-paper').style;
    for (let x = 700; x < 760; x += 10) send('pointermove', x);
    expect(find('.nd-viewer-paper').style.transform).not.toBe(transform);
    expect(texts.takeRecords()).toEqual([]);
    for (const read of asked) expect(read).not.toHaveBeenCalled();
    send('pointerup', 760);
  });
});

describe('several pictures', () => {
  test('have buttons and arrow keys, and the focus goes to the thumbnail of the last one', async () => {
    await render(
      <ViewerPlace className="test-box">
        <ImageStrip label="Charts" images={images} />
      </ViewerPlace>,
    );
    await picture.click();
    await isOpen();
    expect(find('.nd-viewer-number').textContent).toBe('1 of 2');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(viewer).toHaveAccessibleName('Costs');
    await expect.poll(() => find('.nd-viewer-facts').textContent).toBe('300 × 900, 3 KB');
    await button('Next').click();
    await expect.element(viewer).toHaveAccessibleName('Sales');
    await button('Previous').click();
    await expect.poll(() => find('.nd-viewer-number').textContent).toBe('2 of 2');
    await userEvent.keyboard('{Escape}');
    await expect.element(button('Costs')).toHaveFocus();
  });

  test.each([['Zoom in'], ['Zoom out'], ['Fit'], [/^\d+%$/]])(
    'the button %s keeps the focus and the keys while the next picture loads',
    async (name) => {
      await render(
        <ViewerPlace className="test-box">
          <ImageStrip label="Charts" images={images} />
        </ViewerPlace>,
      );
      await picture.click();
      await isOpen();
      const tool = page.getByRole('button', { name, exact: true }).element();
      await userEvent.click(tool);
      // Safari gives a pressed button no focus.
      tool.focus();
      const come = holdPictures();
      await userEvent.keyboard('{ArrowRight}');
      await expect.element(viewer).toHaveAccessibleName('Costs');
      await after(100);
      expect(document.querySelector('[data-there]')).toBeNull();
      expect(document.activeElement).toBe(tool);
      await userEvent.keyboard('+-0{Enter}');
      expect(percent()).toBe('');
      come();
      await isOpen();
      const first = percent();
      await userEvent.keyboard('+');
      expect(percent()).not.toBe(first);
      await userEvent.keyboard('0{ArrowRight}');
      await expect.element(viewer).toHaveAccessibleName('Sales');
      await expect.poll(() => document.activeElement).toBe(tool);
    },
  );

  test('say the name of the next one, and each name is there one time', async () => {
    await render(
      <ViewerPlace className="test-box">
        <ImageStrip label="Charts" images={images} />
      </ViewerPlace>,
    );
    await picture.click();
    await isOpen();
    await button('Next').click();
    await isOpen();
    expect(find('.nd-viewer [aria-live]').textContent).toBe('2 of 2, Costs');
    await expect.element(viewer.getByRole('group', { name: 'Costs' })).toBeVisible();
    expect(viewer.getByRole('img').elements()).toEqual([]);
  });

  test('the arrow keys move a picture that is larger than its place', async () => {
    const change = vi.fn();
    await render(
      <ViewerPlace className="test-box">
        <Lightbox label="Open" images={images} onValueChange={change} />
      </ViewerPlace>,
    );
    await button('Open').click();
    await isOpen();
    for (let count = 0; count < 4; count += 1) await userEvent.keyboard('+');
    const { left } = find('.nd-viewer-paper').getBoundingClientRect();
    await userEvent.keyboard('{ArrowRight}');
    expect(find('.nd-viewer-paper').getBoundingClientRect().left).toBeCloseTo(left - 80, 0);
    expect(change).not.toHaveBeenCalled();
    await userEvent.keyboard('0{ArrowRight}');
    expect(change).toHaveBeenCalledExactlyOnceWith(1);
    await button('Close').click();
    await expect.element(button('Open')).toHaveFocus();
  });
});

describe('a picture that is not there', () => {
  test('says that it loads, then that it failed, and a press tries it again', async () => {
    const src = '/slow-picture.png';
    await render(
      <ViewerPlace className="test-box">
        <Lightbox label="Open" images={[{ src, alt: 'Sales', original: '/original.png' }]} />
      </ViewerPlace>,
    );
    await button('Open').click();
    await expect.element(page.getByRole('group', { name: 'Sales' })).toBeVisible();
    await expect.element(page.getByRole('alert')).toHaveTextContent('Sales. The image could not be shown.');
    await expect.element(button('Zoom in')).toHaveAttribute('aria-disabled', 'true');
    await expect.element(page.getByRole('link', { name: 'Open original' })).toBeVisible();
    await expectNoFaults();
    await button('Try again').click();
    // The new try has an element of its own, and the focus is not lost.
    expect(document.activeElement).toBe(find('.nd-viewer-box'));
    await expect.element(page.getByRole('alert')).toBeVisible();
  });
});

test.each([[390], [320]])(
  'on a phone of %i px, the head is one line, and the tools are below the picture',
  async (width) => {
    await page.viewport(width, 700);
    await render(
      <ViewerPlace className="test-box">
        <ImageStrip
          label="Charts"
          images={[
            {
              src: drawing(640, 400),
              alt: 'Sales',
              fileName: 'sales-of-the-first-half-of-the-year.png',
              facts: '47 KB',
              original: '/original.png',
              download: '/sales.png',
            },
            { src: drawing(300, 900), alt: 'Costs' },
          ]}
        />
      </ViewerPlace>,
    );
    await picture.click();
    await isOpen();
    const box = find('.nd-viewer-box').getBoundingClientRect();
    expect(box.top).toBeLessThanOrEqual(45);
    expect(box.width).toBe(width);
    for (const each of [lineOf('Previous'), lineOf('Next'), lineOf('Close')])
      expect([each.top >= 0, each.bottom <= box.top]).toEqual([true, true]);
    const tools = [
      lineOf('Zoom out'),
      lineOf(/^\d+%$/),
      lineOf('Zoom in'),
      lineOf('Fit'),
      lineOf('Open original', 'link'),
      lineOf('Download', 'link'),
    ];
    for (const each of tools) {
      expect(each.top).toBeGreaterThanOrEqual(box.bottom);
      expect([each.left >= 0, each.right <= width, each.bottom <= 700]).toEqual([true, true, true]);
    }
    expect(new Set(tools.map(({ top }) => Math.round(top))).size).toBe(1);
    // A person can read the start of the name.
    expect(find('.nd-viewer-title').getBoundingClientRect().width).toBeGreaterThan(100);
    await expectNoFaults();
  },
);

test('with very large letters on a phone, the name keeps a line of its own', async () => {
  document.documentElement.classList.add('test-letters');
  onTestFinished(() => document.documentElement.classList.remove('test-letters'));
  await page.viewport(390, 700);
  await render(
    <ViewerPlace className="test-box">
      <ImageStrip label="Charts" images={images} />
    </ViewerPlace>,
  );
  await picture.click();
  await isOpen();
  const title = find('.nd-viewer-title').getBoundingClientRect();
  expect(title.width).toBeGreaterThan(200);
  expect(page.getByRole('button', { name: 'Next' }).element().getBoundingClientRect().top).toBeGreaterThan(
    title.top + 40,
  );
  for (const part of document.querySelectorAll('.nd-viewer :is(button, a)'))
    expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(390);
});

test('on a phone, it covers all, and Escape brings the focus back', async () => {
  await page.viewport(390, 700);
  await render(<App />);
  await picture.click();
  await isOpen();
  expect(boxOf('[role=dialog]')).toEqual([0, 0, 390, 700]);
  await expect.element(viewer).toHaveAccessibleName('sales.png');
  expect(document.querySelector('.nd-viewer-foot')).toBeNull();
  // Nothing goes out of the window.
  for (const part of document.querySelectorAll('.nd-viewer-head :is(button, a)'))
    expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(390);
  await expect.element(page.getByRole('link', { name: 'Download' })).toBeVisible();
  await expectNoFaults();
  await userEvent.keyboard('{Escape}');
  await expect.element(viewer).not.toBeInTheDocument();
  await expect.element(picture).toHaveFocus();
});

const { Activity }: Partial<typeof React> = { ...React };
const all = (mode: 'visible' | 'hidden'): ReactElement | null =>
  Activity ? (
    <>
      <Activity mode={mode}>
        <App />
      </Activity>
      <button type="button">Other</button>
    </>
  ) : null;

test.skipIf(!Activity)('stays open with its zoom while an `Activity` hides the page', async () => {
  const screen = await render(all('visible'));
  await picture.click();
  await isOpen();
  await userEvent.keyboard('+');
  const now = percent();
  await screen.rerender(all('hidden'));
  await button('Other').click();
  await new Promise((done) => setTimeout(done, 60));
  await screen.rerender(all('visible'));
  await expect.element(viewer).toBeVisible();
  expect(percent()).toBe(now);
  await expect.element(button('Other')).toHaveFocus();
});
