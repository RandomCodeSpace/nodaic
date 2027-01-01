import { Fragment, useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Link, Prose, ShowMore, type ShowMoreProps } from '../src/index.ts';
import '../src/styles/index.css';
import '../src/looks/paper.css';
import { cutEdges } from './cut-edges.ts';
import './show-more.css';

type Props = Partial<Pick<ShowMoreProps, 'end' | 'hasMore' | 'className'>> & {
  lines?: number;
  children: ReactNode;
};
const Lines = ({ lines = 2, ...rest }: Props): ReactElement => (
  <div className="show-more-place">
    <ShowMore label="Show more" lessLabel="Show less" lines={lines} {...rest} />
  </div>
);
const more = page.getByRole('button', { name: 'Show more' });
const less = page.getByRole('button', { name: 'Show less' });
const box = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-more-box');
  if (!found) throw new Error('No box');
  return found;
};
/** The height without the room for the line of the focus. */
const height = (): number =>
  box().getBoundingClientRect().height - 2 * Number.parseFloat(getComputedStyle(box()).paddingTop);
const frames = (count: number): Promise<void> =>
  new Promise((done) => {
    const next = (left: number): void => {
      if (left === 0) done();
      else requestAnimationFrame(() => next(left - 1));
    };
    next(count);
  });
/** The bottom of some words, from the start of the box. */
const endOf = (words: string): number => {
  const walker = document.createTreeWalker(box(), NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const at = node.nodeValue?.indexOf(words) ?? -1;
    if (at < 0) continue;
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + words.length);
    return (
      range.getBoundingClientRect().bottom - (box().firstElementChild ?? box()).getBoundingClientRect().top
    );
  }
  throw new Error(`No ${words}`);
};
const long = 'Some words for a text that is long. '.repeat(20);
const link = (words: string): HTMLElement | undefined =>
  [...document.querySelectorAll('a')].find(({ textContent }) => textContent === words);
const Grows = (): ReactElement => {
  const [text, setText] = useState('Short');
  return (
    <p>
      <button type="button" onClick={() => setText(long)}>
        Grow
      </button>{' '}
      {text}
    </p>
  );
};
const timeOf = (): DOMRect => page.getByText('10:05').element().getBoundingClientRect();

const faults = vi.fn();
beforeEach(async () => {
  faults.mockClear();
  window.addEventListener('error', faults);
  await page.viewport(800, 600);
});
afterEach(() => {
  window.removeEventListener('error', faults);
  expect(faults).not.toHaveBeenCalled();
});

