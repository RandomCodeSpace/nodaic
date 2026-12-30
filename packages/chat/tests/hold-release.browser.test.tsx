import { EditIcon, IconButton, ImageStrip, Menu, MenuItem, MoreIcon, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { cdp, page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { MermaidBlock } from '../../graph/src/mermaid/index.ts';
import '../../graph/src/styles.css';
import { finger } from '../../ui/tests/finger.ts';
import { FileCard, Message, MessageActions } from '../src/index.ts';
import { setLook } from './setup.ts';

// A person holds a message to see its menu. The finger is often over a file, a picture or a link, and it comes up there. This
// is no press of it.

const picture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="green"/></svg>')}`;
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const isHeld = (): boolean => document.querySelector('[data-nd-held]') !== null;
const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));

interface Point {
  x: number;
  y: number;
}
const middle = (selector: string): Point => {
  const { left, top, width, height } = find(selector).getBoundingClientRect();
  return { x: left + width / 2, y: top + Math.min(height / 2, 60) };
};

/** A real finger. The frame of the test is a part of the window. */
async function touch(type: 'touchStart' | 'touchMove' | 'touchEnd', point?: Point): Promise<void> {
  const frame = window.frameElement?.getBoundingClientRect() ?? new DOMRect();
  const scale = frame.width > 0 ? frame.width / innerWidth : 1;
  const touchPoints = point ? [{ x: frame.left + point.x * scale, y: frame.top + point.y * scale }] : [];
  await cdp().send('Input.dispatchTouchEvent', { type, touchPoints });
}
/** Holds and lets go. A browser sends one click for this, also late. If this one sends none, the test does it. */
async function hold(point: Point, move?: Point): Promise<void> {
  let clicks = 0;
  const count = (): void => {
    clicks += 1;
  };
  window.addEventListener('click', count, true);
  await touch('touchStart', point);
  await wait(650);
  if (move) await touch('touchMove', move);
  await touch('touchEnd');
  await wait(300);
  window.removeEventListener('click', count, true);
  if (clicks === 0 && !move)
    document
      .elementFromPoint(point.x, point.y)
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
}
async function tap(point: Point): Promise<void> {
  await touch('touchStart', point);
  await touch('touchEnd');
  await wait(400);
}

const touchEvent = (type: string): MouseEvent =>
  type.startsWith('pointer')
    ? new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch' })
    : new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1 });

const parts: Record<string, [string, (press: () => void) => ReactElement]> = {
  'a file card': [
    '.nd-file-card button, .nd-file-card a',
    (press) => <FileCard name="report.pdf" onOpen={press} />,
  ],
  'a picture': [
    '.nd-image-strip button, .nd-image-strip a',
    (press) => (
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- only the test listens
      <div onClick={press}>
        <ImageStrip label="Pictures" images={[{ src: picture, alt: 'One' }]} />
      </div>
    ),
  ],
  'a link': [
    '.link',
    (press) => (
      <a
        className="link"
        href="#there"
        onClick={(event) => {
          event.preventDefault();
          press();
        }}
      >
        The complete report of March
      </a>
    ),
  ],
  'a diagram': [
    '.nd-diagram-body button, .nd-graph-picture',
    (press) => (
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- only the test listens
      <div onClick={press}>
        <MermaidBlock text={'flowchart LR\n a[Start] --> b[End]'} />
      </div>
    ),
  ],
};

function Held({ children }: { children: ReactElement }): ReactElement {
  return (
    <div ref={(element) => element?.setAttribute('style', 'padding: 40px 8px 400px')}>
      <Message
        from="assistant"
        actionsPlace="over"
        actions={
          <MessageActions copy="a">
            <IconButton label="Edit">
              <EditIcon />
            </IconButton>
          </MessageActions>
        }
      >
        {children}
      </Message>
    </div>
  );
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(390, 740);
});
afterEach(() => page.viewport(1000, 700));

describe.runIf(server.browser === 'chromium')('a finger that holds', () => {
  beforeEach(() => finger(true));
  afterEach(() => finger(false));

  test.each(Object.entries(parts))(
    '%s in a message opens the menu, the release does nothing, and the next tap works',
    async (_, [selector, draw]) => {
      const press = vi.fn<() => void>();
      await render(<Held>{draw(press)}</Held>);
      await expect.poll(() => document.querySelector(selector), { timeout: 15_000 }).not.toBeNull();
      await wait(300);
      const point = middle(selector);
      await hold(point);
      expect(isHeld()).toBe(true);
      expect(press).not.toHaveBeenCalled();
      expect(isHeld()).toBe(true);
      // Only one click is a part of the hold.
      await tap(point);
      expect(press).toHaveBeenCalledOnce();
      expect(isHeld()).toBe(false);
    },
  );

  test.each(Object.entries(parts))(
    '%s in a message and then moves does not press it or drag it',
    async (_, [selector, draw]) => {
      const press = vi.fn<() => void>();
      const drag = vi.fn<(event: DragEvent) => void>();
      const listen = (event: DragEvent): void => {
        if (!event.defaultPrevented) drag(event);
      };
      window.addEventListener('dragstart', listen);
      onTestFinished(() => window.removeEventListener('dragstart', listen));
      await render(<Held>{draw(press)}</Held>);
      await expect.poll(() => document.querySelector(selector), { timeout: 15_000 }).not.toBeNull();
      await wait(300);
      const point = middle(selector);
      await hold(point, { x: point.x + 60, y: point.y + 4 });
      await wait(300);
      expect(press).not.toHaveBeenCalled();
      expect(drag).not.toHaveBeenCalled();
      await tap(point);
      expect(press).toHaveBeenCalledOnce();
    },
  );

  test('a field for a text, or a button of the menu itself, opens no menu', async () => {
    await render(
      <Held>
        <TextInput aria-label="Name" defaultValue="Ada" />
      </Held>,
    );
    await hold(middle('.nd-message-body input'));
    expect(isHeld()).toBe(false);
  });

  test('the button of a menu in the message does not open this menu at the release', async () => {
    await render(
      <Held>
        <Menu
          trigger={
            <IconButton label="More" className="own">
              <MoreIcon />
            </IconButton>
          }
        >
          <MenuItem>One</MenuItem>
        </Menu>
      </Held>,
    );
    await hold(middle('.own'));
    expect(isHeld()).toBe(true);
    await expect.element(page.getByRole('menuitem', { name: 'One' })).not.toBeInTheDocument();
  });

  test('a link outside of such a message keeps the menu of the browser, but the release does not press it', async () => {
    const press = vi.fn<() => void>();
    const [, draw] = parts['a link'] ?? [];
    await render(
      <>
        <Held>
          <p>Words</p>
        </Held>
        <div ref={(element) => element?.setAttribute('style', 'position: absolute; top: 300px; left: 20px')}>
          {draw?.(press)}
        </div>
      </>,
    );
    const link = find('.link');
    link.dispatchEvent(touchEvent('pointerdown'));
    const menu = touchEvent('contextmenu');
    link.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(false);
    link.dispatchEvent(touchEvent('pointerup'));
    link.dispatchEvent(touchEvent('click'));
    expect(press).not.toHaveBeenCalled();
    link.dispatchEvent(touchEvent('pointerdown'));
    link.dispatchEvent(touchEvent('pointerup'));
    link.dispatchEvent(touchEvent('click'));
    expect(press).toHaveBeenCalledOnce();
  });
});
