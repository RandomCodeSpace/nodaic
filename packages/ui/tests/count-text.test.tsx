import { renderToString } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { countText } from '../src/components/count-text.ts';
import { CodeFiles, DiffCount, DiffMeter, GroupMeter, Translation } from '../src/index.ts';

test('a count has the sign for thousands of its language', () => {
  expect(countText(999)).toBe('999');
  expect(countText(1944)).toBe('1,944');
  expect(countText(1944, 'de')).toBe('1.944');
  // This language groups only from five digits on.
  expect(countText(1944, 'es')).toBe('1944');
  expect(countText(0.123_456)).toBe('0.123456');
});

test('the server writes the counts in the language of the translation', () => {
  const counts = <DiffCount added={1944} removed={12_000} />;
  // React writes a comment between two texts.
  expect(renderToString(counts)).toMatch(/\+(?:<!-- -->)?1,944<.*−(?:<!-- -->)?12,000</);
  expect(renderToString(<Translation words={{ locale: 'de' }}>{counts}</Translation>)).toMatch(
    /\+(?:<!-- -->)?1\.944<.*−(?:<!-- -->)?12\.000</,
  );
});

test('the head of a diff counts its width with the same text', () => {
  const lines = Array.from({ length: 1200 }, (_, at) => ({ kind: 'added' as const, text: String(at) }));
  const html = renderToString(
    <CodeFiles
      label="Changes"
      files={[{ path: 'src/a.ts', hunks: [{ oldStart: 0, newStart: 1, lines }] }]}
    />,
  );
  expect(html).toContain('data-nd-name="a.ts +1,200"');
});

test('a meter says its counts the same way', () => {
  expect(renderToString(<DiffMeter label="Lines" added={1944} removed={3} />)).toContain(
    'Lines: 1,944 added, 3 removed',
  );
  const items = Array.from({ length: 1500 }, () => 'a' as const);
  expect(
    renderToString(<GroupMeter label="Runs" states={[{ value: 'a', label: 'good' }]} items={items} />),
  ).toContain('Runs: 1,500 good');
});

test('a list with a thousand counts makes one formatter', () => {
  const make = vi.spyOn(Intl, 'NumberFormat');
  renderToString(
    <Translation words={{ locale: 'fr' }}>
      {Array.from({ length: 1000 }, (_, at) => (
        <DiffCount key={at} added={at + 1000} removed={at} />
      ))}
    </Translation>,
  );
  expect(make.mock.calls.filter(([locale]) => locale === 'fr').length).toBeLessThanOrEqual(1);
  make.mockRestore();
});
