import { Profiler, useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Card, Dialog, EdgeBar, Popover, Theme, Workspace } from '../src/index.ts';
import './focus.ts';
import './edge-bar.css';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1400, 800);
});
afterEach(() => vi.restoreAllMocks());

const tall = <div className="test-tall">Long text</div>;

function Box({
  children = tall,
  className = '',
}: {
  children?: ReactNode;
  className?: string;
}): ReactElement {
  return (
    <div className={`test-box ${className}`}>
      <EdgeBar side="top" data-testid="head">
        Notes
      </EdgeBar>
      {children}
      <EdgeBar side="bottom" data-testid="foot">
        <Button size="small">Save</Button>
      </EdgeBar>
    </div>
  );
}

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
}
const head = (): HTMLElement => find('[data-testid="head"]');
const foot = (): HTMLElement => find('[data-testid="foot"]');
/** The head and the foot that show an edge. */
const edges = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('.nd-edge[data-edge], .nd-edge[data-edge-inside]')].map(
    (bar) => bar.dataset['testid'] ?? 'panel',
  );
const frames = async (count = 3): Promise<void> => {
  for (let frame = 0; frame < count; frame++) await new Promise((done) => requestAnimationFrame(done));
};

/** The first color below an element that is not transparent. */
function surface(element: Element): string {
  for (let at = element.parentElement; at; at = at.parentElement) {
    const { backgroundColor: color } = getComputedStyle(at);
    if (!/^rgba\(.*, 0\)$|^transparent$/.test(color)) return color;
  }
  return '';
}

function Panel({ content, header }: { content: ReactNode; header?: ReactNode }): ReactElement {
  return (
    <Workspace
      panel={{
        id: 'a',
        label: 'Notes',
        open: true,
        onOpenChange: () => undefined,
        content,
        ...(header === undefined ? {} : { header }),
      }}
    />
  );
}

const body = (): HTMLElement => find('#a');

function Changing(): ReactElement {
  const [filled, setFilled] = useState(false);
  return (
    <Panel
      content={
        filled ? (
          <div className="test-fill">
            <div className="test-tall">One</div>
            <div className="test-tall">Two</div>
          </div>
        ) : (
          <button type="button" onClick={() => setFilled(true)}>
            Fill
          </button>
        )
      }
    />
  );
}

const line = (): string => getComputedStyle(find('.nd-workspace-head'), '::after').borderTopWidth;

