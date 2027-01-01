import './setup.ts';
import { Profiler, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { clockState } from '../src/components/clock.ts';
import { createTexts, useText, type TextSource } from '../src/index.ts';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: 10_000 });
});
afterEach(() => {
  vi.useRealTimers();
});

const pass = (time: number): Promise<unknown> => vi.advanceTimersByTimeAsync(time);

function Words({ text }: { text: string | TextSource }): ReactElement {
  const now = useText(text);
  return <p data-growing={now.growing || undefined}>{now.text}</p>;
}
const drawn = vi.fn<() => void>();
const Answer = (props: { text: string | TextSource }): ReactElement => (
  <Profiler id="answer" onRender={drawn}>
    <Words {...props} />
  </Profiler>
);
const shown = (): (string | null)[] => [...document.querySelectorAll('p')].map((part) => part.textContent);

describe('texts that grow', () => {
  test('a source is the same object for one id, also before the first piece', () => {
    const texts = createTexts();
    const source = texts.of('a');
    texts.append('a', 'One ');
    texts.append('a', 'two');
    expect(texts.of('a')).toBe(source);
    expect([source.read(), source.growing()]).toEqual(['One two', true]);
    texts.set('a', 'One two three');
    texts.end('a');
    expect([source.read(), source.growing()]).toEqual(['One two three', false]);
    texts.delete('a');
    expect(texts.of('a')).not.toBe(source);
  });

  test('tells each piece one time, and nothing if nothing changed', () => {
    const texts = createTexts();
    const change = vi.fn<() => void>();
    const stop = texts.of('a').watch(change);
    texts.append('a', 'One');
    texts.append('a', '');
    texts.set('a', 'One');
    expect(change).toHaveBeenCalledTimes(1);
    texts.end('a');
    texts.end('a');
    expect(change).toHaveBeenCalledTimes(2);
    stop();
    texts.append('a', 'two');
    expect(change).toHaveBeenCalledTimes(2);
  });

  test('the first piece shows at once, the next ones three times a second, and the end at once', async () => {
    const texts = createTexts();
    await render(<Answer text={texts.of('a')} />);
    drawn.mockClear();
    texts.append('a', '0 ');
    await pass(0);
    expect(shown()).toEqual(['0 ']);
    for (let piece = 1; piece <= 100; piece++) {
      texts.append('a', `${String(piece)} `);
      await pass(10);
    }
    // One at the start, and three steps in one second
    expect(drawn.mock.calls.length).toBeLessThanOrEqual(5);
    texts.append('a', 'last');
    texts.end('a');
    await pass(0);
    expect(shown()[0]).toMatch(/^0 1 2 .* 100 last$/);
    expect(document.querySelector('[data-growing]')).toBeNull();
    expect(clockState()).toEqual({ waiting: 0, running: false });
  });

  test('draws only what shows this text', async () => {
    const texts = createTexts();
    await render(
      <>
        <Answer text={texts.of('a')} />
        <Answer text={texts.of('b')} />
        <Answer text="A text that is complete" />
      </>,
    );
    drawn.mockClear();
    texts.append('b', 'Hello');
    await pass(0);
    expect(drawn).toHaveBeenCalledTimes(1);
    expect(shown()).toEqual(['', 'Hello', 'A text that is complete']);
  });

  test('a part that comes later has all of the text, and the last one stops the clock', async () => {
    const texts = createTexts();
    texts.append('a', 'Before ');
    const screen = await render(<Answer text={texts.of('a')} />);
    expect(shown()).toEqual(['Before ']);
    texts.append('a', 'and after');
    await pass(400);
    expect(shown()).toEqual(['Before and after']);
    texts.append('a', '.');
    await screen.unmount();
    expect(clockState()).toEqual({ waiting: 0, running: false });
    await render(<Answer text={texts.of('a')} />);
    expect(shown()).toEqual(['Before and after.']);
  });

  test('a source in the place of another one, and a text in the place of a source', async () => {
    const texts = createTexts();
    texts.append('a', 'One');
    texts.append('b', 'Two');
    const screen = await render(<Answer text={texts.of('a')} />);
    await screen.rerender(<Answer text={texts.of('b')} />);
    expect(shown()).toEqual(['Two']);
    texts.append('a', ' more');
    await pass(400);
    expect(shown()).toEqual(['Two']);
    await screen.rerender(<Answer text="Three" />);
    expect(shown()).toEqual(['Three']);
    expect(clockState().waiting).toBe(0);
  });
});