describe('an exact number of lines', () => {
  test('cuts at the line, without a fade, and the button shows and hides the rest', async () => {
    const screen = await render(
      <Lines>
        <p>{long}</p>
      </Lines>,
    );
    await expect.element(more).toHaveAttribute('aria-expanded', 'false');
    expect(height()).toBe(40);
    expect(getComputedStyle(box()).maskImage).toBe('none');
    await more.click();
    expect(height()).toBeGreaterThan(100);
    await less.click();
    expect(height()).toBe(40);
    await screen.rerender(
      <Lines lines={3}>
        <p>{long}</p>
      </Lines>,
    );
    await expect.poll(height).toBe(60);
  });

  test('a text of exactly so many lines has no button', async () => {
    await render(
      <Lines>
        <p>
          One
          <br />
          Two
        </p>
      </Lines>,
    );
    await frames(3);
    expect(height()).toBe(40);
    await expect.element(more).not.toBeInTheDocument();
  });

  test('two paragraphs are two lines, also with the space between them', async () => {
    const screen = await render(
      <Lines>
        <Prose>
          <p>One</p>
          <p>Two</p>
        </Prose>
      </Lines>,
    );
    await frames(3);
    await expect.element(more).not.toBeInTheDocument();
    await screen.rerender(
      <Lines>
        <Prose>
          <p>One</p>
          <p>Two</p>
          <p>Three</p>
        </Prose>
      </Lines>,
    );
    await expect.element(more).toBeVisible();
    // The second line is complete, and nothing of the third one shows.
    expect(height()).toBeGreaterThanOrEqual(endOf('Two'));
    expect(height()).toBeLessThan(endOf('Two') + 6);
  });

  test('cuts what has no lines at the height of so many lines', async () => {
    await render(
      <Lines>
        <p>One</p>
        <div className="show-more-picture" />
      </Lines>,
    );
    await expect.element(more).toBeVisible();
    expect(height()).toBe(40);
  });

  test.each(
    Object.entries({
      'two paragraphs': (
        <Prose>
          <p>{long}</p>
          <p>{long}</p>
        </Prose>
      ),
      'marked words': (
        <p>
          {Array.from({ length: 120 }, (_, at) => (
            <Fragment key={at}>
              <b>word</b>{' '}
            </Fragment>
          ))}
        </p>
      ),
      'a picture': (
        <>
          <p>One</p>
          <div className="show-more-picture" />
        </>
      ),
      'a list': (
        <Prose>
          <ul>
            {['a', 'b', 'c', 'd'].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Prose>
      ),
    }),
  )('measures the full text, so %s does not open and close by itself', async (_, content) => {
    await render(<Lines>{content}</Lines>);
    await expect.element(more).toBeVisible();
    let changes = 0;
    const observer = new MutationObserver((all) => {
      changes += all.length;
    });
    observer.observe(document.querySelector('.nd-more') ?? document.body, { childList: true });
    const first = height();
    for (const width of [700, 420, 760, 320]) {
      await page.viewport(width, 600);
      await frames(5);
      expect(box().dataset['cut']).toBe('');
      expect(height()).toBe(first);
    }
    observer.disconnect();
    expect(changes).toBe(0);
  });

  test('a new width and a new text change the button', async () => {
    const text = 'These words need one line in a wide place, and some more of them in a small one. '.repeat(
      1,
    );
    const screen = await render(
      <Lines>
        <p>{text}</p>
      </Lines>,
    );
    await frames(3);
    await expect.element(more).not.toBeInTheDocument();
    await page.viewport(260, 600);
    await expect.element(more).toBeVisible();
    await page.viewport(800, 600);
    await expect.element(more).not.toBeInTheDocument();
    await screen.rerender(
      <Lines>
        <p>{long}</p>
      </Lines>,
    );
    await expect.element(more).toBeVisible();
    await screen.rerender(
      <Lines>
        <p>Short</p>
      </Lines>,
    );
    await expect.element(more).not.toBeInTheDocument();
  });

  test('gets a button when something in it grows by itself', async () => {
    await render(
      <Lines>
        <Grows />
      </Lines>,
    );
    await frames(3);
    await page.getByRole('button', { name: 'Grow' }).click();
    await expect.element(more).toBeVisible();
  });

  test('a link at the start of the first and of the last line that shows has its complete line of the focus', async () => {
    await render(
      <Lines>
        <p>
          <Link href="#first">First</Link>
          <br />
          <Link href="#last">Last</Link> {long}
        </p>
      </Lines>,
    );
    await expect.element(more).toBeVisible();
    expect(cutEdges()).toEqual([]);
    await expect.element(more).toBeVisible();
  });

  test('the focus on a link in the hidden part opens it, and on one in view does not', async () => {
    await render(
      <Lines>
        <p>
          <Link href="#first">First</Link> {long} <Link href="#last">Last</Link>
        </p>
      </Lines>,
    );
    await expect.element(more).toBeVisible();
    link('First')?.focus();
    await frames(2);
    await expect.element(more).toBeVisible();
    link('Last')?.focus();
    await expect.element(less).toBeVisible();
    expect(box().scrollTop).toBe(0);
  });
});

describe('the words at the end', () => {
  const end = <time>10:05</time>;

  test('stand in the line of a single paragraph', async () => {
    await render(
      <Lines end={end}>
        <p>Short</p>
      </Lines>,
    );
    await frames(3);
    expect(height()).toBe(20);
    expect(timeOf().left).toBeGreaterThan(20);
  });

  test('are no line of the text', async () => {
    await render(
      <Lines lines={1} end={<time className="show-more-wide">10:05</time>}>
        <Prose>
          <p>Short</p>
        </Prose>
      </Lines>,
    );
    await frames(3);
    await expect.element(more).not.toBeInTheDocument();
    // The words have a line of their own here, and still the text is not cut.
    expect(height()).toBeGreaterThan(40);
  });

  test('stand beside the button', async () => {
    await render(
      <Lines end={end}>
        <p>{long}</p>
      </Lines>,
    );
    await expect.element(more).toBeVisible();
    const button = more.element().getBoundingClientRect();
    expect(timeOf().left).toBeGreaterThan(button.right);
    expect(Math.abs(timeOf().bottom - button.bottom)).toBeLessThan(6);
    await expect.element(page.getByText('10:05')).toBeVisible();
    await more.click();
    expect(document.querySelectorAll('time')).toHaveLength(1);
  });
});

describe('the open state', () => {
  test('is of the application with `open`', async () => {
    const onOpenChange = vi.fn();
    const part = (open: boolean): ReactElement => (
      <ShowMore label="Show more" lessLabel="Show less" lines={2} open={open} onOpenChange={onOpenChange}>
        <p>{long}</p>
      </ShowMore>
    );
    const screen = await render(part(false));
    await more.click();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    await expect.element(more).toBeVisible();
    await screen.rerender(part(true));
    await less.click();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await expect.element(less).toBeVisible();
  });

  test('can start open, also with a height', async () => {
    const onOpenChange = vi.fn();
    await render(
      <ShowMore label="Show more" lessLabel="Show less" height={50} defaultOpen onOpenChange={onOpenChange}>
        <p>{long}</p>
      </ShowMore>,
    );
    await less.click();
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    await expect.element(more).toBeVisible();
    expect(height()).toBe(50);
  });

  test('has a button for more than the content', async () => {
    await render(
      <Lines hasMore>
        <p>Short</p>
      </Lines>,
    );
    await expect.element(more).toBeVisible();
    expect(height()).toBe(20);
  });
});
