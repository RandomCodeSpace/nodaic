// The steps above the message field, in the dock of a conversation, beside what else stands there.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Composer, Conversation as Frame, FileCard } from '../src/index.ts';
import { ConversationSteps } from '../src/components/talk-steps.tsx';
import type { InnerEntry } from '../src/components/talk-entries.ts';
import './setup.ts';
import './talk.css';

const nothing = (): void => undefined;
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const box = (selector: string): DOMRect => find(selector).getBoundingClientRect();
const line = (id: string): DOMRect => box(`.nd-talk-step[data-id="${id}"]`);
const steps = (count: number): InnerEntry[] =>
  Array.from({ length: count }, (_, at) => ({
    kind: 'step',
    id: `step${String(at)}`,
    action: 'Read',
    subject: `file-${String(at)}.go`,
    took: 1000,
    bar: { at: at * 1000, took: 1000 },
    opens: true,
  }));

/** The content of a step that comes some time after the press. */
function Late({ high }: { high: number }): ReactElement {
  const [is, setIs] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIs(true), 500);
    return () => clearTimeout(timer);
  }, []);
  return is ? (
    <div className="late" ref={(element) => element?.style.setProperty('block-size', `${String(high)}px`)} />
  ) : (
    <p>Loading</p>
  );
}

const waiting = <p className="waits">Then write the test</p>;
const files = Array.from({ length: 12 }, (_, at) => (
  <FileCard key={at} name={`a-long-name-of-a-file-${String(at)}.md`} size={1000} />
));

const late = (high: number) => (): ReactElement => <Late high={high} />;

const Page = ({
  count = 9,
  above,
  high = 100,
}: {
  count?: number;
  above?: ReactNode;
  high?: number;
}): ReactElement => (
  <div className="talk-window">
    <Frame
      label="Work"
      dock={
        <Composer
          onSend={nothing}
          above={above}
          live={{
            state: 'Working',
            defaultOpen: true,
            detail: (
              <ConversationSteps
                steps={steps(count)}
                scale={{ length: count * 1000 }}
                head={{ text: `${String(count)} steps`, from: '14:01', to: 'now', total: '11m' }}
                detail={late(high)}
              />
            ),
          }}
        />
      }
    >
      <p>An answer</p>
    </Frame>
  </div>
);

const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));
const view = (): HTMLElement => find('.nd-live-detail');
const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;
/** The steps that a person sees completely: below the head, and above the lower edge */
const complete = (): number =>
  [...document.querySelectorAll('.nd-talk-step')].filter((one) => {
    const { top, bottom } = one.getBoundingClientRect();
    return top > box('.nd-lane-head').bottom - 0.5 && bottom < view().getBoundingClientRect().bottom + 0.5;
  }).length;

/** Each other part of the field keeps its height, and all of it is in the conversation. */
const isUsable = (): void => {
  const [field, text, send] = ['.nd-composer', '.nd-composer-text', '.nd-composer-bar'].map(box);
  expect(field?.top).toBeGreaterThanOrEqual(0);
  expect(field?.bottom).toBeLessThanOrEqual(window.innerHeight);
  expect(text?.height).toBeGreaterThan(20);
  expect(box('.nd-composer-field').height).toBeGreaterThanOrEqual(text?.height ?? 0);
  expect(send?.height).toBeGreaterThanOrEqual(28);
  expect(send?.bottom).toBeLessThan(field?.bottom ?? 0);
};

describe('the steps above the field of a conversation', () => {
  beforeEach(async () => {
    await page.viewport(1280, 600);
  });

  test('a message that waits takes only its height from them', async () => {
    const screen = await render(<Page above={waiting} />);
    expect(complete()).toBe(9);
    expect(view().scrollHeight).toBe(view().clientHeight);
    isUsable();
    await page.viewport(1440, 900);
    await screen.rerender(<Page above={waiting} count={40} />);
    expect(view().offsetHeight).toBeGreaterThan(900 * 0.55 - 30);
    expect(view().offsetHeight).toBeLessThanOrEqual(900 * 0.55);
    isUsable();
  });

  test.each([400, 600, 900])(
    'many files and the steps share the room, in a window of %i px',
    async (height) => {
      await page.viewport(1280, height);
      await render(<Page above={files} count={40} />);
      isUsable();
      expect(view().offsetHeight).toBeGreaterThan(60);
      expect(box('.nd-composer-above').height).toBeGreaterThan(40);
    },
  );

  test.each([560, 600, 700, 790, 900, 1080])(
    'start at their end, and the first line is complete: %i px',
    async (height) => {
      await page.viewport(1280, height);
      await render(<Page above={waiting} count={40} />);
      expect(toGo()).toBeLessThan(2);
      const { bottom } = box('.nd-lane-head');
      const tops = [...document.querySelectorAll('.nd-talk-step')].map(
        (one) => one.getBoundingClientRect().top,
      );
      expect(Math.min(...tops.map((top) => Math.abs(top - bottom)))).toBeLessThan(0.6);
    },
  );

  test('a step that opens shows all that comes later too, or is the first line', async () => {
    const screen = await render(<Page above={waiting} count={40} />);
    await page.getByRole('button', { name: /file-39/ }).click();
    await expect.poll(() => document.querySelector('.late')).not.toBeNull();
    await expect.poll(() => box('.late').bottom).toBeLessThanOrEqual(box('.nd-live-detail').bottom);
    expect(line('step39').top).toBeGreaterThan(box('.nd-lane-head').bottom);
    await page.getByRole('button', { name: /file-39/ }).click();
    await expect.poll(() => document.querySelector('.late')).toBeNull();
    // Higher than the box. The press is on the line, and not on the words.
    await screen.rerender(<Page above={waiting} count={40} high={900} />);
    await userEvent.click(find('.nd-talk-step[data-id="step37"]'), { position: { x: 600, y: 15 } });
    await expect.poll(() => document.querySelector('.late')).not.toBeNull();
    await expect.poll(() => Math.abs(line('step37').top - box('.nd-lane-head').bottom)).toBeLessThan(1);
    // The reader goes on, and nothing takes the place away.
    view().scrollBy({ top: 200, behavior: 'instant' });
    const place = view().scrollTop;
    await wait(50);
    await screen.rerender(<Page above={waiting} count={42} high={900} />);
    await wait(100);
    expect(view().scrollTop).toBe(place);
  });

  test('a line that the head covers comes out completely', async () => {
    await render(<Page above={waiting} count={40} />);
    view().scrollTo({ top: 307, behavior: 'instant' });
    await wait(50);
    const { bottom } = box('.nd-lane-head');
    const cut = [...document.querySelectorAll<HTMLElement>('.nd-talk-step')].find((one) => {
      const { top, bottom: end } = one.getBoundingClientRect();
      return top < bottom - 2 && end > bottom + 4;
    });
    expect(cut).toBeDefined();
    const at = cut?.getBoundingClientRect();
    const x = (at?.left ?? 0) + 200;
    const y = (at?.bottom ?? 0) - 2;
    document
      .elementFromPoint(x, y)
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
    await expect.poll(() => cut?.getBoundingClientRect().top ?? 0).toBeGreaterThanOrEqual(bottom - 0.5);
  });
});
