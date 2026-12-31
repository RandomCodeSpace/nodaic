import { BackProvider } from '@nodaic/ui';
import { cloneElement, createRef, memo, useState, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import '../../ui/src/looks/paper-fonts.css';
import '../../ui/src/looks/transit-fonts.css';
import { Code, CodeBlock, CopyIcon, Disclosure, FileLink, Link, Prose, Tag, Text } from '@nodaic/ui';
import {
  Composer,
  Conversation,
  ConversationList,
  FileCard,
  Message,
  MessageActions,
  Suggestions,
  type MessageState,
} from '../src/index.ts';
import { parts } from './parts.tsx';
import { expectNoFaults, setLook } from './setup.ts';
import { commands, people, Story } from './story.tsx';

const looks = [
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const;

/** Waits until the browser drew the page one more time. */
function frame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0);
    });
  });
}

function view(): HTMLElement {
  const element = document.querySelector('.nd-conversation-view');
  if (!(element instanceof HTMLElement)) throw new Error('No conversation');
  return element;
}

/** How far the end of the list is below the window. */
function below(): number {
  const { scrollHeight, scrollTop, clientHeight } = view();
  // Half a pixel above the end is -0, and that is not 0 for a test.
  return Math.abs(Math.round(scrollHeight - scrollTop - clientHeight));
}

describe.each(looks)('%s %s', (look, scheme) => {
  test.each(Object.entries(parts))('%s has no accessibility fault', async (_, part) => {
    setLook(look, scheme);
    await render(part);
    await expectNoFaults();
  });

  test('a complete conversation has no accessibility fault', async () => {
    setLook(look, scheme);
    await page.viewport(1280, 800);
    await render(<Story />);
    await expectNoFaults();
  });

  test('an empty conversation has no accessibility fault', async () => {
    setLook(look, scheme);
    await page.viewport(390, 844);
    await render(<Story empty />);
    await expectNoFaults();
  });

  // `VITE_SHOTS=1` writes pictures of the page, to look at them.
  test.runIf(import.meta.env['VITE_SHOTS'])('pictures', async () => {
    setLook(look, scheme);
    await document.fonts.ready;
    for (const [width, height] of [
      [1280, 1180],
      [390, 1500],
    ] as const) {
      await page.viewport(width, height);
      for (const empty of [false, true]) {
        const screen = await render(<Story empty={empty} />);
        await document.fonts.ready;
        await frame();
        await page.screenshot({
          path: `__screenshots__/${look}-${scheme}-${String(width)}${empty ? '-empty' : ''}.png`,
        });
        await screen.unmount();
      }
    }
    await page.viewport(900, 420);
    const screen = await render(<Story empty />);
    await userEvent.type(screen.getByRole('textbox'), 'Ask @ada to start /re');
    await frame();
    await page.screenshot({ path: `__screenshots__/${look}-${scheme}-suggestions.png` });
    await screen.getByRole('button', { name: 'Actions for Release notes for 2.4' }).click();
    await frame();
    await page.screenshot({ path: `__screenshots__/${look}-${scheme}-lists.png` });
  });
});

// The bar has an element only while a text is selected.
const lasting = Object.entries(parts).filter(([name]) => name !== 'SelectionBar');
test.each(lasting)('%s gives its element to a ref', async (_, part) => {
  const target = createRef<Element>();
  await render(cloneElement(part, { ref: target }));
  expect(target.current).toBeInstanceOf(HTMLElement);
});

test('a message attaches a ref one time, and cleans it up', async () => {
  const cleanup = vi.fn<() => void>();
  const attach = vi.fn<(element: HTMLElement | null) => () => void>(() => cleanup);
  const message = <Message from="assistant" state="growing" ref={attach} />;
  const screen = await render(message);
  await screen.rerender(cloneElement(message, {}, 'More words'));
  await screen.unmount();
  expect(attach).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLElement));
  expect(cleanup).toHaveBeenCalledOnce();
});

test.each([320, 390])('a conversation has no horizontal scroll at %i px', async (width) => {
  setLook('transit', 'light');
  await page.viewport(width, 700);
  await render(<Story />);
  await frame();
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  expect(view().scrollWidth).toBeLessThanOrEqual(view().clientWidth);
});

