import '../src/styles.css';
import type { ReactElement } from 'react';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import { ChartControls, FreeChart, useChartView } from '../src/charts/index.ts';
import { free } from './chart-samples.ts';
import { ready } from './parts.tsx';

function Tools(): ReactElement {
  const view = useChartView();
  return (
    <>
      <FreeChart option={free['grids'] ?? {}} view={view} />
      <ChartControls view={view} />
    </>
  );
}
// WHY: a window with these tools had three edges at the left: the mark of the first button, the names and the lines.
test('all rows of the tools start at one edge', async () => {
  setLook('paper', 'light');
  await page.viewport(800, 700);
  await render(<Tools />);
  await ready(document.body);
  const tools = document.querySelector('.nd-chart-controls');
  if (!tools) throw new Error('No tools');
  const { left } = tools.getBoundingClientRect();
  const minus = tools.querySelector('.nd-chart-buttons .nd-icon')?.getBoundingClientRect();
  if (!minus) throw new Error('No minus sign');
  const edges = ['.nd-chart-axis', '.nd-chart-range > .nd-slider', '.nd-chart-end'].map(
    (part) => (tools.querySelector(part)?.getBoundingClientRect().left ?? Number.NaN) - left,
  );
  // The round end of the minus sign starts at 3.5 minus half the line width.
  edges.push(minus.left + (minus.width * 2.75) / 16 - left);
  for (const edge of edges) expect(Math.abs(edge)).toBeLessThanOrEqual(1);
});
