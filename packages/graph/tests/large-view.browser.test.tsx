// The code of the large view loads with the first press on its button. The window that comes late must take no keys.
import '../src/styles.css';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import type * as Internal from '../../ui/src/internal.ts';
import { MermaidBlock } from '../src/mermaid/index.ts';
import { ready } from './parts.tsx';

const network = vi.hoisted(() => ({
  come: (): void => undefined,
  fail: (): void => undefined,
}));

// Only the first press waits for the code, so each try waits for the test here.
vi.mock('@nodaic/ui/internal', async (original): Promise<typeof Internal> => {
  const all = await original<typeof Internal>();
  const late: typeof Internal.late = (load) => {
    if (!load.toString().includes('large-view')) return all.late(load);
    return all.late(async () => {
      await new Promise<void>((come, fail) => {
        network.come = come;
        network.fail = () => fail(new Error('offline'));
      });
      return load();
    });
  };
  return { ...all, late };
});

const button = page.getByRole('button', { name: 'Large view' });
const field = page.getByRole('textbox');
const dialog = page.getByRole('dialog');
const after = async (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));

beforeEach(async () => {
  await page.viewport(800, 700);
  setLook('paper', 'light');
  const screen = await render(
    <>
      <input aria-label="Search" />
      <MermaidBlock text={'flowchart TD\n a[Start] --> b[End]'} />
    </>,
  );
  await ready(screen.container);
});

// In this order: the code stays in the page when it is there.
test('without a network the button says it, and the page stays', async () => {
  await button.click();
  network.fail();
  await expect.element(page.getByText('Loading failed. Open it again to try once more.')).toBeInTheDocument();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toBeVisible();
});

test('a person who types on keeps the keys, and the next press opens the window', async () => {
  await button.click();
  await field.click();
  await userEvent.keyboard('a');
  network.come();
  await after(300);
  await userEvent.keyboard('b');
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(field).toHaveValue('ab');
  await button.click();
  await expect.element(dialog).toBeVisible();
});
