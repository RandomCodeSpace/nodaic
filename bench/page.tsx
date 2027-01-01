// The page of all measures of time. `?scene=` gives a complete page, and `window.bench` draws many equal components.
import '../packages/ui/src/styles/index.css';
import '../packages/ui/src/looks/paper-fonts.css';
import '../packages/ui/src/looks/paper.css';
import '../packages/chat/src/styles.css';
import '../packages/table/src/styles.css';
import '../packages/dates/src/styles.css';
import './page.css';
import type { ReactElement, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import * as chat from '../packages/chat/src/index.ts';
import { Spinner } from '../packages/ui/src/index.ts';
import { draw, forms, type Form } from './forms.tsx';

export interface Bench {
  names: string[];
  draw: (name: string | null, count: number, changed?: number) => void;
}

const nothing = (): void => undefined;
const words =
  'The list keeps the place of the reader while older messages come in above, and it does not move the text.'.split(
    ' ',
  );
const text = (count: number): string =>
  Array.from({ length: count }, (_, index) => words[index % words.length]).join(' ');
const list = (count: number): number[] => Array.from({ length: count }, (_, index) => index);
const paragraphs = (count: number): ReactElement[] =>
  list(count).map((index) => <p key={index}>{text(16)}</p>);

/** What the browser alone costs, to compare. */
const plain: Record<string, Form> = {
  'plain button': { one: () => <button type="button">Save</button> },
  'plain text': { one: () => <div>{paragraphs(3)}</div> },
};
const all = { ...plain, ...forms };

const app = document.querySelector('#app');
if (!app) throw new Error('No place for the page');
const root = createRoot(app);

const bench: Bench = {
  names: Object.keys(all),
  draw: (name, count, changed) => {
    const form = name === null ? undefined : all[name];
    flushSync(() => root.render(form ? <div>{draw(form, count, changed)}</div> : null));
  },
};
Object.assign(window, { bench });

function Talk({
  count,
  rail,
  children,
}: {
  count: number;
  rail?: boolean;
  children?: ReactNode;
}): ReactElement {
  const own = list(count).filter((index) => index % 2 === 0);
  return (
    <div className="scene">
      <chat.Conversation
        label="Talk"
        rail={
          rail ? (
            <chat.MessageRail messages={own.map((index) => ({ id: `m${String(index)}`, text: text(6) }))} />
          ) : undefined
        }
        dock={<chat.Composer label="Message" onSend={nothing} />}
      >
        {list(count).map((index) => (
          <chat.Message
            key={index}
            id={`m${String(index)}`}
            from={index % 2 ? 'assistant' : 'user'}
            actions={<chat.MessageActions copy="A" />}
            actionsPlace="over"
          >
            {index % 2 ? paragraphs(1 + ((index * 7) % 5)) : text(8)}
          </chat.Message>
        ))}
        {children}
      </chat.Conversation>
    </div>
  );
}

const growing = (
  <div data-grow="">
    <p />
  </div>
);
const scenes: Record<string, () => ReactElement> = {
  scroll: () => <Talk count={160} rail />,
  grow: () => (
    <Talk count={60}>
      <chat.Message from="assistant">{growing}</chat.Message>
    </Talk>
  ),
  'grow plain': () => (
    <div className="plain">
      {list(60).map((index) => (
        <div key={index}>{index % 2 ? paragraphs(1 + ((index * 7) % 5)) : <p>{text(8)}</p>}</div>
      ))}
      {growing}
    </div>
  ),
  'no mark': () => <Talk count={20} />,
  'one spinner': () => (
    <Talk count={20}>
      <Spinner label="Loads" />
    </Talk>
  ),
  '20 spinners': () => (
    <Talk count={20}>
      <div>
        {list(20).map((index) => (
          <Spinner key={index} label="Loads" />
        ))}
      </div>
    </Talk>
  ),
  'waiting message': () => (
    <Talk count={20}>
      <chat.Message from="assistant" state="waiting" />
    </Talk>
  ),
};
const name = new URLSearchParams(location.search).get('scene') ?? '';
if (Object.hasOwn(scenes, name)) root.render(scenes[name]?.());