test('a conversation from right to left has no horizontal scroll', async () => {
  await page.viewport(390, 700);
  document.documentElement.dir = 'rtl';
  try {
    await render(<Story />);
    await frame();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    // The message of the user is at the end of the line, which is the left side here.
    const [own] = document.querySelectorAll('[data-from="user"] > .nd-message-body');
    const [answer] = document.querySelectorAll('[data-from="assistant"] > .nd-message-body');
    expect(own?.getBoundingClientRect().right).toBeLessThan(answer?.getBoundingClientRect().right ?? 0);
  } finally {
    document.documentElement.dir = 'ltr';
  }
});

const answer = (): number =>
  document.querySelector('.nd-message[data-from="assistant"]')?.getBoundingClientRect().height ?? 0;

function Growing({ count = 40 }: { count?: number }): ReactElement {
  const [words, setWords] = useState(1);
  const [state, setState] = useState<MessageState | undefined>('growing');
  return (
    <div className="box">
      <Conversation>
        {Array.from({ length: count }, (_, index) => (
          <Message key={index} from="user" author="You">
            Question {index}
          </Message>
        ))}
        <Message from="assistant" author="Assistant" state={state}>
          {Array.from({ length: words }, () => 'word').join(' ')}
        </Message>
      </Conversation>
      <button
        type="button"
        onClick={() => {
          setWords(words + 60);
        }}
      >
        More
      </button>
      <button
        type="button"
        onClick={() => {
          setState(undefined);
        }}
      >
        End
      </button>
      <button
        type="button"
        onClick={() => {
          setState('failed');
        }}
      >
        Fail
      </button>
    </div>
  );
}

function Chat(): ReactElement {
  const [state, setState] = useState<MessageState | 'none'>('none');
  return (
    <>
      <Conversation>
        <Message from="user">Why?</Message>
        {state === 'none' ? null : (
          <Message
            from="assistant"
            author="Assistant"
            state={state}
            onRetry={() => {
              setState('waiting');
            }}
          />
        )}
      </Conversation>
      <button
        type="button"
        onClick={() => {
          setState(state === 'none' ? 'waiting' : 'failed');
        }}
      >
        Next
      </button>
    </>
  );
}

const Row = memo(function Row({ text, last }: { text: string; last: boolean }): ReactElement {
  return (
    <Message
      from={last ? 'assistant' : 'user'}
      author={last ? 'Assistant' : 'You'}
      state={last ? 'growing' : undefined}
    >
      {text}
    </Message>
  );
});

const texts = Array.from(
  { length: 1999 },
  (_, index) => `Message ${String(index)} with a few words of text.`,
);

/** 2,000 messages. Each has `memo`, as the documentation of `Conversation` asks. */
function Long(): ReactElement {
  const [text, setText] = useState('The answer');
  return (
    <div className="box">
      <Conversation>
        {texts.map((item) => (
          <Row key={item} text={item} last={false} />
        ))}
        <Row text={text} last />
      </Conversation>
      <button
        type="button"
        onClick={() => {
          setText(`${text} word`);
        }}
      >
        Word
      </button>
    </div>
  );
}

function reply(id: string, text: string): ReactElement {
  return (
    <Message key={id} from="assistant" author="Assistant">
      {text}
    </Message>
  );
}

/** A conversation where the last child is not a message. */
function chat(...messages: ReactElement[]): ReactElement {
  return (
    <Conversation>
      {messages}
      <p>Two people read this.</p>
    </Conversation>
  );
}

