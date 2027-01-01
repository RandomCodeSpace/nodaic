import './setup.ts';
import './story.css';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Composer,
  Conversation,
  ConversationList,
  FileCard,
  Message,
  MessageActions,
  Prompts,
  SourceMark,
  Sources,
  Suggestions,
  Thoughts,
  Welcome,
} from '../src/index.ts';
import { Button, MenuItem, Text } from '@nodaic/ui';
import { outside, word } from './outside.ts';
import { expectNoFaults, setLook } from './setup.ts';

vi.setConfig({ testTimeout: 20_000 });
const nothing = (): void => undefined;
const writers = ['user', 'assistant', 'system'] as const;
const states = [undefined, 'sending', 'waiting', 'growing', 'stopped', 'failed'] as const;
const tones = ['neutral', 'info', 'success', 'warning', 'attention', 'danger'] as const;
const steps = ['waiting', 'running', 'done', 'failed'] as const;

/** Each value of each property that has a closed list. */
const values: Record<string, ReactElement> = {
  Message: (
    <Conversation>
      {writers.flatMap((from) =>
        states.map((state) => (
          <Message key={`${from} ${String(state)}`} from={from} state={state} onRetry={nothing}>
            A text
          </Message>
        )),
      )}
    </Conversation>
  ),
  MessageActions: (
    <>
      {(['good', 'bad', null] as const).map((value) => (
        <MessageActions key={value} value={value} copy="a" />
      ))}
      {writers.flatMap((from) =>
        (['below', 'over'] as const).map((place) => (
          <Message
            key={from + place}
            from={from}
            actions={<MessageActions copy="a" />}
            actionsPlace={place}
            cut
          >
            A text
          </Message>
        )),
      )}
    </>
  ),
  Thoughts: <Thoughts steps={steps.map((state) => ({ id: state, title: state, state, detail: 'More' }))} />,
  ConversationList: (
    <ConversationList
      items={tones.map((tone) => ({ id: tone, title: tone, state: { tone, label: tone } }))}
      current="info"
      onSelect={nothing}
    />
  ),
  Welcome: (
    <>
      <h1>Page</h1>
      {([2, 3] as const).map((level) => (
        <Welcome key={level} level={level} title="Hello" />
      ))}
    </>
  ),
  Composer: (
    <>
      <Composer label="One" onSend={nothing} running onStop={nothing} />
      <Composer label="Two" onSend={nothing} disabled />
      <Composer label="Three" onSend={nothing} sendOnEnter={false} onFiles={nothing} />
      <Composer label="Four" onSend={nothing} running onStop={nothing} sendWhileRunning busy />
      <Composer label="Five" onSend={nothing} canSend={false} reason="Not now" sendLabel="Answer" />
      <Composer
        label="Six"
        onSend={nothing}
        defaultValue="abcdef"
        marks={() => tones.map((tone, index) => ({ from: index, to: index + 1, tone }))}
        sendOptions={[{ label: 'Later', onSend: nothing }]}
      />
      <Composer onSend={nothing} ask={{ id: 'a', question: 'A question', yes: <Button>Yes</Button> }} />
      <Composer onSend={nothing} ask={{ id: 'a', question: 'A question', field: false }} />
    </>
  ),
};

