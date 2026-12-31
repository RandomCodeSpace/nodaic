import { Profiler, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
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
  [...document.querySelectorAll<HTMLElement>('.nd-edge[data-edge]')].map(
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

/** It has its own state, so a change of it does not draw the bar. */
function Late({ box }: { box: RefObject<HTMLDivElement | null> }): ReactElement {
  const [step, setStep] = useState(0);
  return (
    <>
      <button type="button" onClick={() => setStep(step + 1)}>
        Next
      </button>
      {step === 0 || step === 3 ? null : (
        <div key={step} ref={box} className="test-column">
          {tall}
        </div>
      )}
    </>
  );
}

/** Where the edge of the head starts and ends. */
const span = (): number[] => {
  const { left, right } = head().getBoundingClientRect();
  const { left: before, right: after } = getComputedStyle(head(), '::after');
  return [left + Number.parseFloat(before), right - Number.parseFloat(after)].map(Math.round);
};

const bothNames: readonly string[] = ['a', 'b'];
const noParts: Record<string, ReactNode> = {};

describe('a bar beside its box', () => {
  interface PageProps {
    names?: readonly string[];
    parts?: Record<string, ReactNode>;
  }

  /** Two columns below one head, and above one foot. */
  function Columns({ names = bothNames, parts = noParts }: PageProps): ReactElement {
    const first = useRef<HTMLDivElement>(null);
    const second = useRef<HTMLDivElement>(null);
    const refs = { a: first, b: second };
    const of = [first, second];
    return (
      <div className="test-page">
        <EdgeBar side="top" of={of} data-testid="head">
          Notes
        </EdgeBar>
        <div className="test-columns">
          {(['a', 'b'] as const).map((name) =>
            names.includes(name) ? (
              <div key={name} ref={refs[name]} id={name} className="test-column">
                {parts[name] ?? tall}
              </div>
            ) : null,
          )}
        </div>
        <EdgeBar side="bottom" of={of} data-testid="foot">
          Save
        </EdgeBar>
      </div>
    );
  }

  test('has an edge if one of the boxes has content behind it', async () => {
    await render(<Columns parts={{ b: <div className="test-short">Short</div> }} />);
    const box = find('#a');
    await expect.poll(edges).toEqual(['foot']);
    const place = head().getBoundingClientRect();
    expect(place.bottom).toBe(box.getBoundingClientRect().top);
    expect(getComputedStyle(head()).position).toBe('relative');
    box.scrollTop = 5;
    await expect.poll(edges).toEqual(['head', 'foot']);
    expect(head().getBoundingClientRect()).toEqual(place);
    box.scrollTop = box.scrollHeight;
    await expect.poll(edges).toEqual(['head']);
    box.scrollTop = 0;
    await expect.poll(edges).toEqual(['foot']);
    // A box that has its own space at the edges is not scrolled for it.
    // The one value in it is for the mark of its bar.
    expect([...box.style].filter((name) => name !== '--nd-scroll-at')).toEqual([]);
    await expectNoFaults();
  });

  test('follows both boxes', async () => {
    await render(<Columns />);
    for (const name of ['#a', '#b']) find(name).scrollTop = 300;
    await expect.poll(edges).toEqual(['head', 'foot']);
    find('#a').scrollTop = 0;
    await frames();
    expect(edges()).toEqual(['head', 'foot']);
    find('#b').scrollTop = 0;
    await expect.poll(edges).toEqual(['foot']);
  });

  test.each(['ltr', 'rtl'])(
    'the edge is only above the boxes with content behind the bar: %s',
    async (dir) => {
      document.documentElement.dir = dir;
      onTestFinished(() => document.documentElement.removeAttribute('dir'));
      await render(<Columns />);
      const ends = (...names: string[]): number[] => {
        const boxes = names.map((name) => find(name).getBoundingClientRect());
        return [Math.min(...boxes.map(({ left }) => left)), Math.max(...boxes.map(({ right }) => right))].map(
          Math.round,
        );
      };
      find('#b').scrollTop = 100;
      await expect.poll(edges).toEqual(['head', 'foot']);
      expect(span()).toEqual(ends('#b'));
      find('#a').scrollTop = 100;
      await expect.poll(span).toEqual(ends('#a', '#b'));
      find('#b').scrollTop = 0;
      await expect.poll(span).toEqual(ends('#a'));
      await page.viewport(900, 800);
      await expect.poll(span).toEqual(ends('#a'));
    },
  );

  test('works with a box that comes later, changes and goes away', async () => {
    const screen = await render(<Columns names={[]} />);
    await frames();
    expect(edges()).toEqual([]);
    await screen.rerender(<Columns names={['a']} />);
    await expect.poll(edges).toEqual(['foot']);
    find('#a').scrollTop = 100;
    await expect.poll(edges).toEqual(['head', 'foot']);
    await screen.rerender(<Columns names={['b']} />);
    await expect.poll(edges).toEqual(['foot']);
    find('#b').scrollTop = 100;
    await expect.poll(edges).toEqual(['head', 'foot']);
    await screen.rerender(<Columns names={[]} />);
    await expect.poll(edges).toEqual([]);
  });

  test('sees a box that comes, changes and goes without a new picture of the bar', async () => {
    const draws = vi.fn();
    function Fixed(): ReactElement {
      const box = useRef<HTMLDivElement>(null);
      return (
        <div className="test-page">
          <Profiler id="bar" onRender={draws}>
            <EdgeBar side="top" of={box} data-testid="head">
              Notes
            </EdgeBar>
          </Profiler>
          <Late box={box} />
        </div>
      );
    }
    await render(<Fixed />);
    const next = find('.test-page > button');
    draws.mockClear();
    next.click();
    await expect.poll(() => document.querySelector('.test-column')).not.toBeNull();
    find('.test-column').scrollTop = 100;
    await expect.poll(edges).toEqual(['head']);
    // A new box in its place starts at its top.
    next.click();
    await expect.poll(edges).toEqual([]);
    find('.test-column').scrollTop = 100;
    await expect.poll(edges).toEqual(['head']);
    next.click();
    await expect.poll(edges).toEqual([]);
    expect(draws).not.toHaveBeenCalled();
  });

  test('sees a list that comes late in a box and scrolls in its place', async () => {
    const screen = await render(<Columns names={['a']} parts={{ a: <p>Loading</p> }} />);
    await frames();
    expect(edges()).toEqual([]);
    const list = (
      <div className="test-fill">
        <div className="test-short">Title</div>
        {tall}
        <div className="test-short">End</div>
      </div>
    );
    await screen.rerender(<Columns names={['a']} parts={{ a: list }} />);
    await expect.poll(edges).toEqual(['foot']);
    // In one step over the complete first part, and then over the complete last part.
    find('.test-fill').scrollTop = 200;
    await expect.poll(edges).toEqual(['head', 'foot']);
    find('.test-fill').scrollTop = 9000;
    await expect.poll(edges).toEqual(['head']);
  });

  test.each([
    ['a text without an element', 'word '.repeat(900)],
    [
      'lines that are wider than the box',
      <pre key="" className="test-wide">
        {Array.from({ length: 80 }, () => 'wide '.repeat(200)).join('\n')}
      </pre>,
    ],
    [
      'a box with space at its edges',
      <div key="" className="test-spaced">
        {tall}
      </div>,
    ],
  ])('sees %s', async (_, content) => {
    await render(<Columns names={['a']} parts={{ a: content }} />);
    const box = document.querySelector<HTMLElement>('.test-spaced') ?? find('#a');
    await expect.poll(edges).toEqual(['foot']);
    box.scrollTop = 40;
    await expect.poll(edges).toEqual(['head', 'foot']);
    box.scrollTop = box.scrollHeight;
    await expect.poll(edges).toEqual(['head']);
  });

  test('follows a text that grows at its end', async () => {
    const screen = await render(<Columns names={['a']} parts={{ a: <p>One line</p> }} />);
    await frames();
    expect(edges()).toEqual([]);
    for (const count of [10, 100, 1000]) {
      await screen.rerender(
        <Columns names={['a']} parts={{ a: <p>{'A line of the text. '.repeat(count)}</p> }} />,
      );
      await frames();
    }
    await expect.poll(edges).toEqual(['foot']);
    // A paragraph has a space of its own above it.
    find('#a').scrollTop = 40;
    await expect.poll(edges).toEqual(['head', 'foot']);
  });

  test('a scroll runs no script, and nothing stays after the bar', async () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    const listen = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    const ends = [IntersectionObserver, ResizeObserver, MutationObserver].map((kind) =>
      vi.spyOn(kind.prototype, 'disconnect'),
    );
    const measure = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    const screen = await render(<Columns />);
    await expect.poll(edges).toEqual(['foot']);
    find('#a').scrollTop = 5;
    await expect.poll(edges).toEqual(['head', 'foot']);
    // One observer of the page for both bars
    expect(observe.mock.calls.filter(([target]) => target === document.body)).toHaveLength(1);
    // React itself listens at the root of the page.
    const own = listen.mock.contexts.filter(
      (target, index) =>
        listen.mock.calls[index]?.[0] === 'scroll' &&
        target instanceof Element &&
        target.closest('.test-page'),
    );
    expect(own).toHaveLength(0);
    measure.mockClear();
    for (let step = 1; step <= 20; step++) {
      find('#a').scrollTop = step * 10;
      await frames(1);
    }
    expect(measure).not.toHaveBeenCalled();
    await screen.unmount();
    for (const end of ends) expect(end).toHaveBeenCalled();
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

  test('keeps its edge if the first part of an inner box is short', async () => {
    await render(
      <Panel
        content={
          <div className="test-fill">
            <div className="test-short">Title</div>
            {tall}
            <div className="test-tall">More</div>
          </div>
        }
      />,
    );
    await frames();
    // In one step, over the complete title.
    find('.test-fill').scrollTop = 300;
    await expect.poll(edges).toEqual(['panel']);
    await frames();
    expect(edges()).toEqual(['panel']);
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
