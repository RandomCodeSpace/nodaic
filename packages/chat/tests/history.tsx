// A server with a long history, and what the tests of `ConversationPages` look at.
import { memo, type ReactElement, type ReactNode } from 'react';
import { userEvent } from 'vitest/browser';
import {
  ConversationPages,
  Message,
  type ConversationPagesProps,
  type PageItem,
  type PageRequest,
} from '../src/index.ts';
import './setup.ts';
import './story.css';

export interface Item extends PageItem {
  number: number;
}
export type Props = ConversationPagesProps<Item>;

export const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));
/** The moment after a picture. */
export const picture = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      const { port1, port2 } = new MessageChannel();
      port1.addEventListener('message', () => resolve());
      port1.start();
      port2.postMessage(null);
    });
  });
export function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
export const view = (): HTMLElement => find('.nd-conversation-view');
export const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-message')];
export const numbers = (): number[] => rows().map(({ id }) => Number(id.slice(1)));
export const topOf = (element: Element): number =>
  element.getBoundingClientRect().top - view().getBoundingClientRect().top;
export const item = (number: number): Item => ({ id: `m${String(number)}`, number });
export const items = (from: number, to: number): Item[] =>
  Array.from({ length: Math.max(to - from, 0) }, (_, at) => item(from + at));
export const isAtEnd = (): boolean => view().scrollHeight - view().scrollTop - view().clientHeight < 1;
/** The first row that starts in the window. */
export const seen = (): HTMLElement => {
  const row = rows().find((each) => topOf(each) >= 0);
  if (!row) throw new Error('No row in view');
  return row;
};

function later(): { promise: Promise<void>; resolve: () => void } {
  const all: (() => void)[] = [];
  const promise = new Promise<void>((resolve) => {
    all.push(resolve);
  });
  return { promise, resolve: () => all[0]?.() };
}

/** A server with a long history. */
export class Server {
  total: number;
  /** What the list asked. */
  asked: string[] = [];
  signals: AbortSignal[] = [];
  around = true;
  time = 20;
  gone = new Set<string>();
  fails = false;
  /** The answers wait for this. */
  gate: Promise<void> = Promise.resolve();
  constructor(total: number) {
    this.total = total;
  }
  /** Holds all answers until the test calls the function. */
  close(): () => void {
    const { promise, resolve } = later();
    this.gate = promise;
    return resolve;
  }
  read: Props['read'] = async ({ at, before, after, around, limit, signal }: PageRequest) => {
    this.asked.push(
      at ?? (before ? `before ${before}` : after ? `after ${after}` : `around ${around ?? ''}`),
    );
    this.signals.push(signal);
    await wait(this.time);
    await this.gate;
    if (this.fails) throw new Error('The server is not there');
    const all = items(0, this.total).filter(({ id }) => !this.gone.has(id));
    const place = all.findIndex(({ id }) => id === (before ?? after ?? around));
    if (at === undefined && place === -1) throw new Error('No such item');
    if (at === 'start' || (around !== undefined && !this.around)) return null;
    const from = Math.max(
      at === 'end'
        ? all.length - limit
        : before
          ? place - limit
          : after
            ? place + 1
            : place - Math.floor(limit / 2),
      0,
    );
    const to = Math.min(before ? place : from + limit, all.length);
    return { items: all.slice(from, to), older: from > 0, newer: to < all.length };
  };
}

/** Rows of different heights. */
const Row = memo(function Row({ number, extra }: { number: number; extra?: ReactNode }): ReactElement {
  return (
    <Message id={`m${String(number)}`} from={number % 2 ? 'assistant' : 'user'}>
      {Array.from({ length: 1 + ((number * 7) % 5) }, (_, line) => (
        <p key={line}>
          Line {line} of message {number}
        </p>
      ))}
      {extra}
    </Message>
  );
});

export const App = ({
  extra,
  rest,
  ...props
}: Partial<Props> & {
  read: Props['read'];
  extra?: (number: number) => ReactNode;
  rest?: ReactNode;
}): ReactElement => (
  <div className="box">
    <ConversationPages<Item> {...props}>
      {(all, { newer }) => (
        <>
          {all.map(({ number }) => (
            <Row key={number} number={number} extra={extra?.(number)} />
          ))}
          {newer ? null : rest}
        </>
      )}
    </ConversationPages>
  </div>
);

/** Looks at each picture. It gives the largest move of a row that nobody scrolled. */
export function watchRow(row: HTMLElement): () => Promise<number> {
  let most = 0;
  const start = topOf(row);
  const stop = watchPictures(() => {
    most = Math.max(most, Math.abs(topOf(row) - start));
  });
  return async () => {
    await stop();
    return most;
  };
}
/** Calls `look` after each picture. */
export function watchPictures(look: () => void): () => Promise<void> {
  const state = { on: true };
  const run = (async () => {
    while (state.on) {
      await picture();
      look();
    }
  })();
  return async () => {
    state.on = false;
    await run;
  };
}
/** The scroll of the wheel is at its end. */
export async function still(): Promise<void> {
  let [last, same] = [-1, 0];
  while (same < 5) {
    // WebKit scrolls by parts of a pixel, and `scrollTop` does not say it.
    const place = find('.nd-conversation-list').getBoundingClientRect().top;
    same = place === last ? same + 1 : 0;
    last = place;
    await picture();
  }
}
/** The list rests, and nothing is read any more. */
export async function quiet(from: Server): Promise<void> {
  let before = -1;
  while (before !== from.asked.length) {
    before = from.asked.length;
    await wait(from.time + 180);
  }
}
/** A turn of the wheel, and its complete way. */
export async function scroll(by: number): Promise<void> {
  await userEvent.wheel(view(), { delta: { y: by } });
  await still();
}

/** No item is missing, and none is there two times. */
export const inOrder = (): boolean => {
  const all = numbers();
  return all.every((number, at) => number === (all[0] ?? 0) + at);
};
