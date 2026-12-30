import type { ReactElement } from 'react';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Card, CodeBlock, ScrollArea, Table, Tabs } from '../src/index.ts';
import { cutEdges } from './cut-edges.ts';
import { inside, parts } from './parts.tsx';
import { setLook } from './setup.ts';

const examples: [string, ReactElement][] = [
  ...Object.entries(parts),
  ...Object.entries(inside).map(([name, [part, around]]): [string, ReactElement] => [name, around(part)]),
];

describe.each(['paper', 'transit'])('%s', (look) => {
  test.each(examples)('%s has no edge that a parent cuts', async (_, part) => {
    setLook(look, 'light');
    await page.viewport(700, 700);
    await render(part);
    expect(cutEdges()).toEqual([]);
  });

  test.each([
    [
      'a tab panel',
      (part: ReactElement) => (
        <Tabs fill label="Parts" options={[{ value: 'a', label: 'One', content: part }]} />
      ),
    ],
    ['a scroll area', (part: ReactElement) => <ScrollArea label="Box">{part}</ScrollArea>],
  ])('%s has room for the line of what is in it', async (_, around) => {
    setLook(look, 'light');
    await page.viewport(700, 700);
    await render(
      <div className="room">
        {around(
          <>
            <Table
              caption="Files"
              columns={[{ key: 'a', header: 'File', cell: String }]}
              rows={['a']}
              rowKey={String}
            />
            <CodeBlock code="a" />
            <Card>Card</Card>
          </>,
        )}
      </div>,
    );
    expect(cutEdges()).toEqual([]);
  });
});