describe('Conversation', () => {
  test('the first picture has the last messages', async () => {
    await page.viewport(600, 500);
    const place = document.createElement('div');
    document.body.append(place);
    const root = createRoot(place);
    onTestFinished(() => {
      root.unmount();
      place.remove();
    });
    await frame();
    flushSync(() => root.render(<Growing />));
    await frame();
    expect(below()).toBe(0);
    const last = [...view().querySelectorAll('.nd-message > .nd-message-body')].slice(-3);
    expect(last).toHaveLength(3);
    // Safari 16 does not know the function, and it draws all messages.
    if (typeof last[0]?.checkVisibility === 'function')
      expect(last.map((body) => body.checkVisibility({ contentVisibilityAuto: true }))).toEqual([
        true,
        true,
        true,
      ]);
  });

  test('stays at the end while a text grows', async () => {
    await page.viewport(600, 500);
    const screen = await render(<Growing />);
    await frame();
    expect(below()).toBe(0);
    // The complete height can also get less, because the messages above get their real heights.
    const before = answer();
    for (let step = 0; step < 3; step += 1) {
      await screen.getByRole('button', { name: 'More' }).click();
      await frame();
    }
    expect(answer()).toBeGreaterThan(before);
    expect(below()).toBe(0);
    await expect
      .element(screen.getByRole('button', { name: 'Go to the newest message' }))
      .not.toBeInTheDocument();
  });

  test('stays where the reader is after a scroll up, and a button goes to the end', async () => {
    await page.viewport(600, 500);
    const screen = await render(<Growing />);
    await frame();
    view().scrollTop -= 300;
    // The messages above get their real heights in the next pictures.
    for (let picture = 0; picture < 4; picture += 1) await frame();
    // The browser can change the scroll position to keep the text in its place. So look at the text.
    const box = view().getBoundingClientRect();
    // A point could be in the space between two messages.
    const read = [...document.querySelectorAll('.nd-message')].find(
      (message) => message.getBoundingClientRect().bottom > box.top + 100,
    );
    const top = read?.getBoundingClientRect().top;
    expect(top).toBeDefined();
    await screen.getByRole('button', { name: 'More' }).click();
    await frame();
    // Safari on a Mac scrolls by complete pixels, so the first correction can miss one.
    expect(Math.abs((read?.getBoundingClientRect().top ?? 0) - (top ?? 0))).toBeLessThanOrEqual(1);
    expect(below()).toBeGreaterThan(100);
    await screen.getByRole('button', { name: 'Go to the newest message' }).click();
    // The browser draws the last messages now, and their heights can change for a few pictures.
    await expect.poll(below).toBe(0);
    expect(document.activeElement).toBe(view());
    // It follows the end again.
    await screen.getByRole('button', { name: 'More' }).click();
    await frame();
    expect(below()).toBe(0);
  });

  test('follows the end again when the reader scrolls back to it', async () => {
    await page.viewport(600, 500);
    const screen = await render(<Growing />);
    await frame();
    view().scrollTop -= 300;
    await frame();
    view().scrollTop = view().scrollHeight;
    await frame();
    await screen.getByRole('button', { name: 'More' }).click();
    await frame();
    expect(below()).toBe(0);
  });

  test('says a growing answer one time, when it is complete', async () => {
    const screen = await render(<Growing count={2} />);
    const status = document.querySelector('output');
    await frame();
    // The messages of the first render are not news.
    expect(status?.textContent).toBe('');
    await screen.getByRole('button', { name: 'More' }).click();
    await frame();
    expect(status?.textContent).toBe('');
    await expect
      .element(screen.getByRole('article', { name: 'Assistant' }))
      .toHaveAttribute('aria-busy', 'true');
    await screen.getByRole('button', { name: 'End' }).click();
    await frame();
    expect(status?.textContent).toMatch(/^Assistant: word( word){60}$/);
    await expect.element(screen.getByRole('article', { name: 'Assistant' })).not.toHaveAttribute('aria-busy');
  });

  test('says that an answer starts, and says a failed message', async () => {
    const screen = await render(<Chat />);
    const status = document.querySelector('output');
    await screen.getByRole('button', { name: 'Next' }).click();
    await expect.element(screen.getByText('Thinking')).toBeVisible();
    expect(status?.textContent).toBe('Assistant: Thinking');
    await screen.getByRole('button', { name: 'Next' }).click();
    await expect.element(screen.getByText('This message failed.')).toBeVisible();
    expect(status?.textContent).toBe('Assistant: This message failed.');
    await screen.getByRole('button', { name: 'Try again' }).click();
    await expect.element(screen.getByText('Thinking')).toBeVisible();
    expect(status?.textContent).toBe('Assistant: Thinking');
  });

  test('says a new message with the same text, and no older message that the reader loads', async () => {
    const screen = await render(chat(reply('b', 'Done.')));
    const status = document.querySelector('output');
    expect(status?.textContent).toBe('');
    await screen.rerender(chat(reply('a', 'Older.'), reply('b', 'Done.')));
    expect(status?.textContent).toBe('');
    await screen.rerender(chat(reply('a', 'Older.'), reply('b', 'Done.'), reply('c', 'Done.')));
    expect(status?.textContent).toBe('Assistant: Done.');
    const line = status?.firstElementChild;
    await screen.rerender(
      chat(reply('a', 'Older.'), reply('b', 'Done.'), reply('c', 'Done.'), reply('d', 'Done.')),
    );
    expect(status?.textContent).toBe('Assistant: Done.');
    // A screen reader says a new element, but not a text that stays the same.
    expect(status?.firstElementChild).not.toBe(line);
  });

  test('adds a word to the last of 2,000 messages in a short time', async () => {
    await page.viewport(1280, 800);
    const screen = await render(<Long />);
    await frame();
    expect(below()).toBe(0);
    const word = screen.getByRole('button', { name: 'Word' }).element();
    if (!(word instanceof HTMLElement)) throw new Error('No button');
    const last = document.querySelector('.nd-message:last-child .nd-message-body');
    const times: number[] = [];
    for (let step = 0; step < 100; step += 1) {
      const length = last?.textContent.length ?? 0;
      const before = performance.now();
      // React does its work before `flushSync` returns.
      flushSync(() => {
        word.click();
      });
      // The layout is a part of the time. The browser computes it for this read.
      const height = view().scrollHeight;
      times.push(performance.now() - before);
      expect(height).toBeGreaterThan(0);
      expect(last?.textContent.length).toBe(length + 5);
      await frame();
    }
    expect(below()).toBe(0);
    // The clock of a browser has steps of up to 1 ms, so the mean of many is the measure.
    const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
    // A laptop needs 3 to 4 ms, and a shared computer in CI up to 17 ms. If the browser or React does
    // the work for all messages again, a laptop already needs more than 100 ms.
    expect(mean).toBeLessThan(50);
  });
});

