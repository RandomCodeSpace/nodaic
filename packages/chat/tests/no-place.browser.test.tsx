import { FileLink } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, onTestFinished, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Message, MessageActions, type MessageProps } from '../src/index.ts';
import { finger } from '../../ui/tests/finger.ts';
import { setLook } from './setup.ts';

// `position: relative` makes a layer of its own for a part, and each layer costs time in each picture of a scroll. A long
// conversation has hundreds of messages and names of files, so only the ones that need a place have one.

const place = (selector: string): string => {
  const element = document.querySelector(selector);
  return element ? getComputedStyle(element).position : 'no element';
};
const tools = <MessageActions copy="a" />;
const own = (props: Partial<MessageProps> = {}): ReactElement => (
  <Message {...{ from: 'user', actions: tools, actionsPlace: 'over', ...props }}>
    {'children' in props ? props.children : 'A question'}
  </Message>
);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 500);
});
afterEach(() => page.viewport(1000, 700));

test('a message of the user has no layer of its own, except while its menu or its light needs one', async () => {
  await render(own());
  expect([place('.nd-message'), place('.nd-message-tools')]).toEqual(['static', 'static']);
  const message = document.querySelector('.nd-message');
  message?.setAttribute('data-nd-held', 'below');
  expect(place('.nd-message')).toBe('relative');
  message?.removeAttribute('data-nd-held');
  message?.setAttribute('data-nd-flash', '');
  expect(place('.nd-message')).toBe('relative');
});

test.each<[string, Partial<MessageProps>]>([
  // The buttons are in the message, and not in the card.
  ['without words', { children: undefined }],
  // These have a text for a screen reader beside the card, or a part of the application.
  ['with a state', { state: 'sending' }],
  ['with a name', { author: 'Ada' }],
  ['with a picture of the person', { avatar: 'A' }],
  ['with its buttons below it', { actionsPlace: 'below' }],
  ['from the assistant', { from: 'assistant' }],
])('a message %s keeps its place, because something in it needs it', async (_, props) => {
  await render(own(props));
  expect(place('.nd-message')).toBe('relative');
});

test('the texts for a screen reader do not make the page longer', async () => {
  await render(
    <div ref={(element) => element?.setAttribute('style', 'height: 200px; overflow: auto')}>
      {Array.from({ length: 60 }, (_, at) => (
        <Message key={at} from="user" actionsPlace="over" actions={tools}>
          Question {at}
        </Message>
      ))}
    </div>,
  );
  expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(innerHeight);
});

test.runIf(server.browser === 'chromium')(
  'a name of a file has a layer only for the area of a finger',
  async () => {
    await render(<FileLink path="src/total.ts" href="#a" />);
    expect(place('.nd-file-link')).toBe('static');
    await finger(true);
    onTestFinished(() => finger(false));
    expect(place('.nd-file-link')).toBe('relative');
  },
);
