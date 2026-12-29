import '../src/styles.css';
import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { Chart } from '../src/charts/index.ts';
import { simple } from './chart-samples.ts';

// The network is gone when the page wants the code of the charts.
vi.mock('../src/charts/engine.ts', () => {
  throw new Error('offline');
});

test('a chart says that its code did not load, and keeps its place', async () => {
  await page.viewport(1200, 900);
  setLook('paper', 'light');
  const faults = vi.fn();
  const screen = await render(<Chart {...simple.bar} onFault={faults} />);
  await expect
    .element(screen.getByText('The code for the chart did not load.', { exact: false }))
    .toBeVisible();
  expect(faults).toHaveBeenCalledWith(expect.objectContaining({ kind: 'library' }));
  expect(screen.container.querySelector('.nd-chart-area')?.getBoundingClientRect().height).toBe(204);
  await expectNoFaults();
});
