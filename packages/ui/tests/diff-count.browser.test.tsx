import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { DiffCount, DiffMeter, Translation } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

test('the numbers leave a side with zero out, and have the colors of the meter', async () => {
  const counts = [
    [12, 3, '12 added, 3 removed', '+12−3'],
    [5, 0, '5 added', '+5'],
    [0, 7, '7 removed', '−7'],
    [1944, 1_234_567, '1,944 added, 1,234,567 removed', '+1,944−1,234,567'],
    [0, 0, '', ''],
  ] as const;
  await render(
    <main>
      {counts.map(([added, removed]) => (
        <DiffCount key={`${String(added)} ${String(removed)}`} added={added} removed={removed} />
      ))}
      <DiffMeter decorative added={1} removed={1} />
    </main>,
  );
  const marks = [...document.querySelectorAll('.nd-diff-count')];
  expect(marks.map((mark) => mark.querySelector('.nd-hidden')?.textContent ?? '')).toEqual(
    counts.map(([, , heard]) => heard),
  );
  expect(marks.map(({ textContent }) => textContent.replace(/^.*(?:added|removed)/, ''))).toEqual(
    counts.map(([, , , text]) => text),
  );
  expect(marks.at(-1)?.getBoundingClientRect().width).toBe(0);
  for (const scheme of ['light', 'dark'] as const) {
    setLook('transit', scheme);
    const colors = [...(marks[0]?.querySelectorAll('[aria-hidden]') ?? [])].map(
      (side) => getComputedStyle(side).color,
    );
    const bars = [...document.querySelectorAll('.nd-meter-part')].map(
      (part) => getComputedStyle(part).backgroundColor,
    );
    expect(colors).toEqual(bars);
  }
  await expectNoFaults();
});

test('the browser takes the counts of the server without a change', async () => {
  const { locale } = Intl.NumberFormat('de').resolvedOptions();
  const counts = (
    <Translation words={{ locale }}>
      <DiffCount added={1944} removed={12_000} />
    </Translation>
  );
  const host = document.createElement('div');
  document.body.append(host);
  host.append(...new DOMParser().parseFromString(renderToString(counts), 'text/html').body.children);
  const faults: unknown[] = [];
  const root = hydrateRoot(host, counts, {
    onRecoverableError: (fault) => {
      faults.push(fault);
    },
  });
  await new Promise((done) => {
    setTimeout(done, 100);
  });
  expect(faults).toEqual([]);
  expect(host.textContent).toContain('+1.944−12.000');
  root.unmount();
  host.remove();
});
