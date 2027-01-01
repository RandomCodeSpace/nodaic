// The code of the viewer comes with the first press.
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Late from '../src/components/late.ts';
import { Lightbox, ProseImage, ViewerPlace } from '../src/index.ts';
import { setLook } from './setup.ts';

const network = vi.hoisted(() => ({ asked: 0, come: (): void => undefined, fail: (): void => undefined }));

vi.mock('../src/components/late.ts', async (original): Promise<typeof Late> => {
  const all = await original<typeof Late>();
  const late: typeof Late.late = (load) => {
    if (!load.toString().includes('viewer')) return all.late(load);
    return all.late(async () => {
      network.asked += 1;
      await new Promise<void>((come, fail) => {
        network.come = come;
        network.fail = () => fail(new Error('offline'));
      });
      return load();
    });
  };
  return { ...all, late };
});

const src = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"/>')}`;
const picture = page.getByRole('button', { name: 'Sales' });
const viewer = page.getByRole('dialog');
const after = async (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(800, 700);
});

test('says after 300 ms that it waits, and something else ends the wish', async () => {
  await render(
    <ViewerPlace>
      <ProseImage src={src} alt="Sales" />
      <button type="button">Other</button>
      <Lightbox label="Open" images={[{ src, alt: 'Costs' }]} />
    </ViewerPlace>,
  );
  const open = page.getByRole('button', { name: 'Open', exact: true });
  const ends: [string, () => unknown][] = [
    [
      'a step of the wheel',
      () => open.element().dispatchEvent(new WheelEvent('wheel', { deltaY: 9, bubbles: true })),
    ],
    ['a key', () => userEvent.keyboard('x')],
    ['a press at a different place', () => page.getByRole('button', { name: 'Other' }).click()],
  ];
  // The picture has its own size.
  await expect.poll(() => picture.element().getBoundingClientRect().width).toBeLessThan(100);
  for (const control of [picture, open])
    for (const [name, end] of ends) {
      const { width, height } = control.element().getBoundingClientRect();
      const start = performance.now();
      await control.click();
      await expect.element(control).toHaveAttribute('aria-busy', 'true');
      // A mark for a shorter time would only flash.
      expect(performance.now() - start, name).toBeGreaterThan(299);
      expect(document.querySelectorAll('.nd-spinner'), name).toHaveLength(1);
      const now = control.element().getBoundingClientRect();
      expect([now.width, now.height], name).toEqual([width, height]);
      await end();
      await expect.element(control).not.toHaveAttribute('aria-busy');
      expect(document.querySelector('.nd-spinner'), name).toBeNull();
      expect(control.element().hasAttribute('data-disabled'), name).toBe(false);
    }
  await expect.element(viewer).not.toBeInTheDocument();
  network.fail();
  await after(20);
  network.asked = 0;
});

// The code stays in the page when it is there. So what is lost comes first.
test('without a network, the button says it, and the next press tries it again', async () => {
  await render(
    <ViewerPlace>
      <ProseImage src={src} alt="Sales" />
    </ViewerPlace>,
  );
  expect(network.asked).toBe(0);
  await picture.click();
  await expect.poll(() => network.asked).toBe(1);
  network.fail();
  await expect.element(page.getByText('Loading failed. Open it again to try once more.')).toBeVisible();
  await expect.element(viewer).not.toBeInTheDocument();
  await picture.click();
  await expect.poll(() => network.asked).toBe(2);
  // A person who goes on must not lose the next keys to the viewer.
  await userEvent.keyboard('x');
  network.come();
  await after(100);
  await expect.element(viewer).not.toBeInTheDocument();
  await picture.click();
  await expect.element(viewer).toBeVisible();
  expect(network.asked).toBe(2);
});
