// The live view and the large view load their code when a person wants them. Without it, the page stays as it is.
import '../src/styles.css';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import type * as Internal from '../../ui/src/internal.ts';
import { MermaidBlock, type MermaidView } from '../src/mermaid/index.ts';
import { ready } from './parts.tsx';

const network = vi.hoisted(() => ({
  come: (): void => undefined,
  fail: (): void => undefined,
}));

// Each try waits for the test, until the code is here.
vi.mock('@nodaic/ui/internal', async (original): Promise<typeof Internal> => {
  const all = await original<typeof Internal>();
  const late: typeof Internal.late = (load) => {
    if (!/large-view|live-flow/.test(load.toString())) return all.late(load);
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

const text = 'flowchart TD\n a[Start] --> b[End]';
const words = page.getByText('Loading failed. Open it again to try once more.');
const live = page.getByRole('radio', { name: 'Live' });
const nodes = (): number => document.querySelectorAll('.react-flow__node').length;
const drawings = (): number => document.querySelectorAll('.nd-diagram-press .nd-graph-drawing').length;
const height = (): number => document.querySelector('.nd-diagram-block')?.getBoundingClientRect().height ?? 0;

beforeEach(async () => {
  await page.viewport(800, 700);
  setLook('paper', 'light');
});

// In each group, the code stays in the page when it is there. So what is lost comes first.
describe('the live view', () => {
  test('of a page that starts is the picture if its code is lost, without a word', async () => {
    await render(<MermaidBlock text={text} defaultView="live" />);
    await expect.poll(drawings).toBe(1);
    await expect.element(live).toBeChecked();
    network.fail();
    await expect.element(page.getByRole('radio', { name: 'Picture' })).toBeChecked();
    await after(200);
    expect(drawings()).toBe(1);
    await expect.element(words).not.toBeInTheDocument();
  });

  test('is the text if there is no picture', async () => {
    await render(<MermaidBlock text={text} defaultView="live" views={['live', 'source']} />);
    await expect.poll(drawings).toBe(1);
    network.fail();
    await expect.element(page.getByRole('radio', { name: 'Text' })).toBeChecked();
    expect(document.querySelector('.nd-diagram-block code')?.textContent).toBe(text);
  });

  test('says at the switch that its code is lost, and the next choice tries again', async () => {
    const change = vi.fn<(view: MermaidView) => void>();
    const screen = await render(<MermaidBlock text={text} onViewChange={change} />);
    await ready(screen.container);
    const before = height();
    await live.click();
    await expect.element(live).toBeChecked();
    expect([drawings(), height()]).toEqual([1, before]);
    network.fail();
    await expect.element(words).toBeInTheDocument();
    await expect.element(page.getByRole('radio', { name: 'Picture' })).toBeChecked();
    expect([drawings(), height()]).toEqual([1, before]);

    await live.click();
    await expect.element(live).toBeChecked();
    expect([drawings(), nodes()]).toEqual([1, 0]);
    network.come();
    await ready(screen.container);
    expect([drawings(), nodes(), height()]).toEqual([0, 2, before]);
    expect(change.mock.calls.map(([view]) => view)).toEqual(['live', 'live']);
  });
});

describe('the large view', () => {
  beforeEach(async () => {
    const screen = await render(
      <>
        <input aria-label="Search" />
        <MermaidBlock text={text} />
      </>,
    );
    await ready(screen.container);
  });

  test('without a network the button says it, and the page stays', async () => {
    await button.click();
    network.fail();
    await expect.element(words).toBeInTheDocument();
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
});
