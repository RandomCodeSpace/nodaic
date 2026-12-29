import {
  Composer,
  Conversation,
  Message,
  SourceMark,
  Sources,
  Thoughts,
  type MessageState,
} from '@nodaic/chat';
import { memo, useEffect, useId, useState, type ReactElement } from 'react';
import './overview.css';

interface Turn {
  id: number;
  from: 'user' | 'assistant';
  words: readonly string[];
  /** How many words are visible. */
  shown: number;
  state?: MessageState;
}

const answer =
  'The test of the session expects 60 minutes, but the configuration now says 30. Change the test or the setting.';

function turn(id: number, from: Turn['from'], text: string): Turn {
  const words = text.split(' ');
  return { id, from, words, shown: words.length };
}

function grow(now: Turn): Turn {
  const shown = now.shown + 1;
  if (shown < now.words.length) return { ...now, shown, state: 'growing' };
  const { state: _, ...done } = now;
  return { ...done, shown };
}

const One = memo(function One({ message }: { message: Turn }): ReactElement {
  const sources = useId();
  const assistant = message.from === 'assistant';
  const complete = assistant && message.state === undefined;
  return (
    <Message from={message.from} author={assistant ? 'Assistant' : 'You'} state={message.state}>
      {complete ? (
        <Thoughts
          steps={[
            { id: 'log', title: 'Read the log of the run', state: 'done', time: '0.4 s' },
            { id: 'file', title: 'Compare the test with the setting', state: 'done', time: '1.2 s' },
          ]}
        />
      ) : null}
      {message.shown > 0 ? (
        <p>
          {message.words.slice(0, message.shown).join(' ')}
          {complete ? <SourceMark number={1} href={`#${sources}-1`} /> : null}
        </p>
      ) : null}
      {complete ? (
        <Sources id={sources} sources={[{ title: 'Log of run 1481', detail: 'unit tests' }]} />
      ) : null}
    </Message>
  );
});

export default function Chat(): ReactElement {
  const [turns, setTurns] = useState<readonly Turn[]>([
    turn(1, 'user', 'Why did run 1481 fail?'),
    turn(2, 'assistant', answer),
  ]);
  const last = turns.at(-1);
  const running = last?.state === 'waiting' || last?.state === 'growing';

  useEffect(() => {
    if (!running || !last) return undefined;
    const timer = setTimeout(
      () => setTurns((now) => now.map((item) => (item === last ? grow(item) : item))),
      last.state === 'waiting' ? 900 : 80,
    );
    return () => clearTimeout(timer);
  }, [last, running]);

  return (
    <div className="example-chat">
      <Conversation label="Conversation about run 1481">
        {turns.map((message) => (
          <One key={message.id} message={message} />
        ))}
      </Conversation>
      <Composer
        placeholder="Ask about the run"
        running={running}
        onStop={() =>
          setTurns((now) => now.map((item) => (item === last ? { ...item, state: 'stopped' } : item)))
        }
        onSend={(text) =>
          setTurns((now) => [
            ...now,
            turn(now.length + 1, 'user', text),
            { ...turn(now.length + 2, 'assistant', answer), shown: 0, state: 'waiting' },
          ])
        }
      />
    </div>
  );
}