function area(): HTMLTextAreaElement {
  const element = document.querySelector('textarea');
  if (!element) throw new Error('No text area');
  return element;
}

function press(init: KeyboardEventInit): void {
  area().dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init }),
  );
}

describe('Composer', () => {
  test('Enter sends, Shift+Enter starts a line, and the text goes away', async () => {
    const send = vi.fn<(text: string) => void>();
    const screen = await render(<Composer onSend={send} />);
    const input = screen.getByRole('textbox', { name: 'Message' });
    await userEvent.type(input, 'One{Shift>}{Enter}{/Shift}two');
    expect(send).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(send).toHaveBeenCalledExactlyOnceWith('One\ntwo');
    await expect.element(input).toHaveValue('');
    await expect.element(input).toHaveFocus();
    // An empty text is not a message.
    await userEvent.keyboard('{Enter}');
    expect(send).toHaveBeenCalledTimes(1);
    await expect.element(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  test('Enter of an input method does not send', async () => {
    const send = vi.fn<(text: string) => void>();
    const screen = await render(<Composer defaultValue="にほんご" onSend={send} />);
    // Chromium and Firefox: the Enter is a part of the composition.
    press({ isComposing: true });
    // Safari: the Enter comes after the end of the composition, with the key code 229.
    press({ keyCode: 229 });
    expect(send).not.toHaveBeenCalled();
    press({});
    expect(send).toHaveBeenCalledExactlyOnceWith('にほんご');
    await expect.element(screen.getByRole('textbox')).toHaveValue('');
  });

  test('gives a pasted picture and dropped files to the application', async () => {
    const files = vi.fn<(files: File[]) => void>();
    await render(<Composer onFiles={files} onSend={() => undefined} />);
    const data = new DataTransfer();
    data.items.add(new File(['picture'], 'shot.png', { type: 'image/png' }));
    const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
    // Firefox leaves out the data of an event that a script makes.
    Object.defineProperty(paste, 'clipboardData', { value: data });
    area().dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(true);
    expect(files.mock.calls[0]?.[0].map((file) => `${file.name} ${file.type}`)).toEqual([
      'shot.png image/png',
    ]);
    const form = document.querySelector('form');
    form?.dispatchEvent(new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }));
    await expect.element(form).toHaveAttribute('data-drop');
    form?.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
    await expect.element(form).not.toHaveAttribute('data-drop');
    expect(files).toHaveBeenCalledTimes(2);
  });

  test('a pasted text goes into the text area', async () => {
    const files = vi.fn<(files: File[]) => void>();
    await render(<Composer onFiles={files} onSend={() => undefined} />);
    const data = new DataTransfer();
    data.setData('text/plain', 'words');
    const paste = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    area().dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(false);
    expect(files).not.toHaveBeenCalled();
  });

  test('a text that is too long cannot be sent', async () => {
    const send = vi.fn<(text: string) => void>();
    const screen = await render(<Composer maxLength={10} onSend={send} />);
    const input = screen.getByRole('textbox');
    await userEvent.type(input, '12345678');
    await expect.element(screen.getByText('8 / 10')).toBeVisible();
    await userEvent.type(input, '901{Enter}');
    expect(send).not.toHaveBeenCalled();
    await expect.element(screen.getByText('11 / 10')).toBeVisible();
    await expect.element(input).toHaveAttribute('aria-invalid', 'true');
    await expect.element(screen.getByText('The message is too long.')).toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  test('the application controls the draft, and a stop button replaces the send button', async () => {
    const stop = vi.fn<() => void>();
    function Draft(): ReactElement {
      const [draft, setDraft] = useState('Kept');
      const [running, setRunning] = useState(false);
      return (
        <Composer
          value={draft}
          onValueChange={setDraft}
          running={running}
          onStop={stop}
          onSend={() => {
            setRunning(true);
          }}
        />
      );
    }
    const screen = await render(<Draft />);
    await screen.getByRole('button', { name: 'Send' }).click();
    // The application did not remove the draft, so it stays.
    await expect.element(screen.getByRole('textbox')).toHaveValue('Kept');
    await screen.getByRole('button', { name: 'Stop' }).click();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  test('grows with its text', async () => {
    const screen = await render(<Composer onSend={() => undefined} />);
    const one = area().getBoundingClientRect().height;
    await userEvent.type(
      screen.getByRole('textbox'),
      'a{Shift>}{Enter}{Enter}{Enter}{Enter}{Enter}{Enter}{/Shift}b',
    );
    await frame();
    // It starts with two lines.
    expect(area().getBoundingClientRect().height).toBeGreaterThan(one * 2);
    expect(screen.container.querySelector('[style]')?.tagName ?? 'TEXTAREA').toBe('TEXTAREA');
  });
});

function Example({ send }: { send: (text: string) => void }): ReactElement {
  return (
    <Suggestions
      triggers={[
        { char: '/', label: 'Commands', options: commands },
        { char: '@', label: 'People', options: people },
      ]}
    >
      <Composer onSend={send} />
    </Suggestions>
  );
}

describe('Suggestions', () => {
  test('opens after the character, and the keyboard selects an option', async () => {
    const send = vi.fn<(text: string) => void>();
    const screen = await render(<Example send={send} />);
    const input = screen.getByRole('textbox');
    await userEvent.type(input, 'Start /r');
    const list = screen.getByRole('listbox', { name: 'Commands' });
    await expect.element(list).toBeVisible();
    // "Runs", "Retry" and "Release" have an r.
    expect(list.element().children.length).toBe(3);
    await expect
      .element(screen.getByRole('option', { name: /^Runs/ }))
      .toHaveAttribute('aria-selected', 'true');
    expect(area().getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option', { name: /^Runs/ }).element().id,
    );
    await userEvent.keyboard('{ArrowDown}');
    await expect
      .element(screen.getByRole('option', { name: /^Retry/ }))
      .toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    // Enter selected the option. It did not send the message.
    expect(send).not.toHaveBeenCalled();
    await expect.element(input).toHaveValue('Start /retry ');
    await expect.element(list).not.toBeInTheDocument();
    expect(area().hasAttribute('aria-activedescendant')).toBe(false);
    await userEvent.keyboard('now{Enter}');
    expect(send).toHaveBeenCalledExactlyOnceWith('Start /retry now');
  });

  test('is at the word, and Escape closes it', async () => {
    await page.viewport(800, 600);
    const send = vi.fn<(text: string) => void>();
    const screen = await render(
      <div className="low">
        <Example send={send} />
      </div>,
    );
    await userEvent.type(screen.getByRole('textbox'), 'Ask @');
    const list = screen.getByRole('listbox', { name: 'People' });
    await expect.element(list).toBeVisible();
    const box = list.element().getBoundingClientRect();
    const field = area().getBoundingClientRect();
    // Above the text, and a short way from its start: after "Ask ".
    expect(box.bottom).toBeLessThanOrEqual(field.top + 12);
    expect(box.left).toBeGreaterThan(field.left + 20);
    expect(box.left).toBeLessThan(field.left + 80);
    await userEvent.keyboard('{Escape}');
    await expect.element(list).not.toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(send).toHaveBeenCalledExactlyOnceWith('Ask @');
  });

  test('a press selects an option and the focus stays in the text', async () => {
    const screen = await render(<Example send={() => undefined} />);
    const input = screen.getByRole('textbox');
    await userEvent.type(input, '@gr');
    await screen.getByRole('option', { name: 'Grace Hopper' }).click();
    await expect.element(input).toHaveValue('@grace ');
    await expect.element(input).toHaveFocus();
  });

  test('opens after a bracket or a quotation mark, but not in a word', async () => {
    const screen = await render(<Example send={() => undefined} />);
    const input = screen.getByRole('textbox');
    const list = screen.getByRole('listbox', { name: 'People' });
    for (const start of ['(', '"', '“', '「']) {
      await input.fill(`Ask ${start}@gr`);
      await expect.element(list).toBeVisible();
      await userEvent.keyboard('{Enter}');
      await expect.element(input).toHaveValue(`Ask ${start}@grace `);
    }
    await input.fill('grace@gr');
    await expect.element(list).not.toBeInTheDocument();
  });

  test('a press on the edge or the scroll bar of the list does not close it', async () => {
    const screen = await render(<Example send={() => undefined} />);
    const input = screen.getByRole('textbox');
    await userEvent.type(input, '@');
    const list = screen.getByRole('listbox', { name: 'People' });
    await expect.element(list).toBeVisible();
    // The edge of the popup is around the rows.
    await page
      .elementLocator(list.element().closest('.nd-choices-popup') ?? list.element())
      .click({ position: { x: 100, y: 2 } });
    expect(document.activeElement).toBe(area());
    await expect.element(list).toBeVisible();
  });
});

/** The color behind the text of an element. */
function back(element: Element | null | undefined): string | undefined {
  return element ? getComputedStyle(element).backgroundColor : undefined;
}

describe('Message', () => {
  test('the files of the user are in the card with the words, and the ones of an answer above them', async () => {
    const files = <FileCard name="log.txt" size={2048} />;
    await render(
      <>
        <Message from="user" attachments={files}>
          Look at it.
        </Message>
        <Message from="user" attachments={files} />
        <Message from="assistant" attachments={files}>
          Here it is.
        </Message>
      </>,
    );
    const inCard = [...document.querySelectorAll('.nd-file-card')].map(
      (file) => file.closest('.nd-message-body') !== null,
    );
    expect(inCard).toEqual([true, true, false]);
    await expectNoFaults();
  });

  test.each(looks)('each part in an own message is readable in %s %s', async (look, scheme) => {
    setLook(look, scheme);
    const content = (
      <>
        <p>
          Look at <Code>src/app.ts</Code> and <Link href="#plan">the plan</Link>.{' '}
          <Text as="span" tone="neutral">
            Later
          </Text>{' '}
          <Tag>Draft</Tag> <Tag tone="danger">Late</Tag> <FileLink path="src/a.ts" href="#a" />
        </p>
        <Prose>
          <blockquote>A quote</blockquote>
        </Prose>
        <Disclosure summary="More">Text</Disclosure>
        <CodeBlock code="const a = 1;" />
      </>
    );
    await render(
      <>
        <Message from="user">{content}</Message>
        <Message from="user" state="sending">
          {content}
        </Message>
      </>,
    );
    await expectNoFaults();
    // A piece of code has a color behind it that is not the color of the card.
    const codes = [...document.querySelectorAll('.nd-message-body .nd-code')];
    expect(codes).toHaveLength(2);
    for (const code of codes) expect(back(code)).not.toBe(back(code.closest('.nd-message-body')));
    expect(back(codes[1])).toBe(back((await render(<Code>x</Code>)).container.querySelector('.nd-code')));
  });

  test('content of a different library keeps its styles', async () => {
    const theirs = document.createElement('style');
    theirs.textContent = `
      .hljs { background: rgb(13, 17, 23); color: rgb(201, 209, 217); padding: 16px }
      .hljs-keyword { color: rgb(255, 123, 114); font-weight: 700 }
      .katex { font: normal 17px/1.2 serif }
      .drawing .label p { margin: 0; color: rgb(9, 9, 9) }
      .drawing .edge { stroke: rgb(0, 128, 0); fill: none }`;
    document.head.append(theirs);
    try {
      const screen = await render(
        <Message from="assistant">
          <pre className="hljs">
            <code>
              <span className="hljs-keyword">const</span>
            </code>
          </pre>
          <span className="katex">
            <span className="base">x</span>
          </span>
          <svg className="drawing" viewBox="0 0 9 9">
            <path className="edge" d="M0 0L9 9" />
            <foreignObject width="9" height="9">
              <div className="label">
                <p>A</p>
              </div>
            </foreignObject>
          </svg>
        </Message>,
      );
      const value = (selector: string, name: string): string => {
        const element = screen.container.querySelector(selector);
        return element ? getComputedStyle(element).getPropertyValue(name) : '';
      };
      expect([
        value('.hljs', 'background-color'),
        value('.hljs', 'padding-top'),
        value('.hljs code', 'color'),
        value('.hljs-keyword', 'color'),
        value('.base', 'font-size'),
        value('.edge', 'stroke'),
        value('.label p', 'color'),
        value('.label p', 'margin-top'),
      ]).toEqual([
        'rgb(13, 17, 23)',
        '16px',
        'rgb(201, 209, 217)',
        'rgb(255, 123, 114)',
        '17px',
        'rgb(0, 128, 0)',
        'rgb(9, 9, 9)',
        '0px',
      ]);
    } finally {
      theirs.remove();
    }
  });

  test('a failed message says what is wrong and can try again', async () => {
    const retry = vi.fn<() => void>();
    const screen = await render(
      <Message
        from="assistant"
        author="Assistant"
        state="failed"
        stateLabel="The server did not answer."
        onRetry={retry}
      >
        Half an answer
      </Message>,
    );
    await expect.element(screen.getByText('The server did not answer.')).toBeVisible();
    await screen.getByRole('button', { name: 'Try again' }).click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  test('the opinion buttons work as two switches', async () => {
    const change = vi.fn<(value: 'good' | 'bad' | null) => void>();
    const screen = await render(<MessageActions onValueChange={change} />);
    const good = screen.getByRole('button', { name: 'Good answer' });
    const bad = screen.getByRole('button', { name: 'Bad answer' });
    const mark = () => good.element().querySelector('.nd-icon')?.getAttribute('data-icon');
    const outline = mark();
    expect(outline).toBeTruthy();
    await good.click();
    await expect.element(good).toHaveAttribute('aria-pressed', 'true');
    expect(mark()).not.toBe(outline);
    await bad.click();
    await expect.element(good).toHaveAttribute('aria-pressed', 'false');
    expect(mark()).toBe(outline);
    await bad.click();
    expect(change.mock.calls.map(([value]) => value)).toEqual(['good', 'bad', null]);
  });
});

const menu = (): Element | null => document.querySelector('[data-nd-popup="menu"]');

describe('ConversationList', () => {
  test('Back closes the menu of a conversation', async () => {
    const screen = await render(
      <BackProvider always>
        <ConversationList
          items={[{ id: 'a', title: 'Cold cache' }]}
          onSelect={() => undefined}
          onAction={() => undefined}
          actions={[{ value: 'rename', label: 'Rename' }]}
        />
      </BackProvider>,
    );
    await screen.getByRole('button', { name: 'Actions for Cold cache' }).click();
    await expect.poll(menu).not.toBeNull();
    await expect.poll(() => JSON.stringify(history.state)).toContain('ndPopups');
    history.back();
    await expect.poll(menu).toBeNull();
  });

  test('the button of a conversation shows at the pointer and at the focus', async () => {
    const screen = await render(
      <>
        <ConversationList
          items={[{ id: 'a', title: 'Cold cache' }]}
          onSelect={() => undefined}
          onAction={() => undefined}
          actions={[{ value: 'rename', label: 'Rename' }]}
        />
        <p>Text</p>
      </>,
    );
    const more = screen.getByRole('button', { name: 'Actions for Cold cache' });
    const look = (): string => {
      const icon = more.element().querySelector('.nd-icon');
      return icon ? getComputedStyle(icon).visibility : '';
    };
    await screen.getByText('Text').hover();
    // A test on a touch screen always shows it.
    if (matchMedia('(hover: hover)').matches) expect(look()).toBe('hidden');
    await screen.getByText('Cold cache').hover();
    await expect.poll(look).toBe('visible');
    await screen.getByText('Text').hover();
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(more).toHaveFocus();
    expect(look()).toBe('visible');
  });

  test('an address that can start a script is not a link', async () => {
    const select = vi.fn<(id: string) => void>();
    const screen = await render(
      <ConversationList
        items={[
          { id: 'a', title: 'Good', href: '/chats/a' },
          { id: 'b', title: 'Bad', href: 'javascript:alert(1)' },
        ]}
        onSelect={select}
      />,
    );
    await expect.element(screen.getByRole('link', { name: 'Good' })).toHaveAttribute('href', '/chats/a');
    await screen.getByRole('button', { name: 'Bad' }).click();
    expect(select).toHaveBeenCalledExactlyOnceWith('b');
  });

  test('shows groups, selects a conversation and opens the menu of one', async () => {
    const select = vi.fn<(id: string) => void>();
    const action = vi.fn<(action: 'rename' | 'delete', id: string) => void>();
    const now = new Date(2026, 2, 12, 15);
    const screen = await render(
      <ConversationList
        now={now}
        current="a"
        items={[
          { id: 'a', title: 'Release build', time: now },
          { id: 'b', title: 'Slow tests', time: new Date(2026, 2, 11, 8) },
          { id: 'c', title: 'Cold cache', time: new Date(2026, 2, 11, 7) },
        ]}
        onSelect={select}
        actions={[
          { value: 'rename', label: 'Rename' },
          { value: 'delete', label: 'Delete', danger: true },
        ]}
        onAction={action}
      />,
    );
    await expect.element(screen.getByRole('heading', { name: 'Today' })).toBeVisible();
    expect(screen.getByRole('list', { name: 'Yesterday' }).element().querySelectorAll('li').length).toBe(2);
    await expect
      .element(screen.getByRole('button', { name: 'Release build' }))
      .toHaveAttribute('aria-current', 'true');
    await screen.getByRole('button', { name: 'Slow tests' }).click();
    expect(select).toHaveBeenCalledExactlyOnceWith('b');
    const more = screen.getByRole('button', { name: 'Actions for Cold cache' });
    await more.click();
    await expect.element(screen.getByRole('menu')).toBeVisible();
    await expect.element(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
    await expect.element(more).toHaveFocus();
    // The keyboard opens it, the arrow keys move in it, and Enter selects.
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(screen.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(action).toHaveBeenCalledExactlyOnceWith('delete', 'c');
    await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
    await expect.element(more).toHaveFocus();
    // A press at a different place closes it.
    await more.click();
    await screen.getByRole('heading', { name: 'Today' }).click();
    await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
  });
});

test('a file in one line opens with a press on it, and its buttons do only their own work', async () => {
  await page.viewport(1024, 768);
  const run = { open: vi.fn<() => void>(), show: vi.fn<() => void>(), remove: vi.fn<() => void>() };
  await render(
    <FileCard
      variant="line"
      name="report-of-the-costs-in-the-first-quarter.final.pdf"
      size={482_000}
      onOpen={run.open}
      action={{ label: 'Show in the folder', icon: <CopyIcon />, onClick: run.show }}
      onRemove={run.remove}
    />,
  );
  const card = document.querySelector('.nd-file-card');
  if (!(card instanceof HTMLElement)) throw new Error('No card');
  expect(card.getBoundingClientRect().height).toBe(32);
  await page.getByText('482 kB').click({ force: true });
  expect(run.open).toHaveBeenCalledOnce();
  await page.getByRole('button', { name: 'Show in the folder' }).click();
  await page.getByRole('button', { name: /^Remove/ }).click();
  expect(run.open).toHaveBeenCalledOnce();
  expect(run.show).toHaveBeenCalledOnce();
  expect(run.remove).toHaveBeenCalledOnce();
  await expectNoFaults();
});

const inCard = (part: string): DOMRect =>
  document.querySelector(`.nd-file-card ${part}`)?.getBoundingClientRect() ?? new DOMRect();

test.each([
  ['notes.txt', 1, false],
  ['report-of-the-costs-in-the-first-quarter.final.pdf', 2, false],
  [`${'report-of-the-costs-'.repeat(6)}2026.final.pdf`, 2, true],
  ['deploy/server/etc/nginx/conf.d/site-of-the-shop.conf', 2, false],
])(
  'on a phone, a long name in one line takes two, and its end always shows: %s',
  async (name, lines, isCut) => {
    await page.viewport(390, 700);
    await render(<FileCard variant="line" name={name} size={482_000} onRemove={vi.fn<() => void>()} />);
    const shown = document.querySelector('.nd-cut-name') ? '.nd-cut-name' : '.nd-cut-name-only';
    expect(Math.round(inCard(shown).height / 20)).toBe(lines);
    const own = document.querySelector('.nd-cut-name-own');
    if (own) {
      // Without room for the complete name, the end lies on the second line. Else it is far below, where nobody sees it.
      const top = Number.parseFloat(getComputedStyle(own, '::after').top);
      expect(top < inCard(shown).height - 1).toBe(isCut);
      if (isCut) expect(top).toBeCloseTo(inCard(shown).height / 2, 0);
      else {
        expect(inCard('.nd-cut-name-end').bottom).toBeLessThanOrEqual(inCard(shown).bottom + 2);
        expect(inCard('.nd-cut-name-end').right).toBeLessThanOrEqual(inCard(shown).right + 0.5);
      }
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    await expectNoFaults();
    await page.viewport(1024, 768);
    expect(inCard('.nd-file-card-text').height).toBeLessThan(26);
  },
);
