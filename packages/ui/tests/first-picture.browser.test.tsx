import { useLayoutEffect, type ReactElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { Button, DocumentTabs, ImageStrip, Workspace } from '../src/index.ts';
import { setLook } from './setup.ts';

// While an application starts, each question for a size or a style makes the browser do all styles and the layout at once,
// and then again for its picture. The first message of a ResizeObserver comes after the layout of the picture, so it is
// free. For the first consumer, this was 9 % of the style time of the first page. `Tabs` is not here: Base UI asks for sizes.

const nothing = (): void => undefined;
const Page = ({ panel }: { panel: boolean }): ReactElement => (
  <Workspace
    sidebar={{ label: 'Folders', content: <Button>One</Button> }}
    panel={{ id: 'notes', label: 'Notes', open: panel, onOpenChange: nothing, content: <Button>Two</Button> }}
  >
    <DocumentTabs
      id="files"
      label="Files"
      value="b"
      onValueChange={nothing}
      onClose={nothing}
      options={[
        { value: 'a', label: 'one.txt' },
        { value: 'b', label: 'two.txt' },
      ]}
    />
    <ImageStrip label="Pictures" images={[{ src: 'data:,', alt: 'One' }]} />
  </Workspace>
);

/** `onReady` runs after the last effect before the picture. */
function Start({ onReady, children }: { onReady: () => void; children: ReactNode }): ReactNode {
  useLayoutEffect(onReady, [onReady]);
  return children;
}

function start(element: ReactElement, onReady = nothing): void {
  const place = document.createElement('div');
  document.body.append(place);
  const root = createRoot(place);
  onTestFinished(() => {
    root.unmount();
    place.remove();
  });
  flushSync(() => root.render(<Start onReady={onReady}>{element}</Start>));
}

afterEach(() => vi.restoreAllMocks());

test('the first render asks for no size and no style', async () => {
  setLook('paper', 'light');
  await page.viewport(1400, 800);
  let hears = true;
  const asked: string[] = [];
  const hear = (name: string): void => {
    if (hears) asked.push(`${name} ${new Error(name).stack ?? ''}`);
  };
  for (const name of ['clientHeight', 'clientWidth', 'scrollHeight', 'scrollWidth'] as const) {
    // oxlint-disable-next-line typescript/unbound-method -- it gets its element below
    const real = Object.getOwnPropertyDescriptor(Element.prototype, name)?.get;
    vi.spyOn(Element.prototype, name, 'get').mockImplementation(function get(this: Element) {
      hear(name);
      return Number(real?.call(this));
    });
  }
  // oxlint-disable-next-line typescript/unbound-method -- each one gets its element below
  const { getBoundingClientRect, checkVisibility } = Element.prototype;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function ask(this: Element) {
    hear('getBoundingClientRect');
    return getBoundingClientRect.call(this);
  });
  vi.spyOn(Element.prototype, 'checkVisibility').mockImplementation(function ask(this: Element, options) {
    hear('checkVisibility');
    return checkVisibility.call(this, options);
  });
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((...given) => {
    hear('getComputedStyle');
    return style(...given);
  });
  start(<Page panel={false} />, () => {
    hears = false;
  });
  expect(hears).toBe(false);
  expect(asked).toEqual([]);
});

test('the first picture of an open panel in a narrow window is also its last one', async () => {
  await page.viewport(700, 800);
  start(<Page panel />);
  const panel = document.querySelector('.nd-workspace-place');
  const aside = document.querySelector('.nd-workspace-panel');
  if (!panel || !aside) throw new Error('No panel');
  const looks = (): unknown[] =>
    [panel, aside].map((part) => {
      const { display, position, zIndex, background, boxShadow, transform } = getComputedStyle(part);
      const { left, top, width, height } = part.getBoundingClientRect();
      return [display, position, zIndex, background, boxShadow, transform, left, top, width, height];
    });
  const first = await new Promise<unknown[]>((done) => {
    const sizes = new ResizeObserver(() => {
      sizes.disconnect();
      done(looks());
    });
    sizes.observe(aside);
  });
  // It is a window only when the browser says that it is visible.
  await expect.poll(() => panel.getAttribute('role')).toBe('dialog');
  expect(document.querySelector('main')?.closest('[inert], [data-nd-behind]')).not.toBeNull();
  expect(looks()).toEqual(first);
});
