// The last line of a column, and a question that opens above it.
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Pane, PaneFoot, PaneQuestion, Workspace, type PaneQuestionProps } from '../src/index.ts';
import './pane-foot.css';
import { because, expectNoFaultsInAnyLook, setLook } from './setup.ts';

const button = (name: string) => page.getByRole('button', { name, exact: true });
const question = () => page.getByRole('dialog', { name: 'Publish this version?' });
const boxOf = (selector: string): DOMRect => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
};

const Question = (
  props: Partial<Pick<PaneQuestionProps, 'onConfirm' | 'onOpenChange' | 'onClosed'>>,
): ReactElement => (
  <PaneQuestion
    trigger={<Button>Publish…</Button>}
    title="Publish this version?"
    confirmLabel="Publish"
    onConfirm={() => undefined}
    {...props}
  >
    <p>3 files</p>
    <p>To all readers</p>
  </PaneQuestion>
);
const content = (
  <div className="foot-content">
    <Button>In the content</Button>
    {Array.from({ length: 60 }, (_, at) => (
      <p key={at}>Line {at}</p>
    ))}
  </div>
);
const Column = (props: Parameters<typeof Question>[0]): ReactElement => (
  <Pane label="Changes" className="foot-pane">
    {content}
    <PaneFoot start={<Button>Send</Button>} note="3 files not saved">
      <Question {...props} />
    </PaneFoot>
  </Pane>
);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 700);
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

function InWorkspace(): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <Workspace
      panel={{
        id: 'changes',
        label: 'Changes',
        open,
        onOpenChange: setOpen,
        content: (
          <>
            {content}
            <PaneFoot>
              <Question />
            </PaneFoot>
          </>
        ),
      }}
    >
      Text
    </Workspace>
  );
}

describe('the foot of a column', () => {
  test.each(['ltr', 'rtl'])('is 48 px high, with its buttons at the end (%s)', async (dir) => {
    document.documentElement.dir = dir;
    await render(<Column />);
    const foot = boxOf('.nd-pane-foot');
    expect(foot.height).toBe(48);
    expect(foot.bottom).toBe(boxOf('.nd-side-pane').bottom);
    const [first, last] = [button('Send'), button('Publish…')].map((each) =>
      each.element().getBoundingClientRect(),
    );
    if (!first || !last) throw new Error('No buttons');
    if (dir === 'ltr') {
      expect(first.left - foot.left).toBe(12);
      expect(foot.right - last.right).toBe(12);
    } else expect(last.left - foot.left).toBe(12);
  });

  test('its quiet words give way, and its buttons do not', async () => {
    await render(
      <Pane label="Changes" className="foot-pane">
        <PaneFoot start={<Button>Send</Button>} note={'many words '.repeat(20)}>
          <Button>Publish…</Button>
        </PaneFoot>
      </Pane>,
    );
    expect(boxOf('.nd-pane-foot').height).toBe(48);
    expect(button('Publish…').element().getBoundingClientRect().right).toBeLessThan(
      boxOf('.nd-side-pane').right,
    );
  });
});

describe('a question in a column', () => {
  test('opens above the foot over the content, and nothing moves', async () => {
    await render(<Column />);
    const box = document.querySelector('.foot-content');
    box?.scrollTo(0, 300);
    // Two objects of a `DOMRect` are always equal, so this compares numbers.
    const places = (): number[][] =>
      ['.foot-content', '.nd-pane-foot', '.nd-pane-foot > .nd-button:last-of-type', '.nd-pane-note'].map(
        (part) => {
          const { left, top, right, bottom } = boxOf(part);
          return [left, top, right, bottom];
        },
      );
    const before = places();
    await button('Publish…').click();
    await expect.element(question()).toBeVisible();
    expect(places()).toEqual(before);
    expect(box?.scrollTop).toBe(300);
    const [own, pane, foot] = [boxOf('.nd-pane-question'), boxOf('.foot-content'), boxOf('.nd-pane-foot')];
    expect([own.left, own.right]).toEqual([pane.left, pane.right]);
    expect(own.bottom - foot.top).toBeCloseTo(1, 0);
    await expect.element(button('Publish…')).toHaveAttribute('aria-expanded', 'true');
    await expectNoFaultsInAnyLook();
  });

  test('starts at the safe answer, and this one, Escape and a second press close it', async () => {
    const change = vi.fn();
    const closed = vi.fn();
    await render(<Column onOpenChange={change} onClosed={closed} />);
    for (const [reason, close] of [
      ['close-button', () => userEvent.keyboard('{Enter}')],
      ['escape', () => userEvent.keyboard('{Escape}')],
      ['press', () => button('Publish…').click()],
    ] as const) {
      await button('Publish…').click();
      await expect.element(button('Cancel')).toHaveFocus();
      await close();
      await expect.element(question()).not.toBeInTheDocument();
      expect(change).toHaveBeenLastCalledWith(false, because(reason));
      await expect.element(button('Publish…')).toHaveFocus();
    }
    expect(closed).toHaveBeenCalledTimes(3);
  });

  test('stays open while a person uses the content, and Escape still closes it', async () => {
    await render(<Column />);
    await button('Publish…').click();
    await button('In the content').click();
    await expect.element(button('In the content')).toHaveFocus();
    await expect.element(question()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(question()).not.toBeInTheDocument();
    await expect.element(button('In the content')).toHaveFocus();
  });

  test('waits for the action, and says if it failed', async () => {
    const ends: ((works: boolean) => void)[] = [];
    const run = vi.fn(async () => {
      const works = await new Promise<boolean>((done) => ends.push(done));
      if (!works) throw new Error('No');
    });
    await render(<Column onConfirm={run} />);
    await button('Publish…').click();
    await button('Publish').click();
    await userEvent.keyboard('{Escape}');
    await button('Publish…').click();
    await expect.element(question()).toBeVisible();
    ends[0]?.(false);
    await expect.element(page.getByRole('alert')).toHaveTextContent('That did not work. Try again.');
    await button('Publish').click();
    expect(run).toHaveBeenCalledTimes(2);
    ends[1]?.(true);
    await expect.element(question()).not.toBeInTheDocument();
    await expect.element(button('Publish…')).toHaveFocus();
  });

  test.each([1500, 700])(
    'in the panel of a workspace, Escape closes only the question (%i px)',
    async (wide) => {
      await page.viewport(wide, 700);
      await render(<InWorkspace />);
      await button('Publish…').click();
      await expect.element(button('Cancel')).toHaveFocus();
      await userEvent.keyboard('{Escape}');
      await expect.element(question()).not.toBeInTheDocument();
      await expect.element(button('Publish…')).toHaveFocus();
      await userEvent.keyboard('{Escape}');
      await expect.element(button('Publish…')).not.toBeInTheDocument();
    },
  );
});
