// The measures of a long conversation. They run only with `VITE_SPEED=1`, because a shared computer gives no steady times.
import { memo, useState, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { expect, test } from 'vitest';
import { cdp, page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Composer,
  Conversation,
  ConversationPages,
  Message,
  MessageActions,
  MessageRail,
} from '../src/index.ts';
import { quiet, scroll as wheel, Server, type Item } from './history.tsx';
import { setLook } from './setup.ts';
import './story.css';

const Row = memo(function Row({
  index,
  more = '',
  id,
}: {
  index: number;
  more?: string;
  id?: string;
}): ReactElement {
  const own = index % 2 === 0;
  return (
    <Message
      id={id}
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

const own = Array.from({ length: 500 }, (_, index) => ({
  id: `own${String(index)}`,
  text: `Question ${String(index)} with a few words`,
}));
const list = Array.from({ length: 2000 }, (_, index) => (
  <Message
    key={index}
    id={index % 4 === 0 ? `own${String(index / 4)}` : undefined}
    from={index % 4 ? 'assistant' : 'user'}
  >
    <p>Message {index} with a few words of text, and a second sentence that needs more than one line.</p>
    <p>A second part of the message.</p>
  </Message>
));

const kinds = ['Task', 'Script', 'Layout', 'RecalcStyle'] as const;
const page2000 = (rail: boolean): ReactElement => (
  <div className="shot-page story-main">
    <Conversation rail={rail ? <MessageRail messages={own} /> : undefined}>{list}</Conversation>
  </div>
);

test.runIf(import.meta.env['VITE_SPEED'])(
  'a scroll through 2,000 messages with and without the rail',
  async () => {
    setLook('paper', 'light');
    await page.viewport(1000, 800);
    const chromium = server.browser === 'chromium';
    if (chromium) await cdp().send('Performance.enable');
    /** The work of the page until now, in milliseconds. */
    const work = async (): Promise<Record<(typeof kinds)[number], number>> => {
      const { metrics } = chromium ? await cdp().send('Performance.getMetrics') : { metrics: [] };
      const of = (wanted: string): number => (metrics.find(({ name }) => name === wanted)?.value ?? 0) * 1000;
      return {
        Task: of('TaskDuration'),
        Script: of('ScriptDuration'),
        Layout: of('LayoutDuration'),
        RecalcStyle: of('RecalcStyleDuration'),
      };
    };
    const screen = await render(page2000(true));
    const view = document.querySelector<HTMLElement>('.nd-conversation-view');
    if (!view) throw new Error('Nothing to measure');
    const steps = 60;
    /** Scrolls through the same messages, up or down. */
    const scroll = async (up: boolean): Promise<number[]> => {
      const times: number[] = [];
      for (let step = 0; step < steps; step += 1) {
        view.scrollTop += up ? -200 : 200;
        times.push(await frame());
      }
      return times;
    };
    // The first time, the browser draws the messages.
    await scroll(true);
    await scroll(false);
    const total = {
      with: [] as Awaited<ReturnType<typeof work>>[],
      without: [] as Awaited<ReturnType<typeof work>>[],
    };
    const single = { with: [] as number[], without: [] as number[] };
    // Short parts, one after the other, so that other work of the computer has the same effect on the two.
    for (let turn = 0; turn < 24; turn += 1) {
      const kind = turn % 4 === 0 || turn % 4 === 3 ? 'with' : 'without';
      await screen.rerender(page2000(kind === 'with'));
      for (let step = 0; step < 6; step += 1) await frame();
      expect(document.querySelectorAll('[role="slider"][data-ready]').length).toBe(kind === 'with' ? 1 : 0);
      for (const up of [true, false]) {
        const start = await work();
        single[kind].push(...(await scroll(up)));
        const end = await work();
        for (const each of kinds) end[each] = (end[each] - start[each]) / steps;
        total[kind].push(end);
      }
    }
    for (const kind of ['without', 'with'] as const)
      console.info(
        [
          `${kind}: picture ${middle(single[kind])}`,
          ...kinds.map((each) => `${each} ${middle(total[kind].map((one) => one[each]))}`),
        ].join('; '),
      );
  },
  110_000,
);

const history = (from: Server, more: string): ReactElement => (
  <div className="shot-page story-main">
    <ConversationPages<Item> read={from.read}>
      {(all) =>
        all.map(({ id, number }) => (
          <Row key={id} index={number} id={id} {...(number === 4999 ? { more } : {})} />
        ))
      }
    </ConversationPages>
  </div>
);
const plain = (count: number, more: string): ReactElement => (
  <div className="shot-page story-main">
    <Conversation>
      {rows.slice(0, count).map((index) => (
        <Row key={index} index={index} {...(index === count - 1 ? { more } : {})} />
      ))}
    </Conversation>
  </div>
);

/** All that Chromium counts for the page. */
const metrics = async (): Promise<Record<string, number>> =>
  Object.fromEntries(
    (await cdp().send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]),
  );

const memory = async (): Promise<string> => {
  await cdp().send('HeapProfiler.collectGarbage');
  const { JSHeapUsedSize = 0 } = await metrics();
  return `${(JSHeapUsedSize / 1e6).toFixed(1)} MB, ${String(document.querySelectorAll('*').length)} elements`;
};
/** The work in milliseconds between two moments. */
const during = async (run: () => Promise<void>, times = 1): Promise<string> => {
  const before = await metrics();
  await run();
  const after = await metrics();
  const of = (name: string): number => ((after[name] ?? 0) - (before[name] ?? 0)) / times;
  return `task ${(of('TaskDuration') * 1000).toFixed(2)}, script ${(of('ScriptDuration') * 1000).toFixed(2)}, layout ${(of('LayoutDuration') * 1000).toFixed(2)} ms in ${of('LayoutCount').toFixed(1)} layouts`;
};

const words = async (show: (more: string) => Promise<void>): Promise<string> =>
  during(async () => {
    for (let word = 0; word < 60; word += 1) {
      await show(' word'.repeat(word));
      await frame();
    }
  }, 60);

// Only Chromium tells the work of the page.
test.runIf(import.meta.env['VITE_SPEED'] && server.browser === 'chromium')(
  'a history of 5,000 messages in pages',
  async () => {
    setLook('paper', 'light');
    await page.viewport(1000, 800);
    await cdp().send('Performance.enable');
    const said: string[] = [];
    const from = new Server(5000);
    from.time = 0;
    for (const [name, element] of [
      ['Conversation, 24 messages', plain(24, '')],
      ['Conversation, 150 messages', plain(150, '')],
      ['pages of 5,000 messages', history(from, '')],
    ] as const) {
      let screen = await render(element);
      await screen.unmount();
      said.push(
        `${name}: open ${await during(async () => {
          screen = await render(element);
          for (let step = 0; step < 12; step += 1) await frame();
        })}`,
      );
      const isPages = name.startsWith('pages');
      said.push(
        `${name}: a word ${await words((more) => screen.rerender(isPages ? history(from, more) : plain(name.includes('150') ? 150 : 24, more)))}`,
        `${name}: ${await memory()}`,
      );
      if (isPages) {
        await quiet(from);
        // One page comes in, and later one goes out.
        for (let step = 0; step < 4; step += 1) {
          await wheel(-2500);
          const count = document.querySelectorAll('.nd-message').length;
          const work = await during(async () => {
            await wheel(-2500);
            await quiet(from);
          });
          said.push(
            `  ${String(count)} -> ${String(document.querySelectorAll('.nd-message').length)} rows: ${work}`,
          );
        }
        const view = document.querySelector<HTMLElement>('.nd-conversation-view');
        if (!view) throw new Error('No view');
        for (let step = 0; step < 1500 && !document.querySelector('#m0'); step += 1) {
          view.scrollTop -= 1500;
          await frame();
        }
        await quiet(from);
        said.push(
          `  after a scroll to the first one: ${await memory()}, ${String(document.querySelectorAll('.nd-message').length)} rows, ${String(from.asked.length)} reads`,
        );
      }
      await screen.unmount();
    }
    console.info(said.map((line) => `SPEED ${line}`).join('\n'));
    expect(from.asked.length).toBeGreaterThan(50);
  },
  90_000,
);
