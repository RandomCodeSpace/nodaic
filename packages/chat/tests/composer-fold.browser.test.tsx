import { Button, RadioGroup, Stack, TextInput } from '@nodaic/ui';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { ReactElement } from 'react';
import { Composer, type ComposerAsk, type ComposerLive } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const answer = vi.fn<(which: string) => void>();
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
const box = (selector: string): DOMRect => find(selector).getBoundingClientRect();
const allow = page.getByRole('button', { name: 'Allow' });

const waits: ComposerLive = {
  state: 'Question',
  text: 'Which color does the page get?',
  time: '3m',
  tone: 'attention',
};
const progress = {
  label: 'Questions',
  text: '1 of 2',
  states: [{ value: 'open', label: 'open', tone: 'attention' }] as const,
  items: ['open', 'open'],
};

function Asks({
  id = 'one',
  live = waits,
  ...ask
}: Partial<ComposerAsk> & { live?: ComposerLive | undefined }): ReactElement {
  return (
    <Composer
      onSend={(text) => answer(`text ${text}`)}
      live={live}
      ask={{
        id,
        folds: true,
        question: (
          <Stack>
            <RadioGroup
              label="Color"
              options={[
                { value: 'red', label: 'Red' },
                { value: 'blue', label: 'Blue' },
              ]}
            />
            <TextInput aria-label="Why" />
          </Stack>
        ),
        yes: (
          <Button variant="primary" onClick={() => answer('yes')}>
            Allow
          </Button>
        ),
        ...ask,
      }}
    />
  );
}

beforeEach(async () => {
  answer.mockClear();
  setLook('paper', 'light');
  await page.viewport(900, 600);
});

describe('a question that a person folds', () => {
  const head = page.getByRole('button', { name: /^Question Which color/ });

  test('has only its head, and keeps what the person chose and wrote', async () => {
    await render(<Asks />);
    await expect.element(head).toHaveAttribute('aria-expanded', 'true');
    // A new question takes no press before this.
    await wait(520);
    await page.getByRole('radio', { name: 'Blue' }).click();
    await userEvent.fill(page.getByRole('textbox', { name: 'Why' }), 'The sea');
    await userEvent.fill(page.getByRole('textbox', { name: 'Message' }), 'A draft');
    await head.click();
    await expect.element(head).toHaveAttribute('aria-expanded', 'false');
    await expect.element(allow).not.toBeInTheDocument();
    await expect.element(page.getByRole('textbox')).not.toBeInTheDocument();
    // The head is the complete frame.
    expect(box('.nd-composer').bottom - box('.nd-live').bottom).toBeLessThanOrEqual(1);
    expect(box('.nd-composer').height).toBeLessThan(40);
    expect(getComputedStyle(find('.nd-live')).borderEndEndRadius).toBe(
      getComputedStyle(find('.nd-composer')).borderEndEndRadius,
    );
    await expectNoFaults();
    await head.click();
    await expect.element(page.getByRole('radio', { name: 'Blue' })).toBeChecked();
    await expect.element(page.getByRole('textbox', { name: 'Why' })).toHaveValue('The sea');
    await expect.element(page.getByRole('textbox', { name: 'Message' })).toHaveValue('A draft');
  });

  test('takes no answer from the second click of a double click that opens it', async () => {
    await render(<Asks />);
    await wait(520);
    await head.click();
    await head.click();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 });
    allow.element().dispatchEvent(click);
    expect(answer).not.toHaveBeenCalled();
    await wait(520);
    await allow.click();
    expect(answer.mock.calls).toEqual([['yes']]);
  });

  test('is open again for the next question', async () => {
    const screen = await render(<Asks />);
    await head.click();
    await expect.element(allow).not.toBeInTheDocument();
    await screen.rerender(<Asks id="two" />);
    await expect.element(allow).toBeVisible();
  });

  test('leaves the focus in the field, and a letter goes nowhere', async () => {
    await render(<Asks />);
    page.getByRole('textbox', { name: 'Message' }).element().focus();
    // Safari gives a button no focus with a press.
    head.element().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await expect.element(allow).not.toBeInTheDocument();
    await expect.poll(() => document.activeElement).toBe(find('.nd-composer'));
  });

  test('has no button in its head without `folds`, and none without a head', async () => {
    const screen = await render(<Asks folds={false} />);
    await expect.element(head).not.toBeInTheDocument();
    await screen.rerender(<Asks live={undefined} />);
    await expect.element(allow).toBeVisible();
  });
});

const lines = (): number =>
  new Set([...find('.nd-live-text').getClientRects()].map(({ top }) => Math.round(top))).size;

describe('the words in the head of a question', () => {
  const long =
    'Which of the two package managers do the lock file and the builds on the server use from now on?';

  test('a short text stays in the line of the other parts', async () => {
    await render(<Asks live={{ ...waits, progress }} />);
    expect(lines()).toBe(1);
    expect(box('.nd-live-row').height).toBe(36);
    const middle = (part: string): number => box(part).top + box(part).height / 2;
    for (const part of ['.nd-live-state', '.nd-live-time', '.nd-live .nd-dot', '.nd-live-line > .nd-icon'])
      expect(Math.abs(middle(part) - middle('.nd-live-text')), part).toBeLessThan(2.5);
  });

  test.each([900, 390])('a long text uses the full width, %i px', async (width) => {
    await page.viewport(width, 700);
    await render(<Asks live={{ ...waits, text: long, progress }} />);
    const [text, state] = [box('.nd-live-text'), box('.nd-live-state')];
    if (width === 900) expect(lines()).toBe(1);
    else expect(lines()).toBeGreaterThan(1);
    // The count stands at the first line.
    const far = box('.nd-live-far');
    expect(Math.abs(far.top + far.height / 2 - state.top - state.height / 2)).toBeLessThan(2.5);
    // The second line starts below the word for what waits, and nothing is cut.
    if (width === 390) expect(text.left).toBeCloseTo(state.left, 0);
    const row = find('.nd-live-line');
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    expect(text.bottom).toBeLessThanOrEqual(box('.nd-live-row').bottom);
    expect(box('.nd-composer-yes').bottom).toBeLessThanOrEqual(700);
    await expectNoFaults();
  });

  test('a screen reader says them in their order', async () => {
    await render(<Asks />);
    const name = 'Question Which color does the page get? 3m Details of the question';
    await expect.element(page.getByRole('button', { name, exact: true })).toBeVisible();
  });

  test('a folded question has one line', async () => {
    await page.viewport(390, 700);
    await render(<Asks live={{ ...waits, text: long }} />);
    const { height } = box('.nd-live-row');
    find('.nd-live-line').click();
    await expect.poll(() => box('.nd-live-row').height).toBe(36);
    expect(height).toBeGreaterThan(50);
  });

  test('a command stays one line, because the question below shows it', async () => {
    await render(<Asks live={{ ...waits, code: true, text: `deploy ${'--part one '.repeat(30)}` }} />);
    expect(box('.nd-live-row').height).toBe(36);
  });
});
