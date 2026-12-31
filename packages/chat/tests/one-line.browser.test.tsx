import type { ReactElement, ReactNode } from 'react';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Breadcrumbs, Button, Code, FileLink, Row, Segmented, Tabs, Tag, Text } from '@nodaic/ui';
import { Step, TurnLine } from '../src/index.ts';
import { setLook } from './setup.ts';

const nothing = (): void => undefined;
const path = 'packages/interface/src/components/conversation/message-actions/buttons/first.css';

/** What an application writes where only one line has room */
const contents: readonly (readonly [string, ReactElement])[] = [
  ['Code', <Code key="code">{path}</Code>],
  ['a FileLink', <FileLink key="file" path={path} href="/file" />],
];

/** Each place that keeps its text on one line */
const places: Readonly<Record<string, (content: ReactNode) => ReactElement>> = {
  'the title of a Step': (content) => <Step title={<>Checks {content} now</>} state="done" />,
  'the result of a Step': (content) => <Step title="Reads" state="done" result={<>in {content}</>} />,
  'the first line of a Row': (content) => <Row onClick={nothing}>Opens {content}</Row>,
  'the second line of a Row': (content) => (
    <Row detail={<>in {content}</>} onClick={nothing}>
      Report
    </Row>
  ),
  'the end of a Row': (content) => (
    <Row end={<>{content}</>} onClick={nothing}>
      Report
    </Row>
  ),
  'a Text with one line': (content) => <Text lines={1}>Reads {content} now</Text>,
  Tabs: (content) => (
    <Tabs
      label="Parts"
      options={[
        { value: 'a', label: <>In {content}</>, text: 'In', content: 'One' },
        { value: 'b', label: 'Two', content: 'Two' },
      ]}
    />
  ),
  'a TurnLine': (content) => <TurnLine>{<>Worked on {content}</>}</TurnLine>,
};

/** They can take more lines, and get higher with their words */
const higher: typeof places = {
  'a Tag': (content) => <Tag>{content}</Tag>,
  'a Button': (content) => <Button>Open {content}</Button>,
  Breadcrumbs: (content) => (
    <Breadcrumbs
      items={[
        { href: '/', label: 'Start' },
        { href: '/a', label: <>{content}</> },
      ]}
    />
  ),
  Segmented: (content) => (
    <Segmented
      label="Size"
      defaultValue="a"
      options={[
        { value: 'a', label: <>In {content}</> },
        { value: 'b', label: 'Two' },
      ]}
    />
  ),
};

/** All words that must stay on one line, and stand on more */
function broken(): string[] {
  const range = document.createRange();
  const faults: string[] = [];
  for (const element of document.querySelectorAll('.nd-code, .nd-file-link')) {
    if (getComputedStyle(element).whiteSpace !== 'nowrap') continue;
    range.selectNodeContents(element);
    const [first, ...others] = [...range.getClientRects()].filter(({ width }) => width > 1);
    if (others.some(({ top, bottom }) => first && (top + bottom) / 2 > first.bottom + 2))
      faults.push(element.textContent);
  }
  return faults;
}

describe.each(contents)('%s with many "/"', (_, content) => {
  test.each(Object.entries(places))('stays on the line of %s', async (_name, place) => {
    setLook('paper', 'light');
    await page.viewport(390, 700);
    const screen = await render(<div>{place('Ab')}</div>);
    const height = screen.container.firstElementChild?.getBoundingClientRect().height ?? 0;
    await screen.rerender(<div>{place(content)}</div>);
    expect(document.querySelectorAll('.nd-code, .nd-file-link').length).toBeGreaterThan(0);
    expect(broken()).toEqual([]);
    // A mark around the words can make a line a little higher, but not two lines.
    const now = screen.container.firstElementChild?.getBoundingClientRect().height ?? 0;
    expect(now - height).toBeLessThan(6);
  });

  test.each(Object.entries(higher))('stays in the box of %s', async (_name, place) => {
    setLook('transit', 'light');
    await page.viewport(390, 700);
    const { container } = await render(<div>{place(content)}</div>);
    expect(broken()).toEqual([]);
    const box = container.firstElementChild?.getBoundingClientRect() ?? new DOMRect();
    const words =
      container.querySelector('.nd-code, .nd-file-link')?.getBoundingClientRect() ?? new DOMRect();
    expect(words.height).toBeGreaterThan(0);
    expect(words.top).toBeGreaterThanOrEqual(box.top - 1);
    expect(words.bottom).toBeLessThanOrEqual(box.bottom + 1);
  });
});

test('where a line can break, it still breaks after a "/"', async () => {
  await page.viewport(390, 700);
  const { container } = await render(
    <p>
      <Code>{path}</Code>
    </p>,
  );
  const code = container.querySelector('code');
  const range = document.createRange();
  const tops = [...(code?.childNodes ?? [])]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => {
      range.selectNodeContents(node);
      return Math.round(range.getBoundingClientRect().top);
    });
  expect(new Set(tops).size).toBeGreaterThan(1);
  // Nothing of it is in a copy, or in the name for a screen reader.
  getSelection()?.selectAllChildren(container);
  expect(getSelection()?.toString().trim()).toBe(path);
  getSelection()?.removeAllRanges();
  expect(code?.textContent).toBe(path);
});

test('what is too high in the title of a Step never lies over the next one', async () => {
  await render(
    <>
      <Step
        title={
          <>
            Looks at <img alt="" width="40" height="90" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
          </>
        }
        state="done"
      />
      <Step title="Next" state="done" />
    </>,
  );
  const [title, next] = [...document.querySelectorAll('.nd-work-title')].map((part) =>
    part.getBoundingClientRect(),
  );
  expect(title?.bottom).toBeLessThanOrEqual(next?.top ?? 0);
});
