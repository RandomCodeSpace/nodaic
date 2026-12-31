// The code of the viewer comes with the first press.
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Late from '../src/components/late.ts';
import { ProseImage, ViewerPlace } from '../src/index.ts';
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
