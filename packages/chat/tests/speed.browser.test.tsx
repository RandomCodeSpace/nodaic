// The measures of a long conversation. They run only with `VITE_SPEED=1`, because a shared computer gives no steady times.
import { memo, useState, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Composer, Conversation, Message, MessageActions } from '../src/index.ts';
import { setLook } from './setup.ts';
import './story.css';

const Row = memo(function Row({ index, more = '' }: { index: number; more?: string }): ReactElement {
  const own = index % 2 === 0;
  return (
    <Message
      from={own ? 'user' : 'assistant'}
      author={own ? 'You' : 'Assistant'}
      actions={own ? undefined : <MessageActions copy="a" />}
    >
      <p>Message {index} with a few words of text, and a second sentence that needs more than one line.</p>
      <p>A second part of the message.{more}</p>
    </Message>
  );
});
const rows = Array.from({ length: 1000 }, (_, index) => index);

function Page(): ReactElement {
  const [more, setMore] = useState('');
  return (
    <div className="story-main" id="speed">
      <Conversation>
        {rows.map((index) => (
          <Row key={index} index={index} {...(index === 999 ? { more } : {})} />
        ))}
      </Conversation>
      <button type="button" id="grow" onClick={() => setMore((text) => `${text} word`)}>
        Word
      </button>
      <Composer onSend={() => undefined} defaultValue={lines} />
    </div>
  );
}
const lines = Array.from({ length: 200 }, (_, index) => `Line ${String(index)} of a long draft`).join('\n');

function frame(): Promise<number> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      const start = performance.now();
      const port = new MessageChannel();
      port.port1.addEventListener('message', () => resolve(performance.now() - start));
      port.port1.start();
      port.port2.postMessage(null);
    });
  });
}
const middle = (times: number[]): string => {
  const sorted = times.toSorted((a, b) => a - b);
  return `${(sorted[Math.floor(sorted.length / 2)] ?? 0).toFixed(2)} ms (9 of 10 below ${(sorted[Math.floor(sorted.length * 0.9)] ?? 0).toFixed(2)})`;
};

test.runIf(import.meta.env['VITE_SPEED'])(
  'speed of 1,000 messages',
  async () => {
    setLook('paper', 'light');
    await page.viewport(1000, 800);
    const style = document.createElement('style');
    style.textContent = '#speed { block-size: 780px }';
    document.head.append(style);
    const first: number[] = [];
    for (let turn = 0; turn < 5; turn += 1) {
      const start = performance.now();
      const screen = await render(<Page />);
      await frame();
      first.push(performance.now() - start);
      if (turn < 4) await screen.unmount();
    }
    const view = document.querySelector<HTMLElement>('.nd-conversation-view');
    const area = document.querySelector('textarea');
    const button = document.querySelector<HTMLElement>('#grow');
    if (!view || !area || !button) throw new Error('Nothing to measure');
    const word: number[] = [];
    for (let step = 0; step < 80; step += 1) {
      const start = performance.now();
      flushSync(() => button.click());
      expect(view.scrollHeight).toBeGreaterThan(0);
      word.push(performance.now() - start + (await frame()));
    }
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
    const key: number[] = [];
    const layout: number[] = [];
    const keyFrame: number[] = [];
    for (let step = 0; step < 80; step += 1) {
      const start = performance.now();
      document.execCommand('insertText', false, 'a');
      const written = performance.now();
      expect(area.offsetHeight).toBeGreaterThan(0);
      key.push(performance.now() - start);
      layout.push(performance.now() - written);
      keyFrame.push(await frame());
    }
    const scroll: number[] = [];
    for (let step = 0; step < 300; step += 1) {
      view.scrollTop -= 200;
      scroll.push(await frame());
    }
    console.info(
      [
        `elements ${String(document.querySelectorAll('.nd-conversation *').length)}`,
        `first ${middle(first)}`,
        `word ${middle(word)}`,
        `key ${middle(key)} layout ${middle(layout)} frame ${middle(keyFrame)}`,
        `scroll ${middle(scroll)}`,
      ].join('\n'),
    );
    expect(view.scrollTop).toBeGreaterThan(0);
    style.remove();
  },
  60_000,
);
