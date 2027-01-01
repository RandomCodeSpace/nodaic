// An application in JavaScript, or data from a server, can have values that the types do not permit.
/* oxlint-disable react/jsx-key -- the arrays only hold the examples */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import {
  Composer,
  Conversation,
  ConversationList,
  FileCard,
  Message,
  MessageActions,
  Notice,
  Step,
  Thoughts,
  TurnLine,
  Welcome,
} from '../src/index.ts';

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the test needs a wrong value
const wrong = 'wrong' as never;
const nothing = (): void => undefined;

test.each([
  ['the writer of a message', <Message from={wrong}>A</Message>, <Message from="assistant">A</Message>],
  ['the place of the reader', <Conversation place={wrong}>A</Conversation>, <Conversation>A</Conversation>],
  [
    'the width of a conversation',
    <Conversation width={wrong}>A</Conversation>,
    <Conversation>A</Conversation>,
  ],
  ['the state of a message', <Message from="user" state={wrong} />, <Message from="user" />],
  ['the lines of an empty field', <Composer onSend={nothing} rows={wrong} />, <Composer onSend={nothing} />],
  [
    'the tone of a mark',
    <Composer onSend={nothing} defaultValue="a" marks={() => [{ from: 0, to: 1, tone: wrong }]} />,
    <Composer onSend={nothing} defaultValue="a" marks={() => [{ from: 0, to: 1 }]} />,
  ],
  ['the size of a message', <Message from="user" size={wrong} />, <Message from="user" />],
  ['an opinion', <MessageActions value={wrong} />, <MessageActions value={null} />],
  [
    'the state of a step',
    <Thoughts steps={[{ id: 'a', title: 'A', state: wrong }]} />,
    <Thoughts steps={[{ id: 'a', title: 'A', state: 'waiting' }]} />,
  ],
  ['the state of a step in a list', <Step title="A" state={wrong} />, <Step title="A" />],
  ['the tone of a result', <Step title="A" result="B" tone={wrong} />, <Step title="A" result="B" />],
  ['the form of a file', <FileCard name="a" variant={wrong} />, <FileCard name="a" />],
  ['the size of a draft', <Composer onSend={nothing} size={wrong} />, <Composer onSend={nothing} />],
  ['the state of a turn', <TurnLine state={wrong} time="4s" />, <TurnLine time="4s" />],
  ['the tone of a notice', <Notice tone={wrong}>A</Notice>, <Notice>A</Notice>],
  ['the level of a title', <Welcome title="A" level={wrong} />, <Welcome title="A" />],
  ['a part of nothing', <FileCard name="a" progress={0 / 0} />, <FileCard name="a" progress={0} />],
  [
    'the open conversation',
    <ConversationList items={[{ id: 'a', title: 'A' }]} current={wrong} onSelect={nothing} />,
    <ConversationList items={[{ id: 'a', title: 'A' }]} onSelect={nothing} />,
  ],
])('a wrong value gives the normal look: %s', (_, bad, good) => {
  expect(renderToStaticMarkup(bad)).toBe(renderToStaticMarkup(good));
});

test('names of properties of an object are no values', () => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the test needs a wrong value
  const name = 'constructor' as never;
  expect(renderToStaticMarkup(<Message from="user" state={name} />)).toBe(
    renderToStaticMarkup(<Message from="user" />),
  );
});

test('a stop button without a function cannot be pressed', () => {
  // @ts-expect-error -- `onStop` is not there
  expect(renderToStaticMarkup(<Composer onSend={nothing} running />)).toMatch(/<button[^>]*disabled/);
});

test('a message without an author has a name for a screen reader', () => {
  const html = (['user', 'assistant', 'system'] as const).map((from) =>
    renderToStaticMarkup(<Message from={from}>A</Message>),
  );
  expect(html.map((text) => /aria-label="([^"]*)"/.exec(text)?.[1])).toEqual([
    'Your message',
    'Message of the assistant',
    'Message of the system',
  ]);
});