describe('EdgeBar', () => {
  test('has an edge only while content is behind it', async () => {
    await render(<Box />);
    const box = find('.test-box');
    await expect.poll(edges).toEqual(['foot']);
    expect(head().getBoundingClientRect().height).toBe(44);
    box.scrollTop = 2;
    await expect.poll(edges).toEqual(['head', 'foot']);
    // It stays at the edge of its box. The two pixels are how the browser tells that it does.
    expect(head().getBoundingClientRect().top).toBe(box.getBoundingClientRect().top - 2);
    expect(foot().getBoundingClientRect().bottom).toBe(box.getBoundingClientRect().bottom + 2);
    expect(getComputedStyle(head(), '::after').backgroundImage).toContain('gradient');
    box.scrollTop = box.scrollHeight;
    await expect.poll(edges).toEqual(['head']);
    box.scrollTop = 0;
    await expect.poll(edges).toEqual(['foot']);
    await expectNoFaults();
  });

  test('has no edge with a short text, and follows a text that grows', async () => {
    const screen = await render(
      <Box>
        <div className="test-short">Short</div>
      </Box>,
    );
    await frames();
    expect(edges()).toEqual([]);
    await screen.rerender(<Box />);
    await expect.poll(edges).toEqual(['foot']);
    await screen.rerender(
      <Box>
        <div className="test-short">Short</div>
      </Box>,
    );
    await expect.poll(edges).toEqual([]);
  });

  test('has no edge without a box that scrolls', async () => {
    await render(
      <EdgeBar side="top" data-testid="head">
        Notes
      </EdgeBar>,
    );
    await frames();
    expect(edges()).toEqual([]);
  });

  test('comes back right after its box was hidden', async () => {
    await render(<Box />);
    const box = find('.test-box');
    box.scrollTop = 100;
    await expect.poll(edges).toEqual(['head', 'foot']);
    box.hidden = true;
    await frames();
    box.hidden = false;
    box.scrollTop = 0;
    await expect.poll(edges).toEqual(['foot']);
    box.scrollTop = 100;
    await expect.poll(edges).toEqual(['head', 'foot']);
  });

  test('a scroll runs no script, and does not draw React', async () => {
    const draws = vi.fn();
    const listen = vi.spyOn(EventTarget.prototype, 'addEventListener');
    await render(
      <Profiler id="box" onRender={draws}>
        <Box />
      </Profiler>,
    );
    // React itself listens to all events at the root of the page.
    const own = listen.mock.contexts.filter(
      (target, index) =>
        target instanceof Element &&
        target.closest('.test-box') &&
        listen.mock.calls[index]?.[0] === 'scroll',
    );
    expect(own).toHaveLength(0);
    await expect.poll(edges).toEqual(['foot']);
    draws.mockClear();
    const changes: MutationRecord[] = [];
    const observer = new MutationObserver((records) => changes.push(...records));
    observer.observe(find('.test-box'), { attributes: true, childList: true, subtree: true });
    for (let step = 1; step <= 20; step++) {
      find('.test-box').scrollTop = step * 10;
      await frames(1);
    }
    await frames();
    observer.disconnect();
    // One time for all steps: the head got its edge.
    expect(changes.map(({ attributeName }) => attributeName)).toEqual(['data-edge']);
    expect(draws).not.toHaveBeenCalled();
  });

  test('a control with the focus comes beside the bar, and not behind it', async () => {
    await render(
      <Box>
        <div className="test-tall" />
        <button type="button">Far</button>
        <div className="test-tall" />
      </Box>,
    );
    await expect.poll(edges).toEqual(['foot']);
    const far = find('.test-box > button');
    far.focus();
    await expect
      .poll(() => far.getBoundingClientRect().bottom <= foot().getBoundingClientRect().top + 1)
      .toBe(true);
    find('.test-box').scrollTop = 2000;
    far.focus();
    far.scrollIntoView({ block: 'start' });
    expect(far.getBoundingClientRect().top).toBeGreaterThanOrEqual(head().getBoundingClientRect().bottom - 1);
  });

  test.each([
    ['paper', 'light'],
    ['paper', 'dark'],
    ['transit', 'light'],
    ['transit', 'dark'],
  ])('has the color of what it stands on: %s %s', async (look, scheme) => {
    setLook(look, scheme);
    const places: Record<string, ReactElement> = {
      card: (
        <Card>
          <Box />
        </Card>
      ),
      panel: (
        <Workspace
          panel={{ id: 'a', label: 'Notes', open: true, onOpenChange: () => undefined, content: <Box /> }}
        />
      ),
      sidebar: <Workspace sidebar={{ label: 'Folders', content: <Box /> }} />,
      window: (
        <Dialog defaultOpen title="Notes">
          <Box />
        </Dialog>
      ),
      popup: (
        <Popover defaultOpen trigger={<Button>Open</Button>} title="Notes">
          <Box />
        </Popover>
      ),
      theme: (
        <Card>
          <Theme look={look === 'paper' ? 'transit' : 'paper'}>
            <Box />
          </Theme>
        </Card>
      ),
      own: <Box className="test-colored" />,
      page: <Box />,
    };
    for (const [name, part] of Object.entries(places)) {
      const screen = await render(part);
      const color = getComputedStyle(head()).backgroundColor;
      expect(color, name).not.toBe('');
      expect(color, name).toBe(surface(head()));
      await screen.unmount();
    }
  });
});

describe('the head of a panel', () => {
  test.each([undefined, 'Own head'])(
    'has no line at rest, and an edge after a scroll: %s',
    async (header) => {
      await render(<Panel header={header} content={[tall, <div key="b" className="test-tall" />]} />);
      await frames();
      expect(edges()).toEqual([]);
      expect(getComputedStyle(find('.nd-workspace-head')).borderBottomWidth).toBe('0px');
      body().scrollTop = 3;
      await expect.poll(edges).toEqual(['panel']);
      body().scrollTop = 0;
      await expect.poll(edges).toEqual([]);
    },
  );

  test('also sees a box in the content that scrolls in its place', async () => {
    const screen = await render(<Changing />);
    await screen.getByRole('button', { name: 'Fill' }).click();
    const box = find('.test-fill');
    await frames();
    expect(edges()).toEqual([]);
    box.scrollTop = 3;
    await expect.poll(edges).toEqual(['panel']);
    box.scrollTop = 900;
    await frames();
    expect(edges()).toEqual(['panel']);
    box.scrollTop = 0;
    await expect.poll(edges).toEqual([]);
  });

  test('a line is only in the look that draws with lines', async () => {
    await render(<Panel content={tall} />);
    expect(line()).toBe('0px');
    setLook('transit', 'light');
    expect(line()).toBe('1px');
    await userEvent.keyboard('{Tab}');
    await expectNoFaults();
  });
});