/** The same parts with one text in each place, and with this number of entries. */
function filled(text: string, count: number): Record<string, ReactElement> {
  const list = Array.from({ length: count }, (_, index) => String(index));
  return {
    Conversation: (
      <Conversation>
        {writers.map((from) => (
          <Message
            key={from}
            from={from}
            author={text}
            time={text}
            state="failed"
            stateLabel={text}
            onRetry={nothing}
            attachments={list.map((id) => (
              <FileCard
                key={id}
                name={text}
                size={text}
                kind={text}
                href="/a"
                onRemove={nothing}
                progress={0.5}
              />
            ))}
            actions={<MessageActions copy={text} defaultValue="good" onAgain={nothing} />}
          >
            {text}
            <pre>{text}</pre>
            <SourceMark number={1234} href="#a" />
          </Message>
        ))}
      </Conversation>
    ),
    FileCard: <FileCard name={text} error={text} />,
    Composer: (
      <Composer
        onSend={nothing}
        defaultValue={text}
        placeholder={text}
        maxLength={10}
        onFiles={nothing}
        above={text}
        sendLabel={text}
        ghostText={text}
        marks={(value) => [{ from: 0, to: value.length }]}
        start={
          <Button>
            <Text as="span" lines={1}>
              {text}
            </Text>
          </Button>
        }
        tools={list.map((id) => ({
          id,
          button: <Button>{text || id}</Button>,
          item: <MenuItem>{text || id}</MenuItem>,
        }))}
        attachments={list.map((id) => (
          <FileCard key={id} name={text} />
        ))}
      />
    ),
    Prompts: (
      <Prompts
        title={text || 'Ideas'}
        options={list.map((value) => ({ value, label: text, detail: text }))}
        onSelect={nothing}
      />
    ),
    Welcome: <Welcome title={text} description={text} />,
    ConversationList: (
      <ConversationList
        items={list.map((id) => ({
          id,
          title: text,
          href: '/a',
          state: { tone: 'info' as const, label: text || 'New' },
        }))}
        group={() => text}
        actions={[{ value: 'a', label: 'Delete' }]}
        onAction={nothing}
      />
    ),
    Thoughts: (
      <Thoughts
        steps={list.map((id, index) => ({
          id,
          title: text,
          state: steps[index % 4] ?? 'done',
          time: text.slice(0, 20),
          detail: text,
          open: true,
        }))}
      />
    ),
    Sources: <Sources sources={list.map(() => ({ title: text, detail: text, href: '/a' }))} />,
  };
}

describe.each([
  ['paper', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  beforeEach(async () => {
    await page.viewport(800, 900);
    setLook(look, scheme);
  });
  afterEach(() => document.documentElement.removeAttribute('dir'));

  test.each(Object.entries(values))('%s: each value has no accessibility fault', async (_, part) => {
    await render(part);
    await expectNoFaults();
  });

  test.each([
    ['no text', '', 1, 'ltr'],
    ['a word with 200 letters', word, 2, 'ltr'],
    ['a word with 200 letters from right to left', word, 2, 'rtl'],
    ['50 entries', 'An entry with a normal text', 50, 'ltr'],
    ['nothing', 'A text', 0, 'ltr'],
  ])('%s stays in the box', async (_, text, count, dir) => {
    document.documentElement.dir = dir;
    const faults: string[] = [];
    for (const [name, part] of Object.entries(filled(text, count)))
      for (const width of ['w320', 'w700']) {
        const screen = await render(<div className={width}>{part}</div>);
        const box = screen.container.querySelector(`.${width}`);
        if (box) faults.push(...outside(box).map((fault) => `${name} ${width} ${fault}`));
        await screen.unmount();
      }
    expect(faults).toEqual([]);
  });

  test('a long entry of the suggestions stays in the window', async () => {
    await page.viewport(320, 600);
    const triggers = [
      {
        char: '/',
        label: 'Commands',
        options: Array.from({ length: 50 }, (_, index) => ({
          value: `a${String(index)}`,
          label: word,
          detail: word,
        })),
      },
    ];
    await render(
      <Suggestions triggers={triggers}>
        <Composer onSend={nothing} />
      </Suggestions>,
    );
    await userEvent.type(page.getByRole('textbox'), '/');
    await expect.element(page.getByRole('listbox')).toBeVisible();
    const list = document.querySelector('.nd-choices-list');
    if (!list) throw new Error('No list');
    expect(outside(document.body)).toEqual([]);
    // The list can scroll down, but not to the side.
    expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  });
});
