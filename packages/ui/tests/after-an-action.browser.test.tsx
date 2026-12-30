// States that only an action of a person makes. Pictures of parts at rest never show them.
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  CopyIcon,
  DocumentTabPanel,
  DocumentTabs,
  IconButton,
  Splitter,
  Tabs,
  Workspace,
} from '../src/index.ts';
import { setLook } from './setup.ts';

const nothing = (): void => undefined;
function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1400, 800);
});
afterEach(() => page.viewport(1000, 700));

const inTabs = (content: ReactNode): ReactElement => (
  <>
    <Tabs label="Views" options={[{ value: 'a', label: 'First', content }]} />
    <Button>After</Button>
  </>
);
const inDocuments = (content: ReactNode): ReactElement => (
  <>
    <DocumentTabs
      id="files"
      label="Files"
      value="a"
      onValueChange={nothing}
      onClose={nothing}
      options={[{ value: 'a', label: 'First', fixed: true }]}
    />
    <DocumentTabPanel tabs="files" value="a">
      {content}
    </DocumentTabPanel>
    <Button>After</Button>
  </>
);

describe('the panel of tabs', () => {
  // A stop on the panel and a second one on what is in it were two presses for nothing.
  test.each([
    ['Tabs', inTabs],
    ['DocumentTabs', inDocuments],
  ])('is a stop of the Tab key only if nothing in it is one: %s', async (_, draw) => {
    const screen = await render(draw('Only words'));
    find('[role="tab"]').focus();
    await userEvent.tab();
    expect(document.activeElement?.getAttribute('role')).toBe('tabpanel');
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
    await screen.rerender(draw(<Button>Inside</Button>));
    find('[role="tab"]').focus();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Inside' })).toHaveFocus();
    // Also back
    await userEvent.tab({ shift: true });
    expect(document.activeElement?.getAttribute('role')).toBe('tab');
  });
});

test('the ring of a tab does not lie on its letters', async () => {
  await render(<Tabs label="Views" options={[{ value: 'a', label: 'First', content: 'One' }]} />);
  await userEvent.tab();
  const tab = find('[role="tab"]');
  expect(document.activeElement).toBe(tab);
  const range = document.createRange();
  range.selectNodeContents(tab);
  const { left, right } = range.getBoundingClientRect();
  const ring = getComputedStyle(tab, '::before');
  const at = tab.getBoundingClientRect();
  expect(ring.outlineStyle).toBe('solid');
  // The ring is 2 px wide, inside of its box.
  expect(at.left + Number.parseFloat(ring.left) + 2).toBeLessThanOrEqual(left - 2);
  expect(at.right - Number.parseFloat(ring.right) - 2).toBeGreaterThanOrEqual(right + 2);
});

test('a quiet button that is off does not get dark below the pointer', async () => {
  await render(
    <IconButton label="Copy" tone="neutral" disabled>
      <CopyIcon />
    </IconButton>,
  );
  const button = find('button');
  await userEvent.hover(document.body, { position: { x: 700, y: 600 } });
  const { color, backgroundColor } = getComputedStyle(button);
  await userEvent.hover(button, { force: true });
  expect(button.matches(':hover')).toBe(true);
  expect(getComputedStyle(button).color).toBe(color);
  expect(getComputedStyle(button).backgroundColor).toBe(backgroundColor);
});

const App = (): ReactElement => (
  <Workspace
    sidebar={{ label: 'Folders', content: 'One' }}
    panel={{ id: 'a', label: 'Notes', open: true, onOpenChange: nothing, content: 'Two' }}
    bottom={{ label: 'Output', content: 'Three' }}
  >
    Words
  </Workspace>
);

const titles = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('[role="separator"][tabindex="0"]')].map(({ title }) => title);

test('each line that a person can pull says it, also the ones of a Splitter', async () => {
  const screen = await render(<App />);
  await expect
    .poll(titles)
    .toEqual(Array.from({ length: 3 }, () => 'Drag to resize · Double-click to reset'));
  await screen.rerender(
    <Splitter
      panes={[
        { label: 'A', content: 'A' },
        { label: 'B', content: 'B' },
      ]}
    />,
  );
  expect(titles()).toHaveLength(1);
});

test.runIf(server.browser === 'chromium')(
  'with the colors of the system, there is a line between the sidebar and the content',
  async () => {
    await render(<App />);
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      const line = getComputedStyle(find('.nd-workspace-sidebar > .nd-handle'), '::before');
      expect(line.backgroundColor).not.toBe(getComputedStyle(find('.nd-workspace-main')).backgroundColor);
      expect(line.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  },
);
