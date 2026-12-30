// Parts of a conversation in a form that only a touch, a long list or a long name shows. See `after-touch.ts` of ui.
import * as ui from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';
import * as chat from '../src/index.ts';

const nothing = (): void => undefined;
const text =
  'The new pages are faster than before. Only the search is a little slower, because it reads all documents one time.';
const file = (name: string, more = {}): ReactElement => (
  <chat.FileCard key={name} name={name} size={2048} onRemove={nothing} {...more} />
);
const step = {
  icon: <ui.FileIcon />,
  title: 'Read',
  file: 'src/components/invoice-table.tsx',
  result: '412 lines',
  time: <ui.Duration value={1200} />,
  detail: <p>{text}</p>,
  actions: <ui.Button size="tiny">Open</ui.Button>,
};
const send = { onSend: nothing, placeholder: 'Ask a question' };

function Select(): ReactElement {
  const list = useRef<HTMLElement>(null);
  return (
    <div className="test-view">
      <chat.Conversation scrollRef={list}>
        <chat.Message from="assistant">
          <p id="select-it">{text}</p>
        </chat.Message>
      </chat.Conversation>
      <chat.SelectionBar
        within={list}
        copy
        actions={['Quote', 'Ask about it', 'Translate it', 'Save'].map((label) => ({
          label,
          onSelect: nothing,
        }))}
      />
    </div>
  );
}

export const scenes: Record<string, ReactElement> = {
  'a selected text': <Select />,
  'a turn that is closed': (
    <chat.TurnLine
      time={<ui.Duration value={1_680_000} short />}
      changes={{ files: 2, added: 52, removed: 3, onOpen: nothing, opens: 'dialog' }}
      detail={<p>{text}</p>}
      mainAction={
        <ui.IconButton size="small" label="Undo">
          <ui.ArrowLeftIcon />
        </ui.IconButton>
      }
      actions={<ui.Button size="tiny">Compare</ui.Button>}
    >
      3 checks passed
    </chat.TurnLine>
  ),
  'a turn that runs': (
    <chat.TurnLine
      state="running"
      doing="Runs the tests in three browsers"
      time={<ui.Duration value={16_000} />}
      detail={<p>{text}</p>}
    />
  ),
  steps: (
    <chat.StepList joined>
      <chat.Step {...step} />
      <chat.Step
        title="Read 2 files"
        steps={[<chat.Step key="a" {...step} />, <chat.Step key="b" {...step} />]}
      />
      <chat.Step {...step} state="failed" title="Publish" result="The server did not answer" />
      <chat.Step
        title="Ask for the right"
        state="waiting"
        control={<ui.Link href="#a">deploy.sh</ui.Link>}
        detail="Text"
      />
    </chat.StepList>
  ),
  'a list of steps with a clock': (
    <chat.StepList clocks>
      {['09:14', '09:15'].map((clock) => (
        <chat.Step key={clock} clock={clock} {...step} />
      ))}
    </chat.StepList>
  ),
  'a field with all of it': (
    <chat.Suggestions
      triggers={[
        {
          char: '/',
          label: 'Commands',
          options: Array.from({ length: 20 }, (_, at) => ({
            value: `c${String(at)}`,
            label: `command-${String(at)}`,
            detail: 'Does something with all files',
          })),
        },
      ]}
    >
      <chat.Composer
        {...send}
        defaultValue={text}
        onFiles={nothing}
        maxLength={40}
        attachments={[
          file('trace.zip', { progress: 0.4 }),
          file('report.pdf', { error: 'Too large' }),
          file('notes.md', { variant: 'line' }),
        ]}
        above={<ui.Text tone="neutral">{text}</ui.Text>}
        running
        onStop={nothing}
        sendWhileRunning
        sendOptions={[{ label: 'Send it later', onSend: nothing }]}
        start={
          <ui.IconButton label="Tools">
            <ui.MoreIcon />
          </ui.IconButton>
        }
        end={
          <ui.IconButton label="Voice">
            <ui.MoreIcon />
          </ui.IconButton>
        }
      />
    </chat.Suggestions>
  ),
  'a field with tools': (
    <chat.Composer
      {...send}
      onFiles={nothing}
      tools={['Search', 'Think', 'Draw', 'Plan'].map((name) => ({
        id: name,
        button: <ui.Button size="small">{name}</ui.Button>,
        item: <ui.MenuItem>{name}</ui.MenuItem>,
      }))}
    />
  ),
  'files in a message': (
    <chat.Message
      from="user"
      attachments={['a.md', 'the-plan-of-the-week.pdf'].map((name) =>
        file(name, {
          onRemove: undefined,
          variant: 'line',
          onOpen: nothing,
          action: { label: 'Copy', icon: <ui.CopyIcon />, onClick: nothing },
        }),
      )}
    >
      <p>Look</p>
    </chat.Message>
  ),
  'cards of files': (
    <ui.Stack>
      {[
        file('a.md', { onOpen: nothing }),
        file('the-plan-of-the-week.pdf', { error: 'Too large', onRetry: nothing }),
        file('c.zip', { variant: 'compact' }),
      ]}
    </ui.Stack>
  ),
  'a notice that is closed': (
    <chat.Notice
      tone="attention"
      time="09:20"
      detail={<p>{text}</p>}
      actions={<ui.Button size="tiny">Try again</ui.Button>}
    >
      The connection was away for 2 minutes.
    </chat.Notice>
  ),
  sources: (
    <chat.Sources
      id="s"
      sources={Array.from({ length: 5 }, (_, at) => ({
        title: `Run ${String(at)}`,
        href: `https://example.com/runs/${String(at)}`,
        detail: 'example.com',
      }))}
    />
  ),
  conversations: (
    <chat.ConversationList
      now={Date.UTC(2026, 2, 2, 12)}
      current="c1"
      onSelect={nothing}
      onAction={nothing}
      items={Array.from({ length: 6 }, (_, at) => ({
        id: `c${String(at)}`,
        title: `Release build ${String(at)}`,
        time: Date.UTC(2026, 2, 2, 9),
        state: { tone: 'info' as const, label: 'Answer is ready' },
      }))}
      actions={[
        { value: 'rename', label: 'Rename' },
        { value: 'delete', label: 'Delete', danger: true },
      ]}
    />
  ),
};

/** The bar of `SelectionBar` comes with a selected text. */
export async function selectText(): Promise<void> {
  const part = document.querySelector('#select-it');
  if (!part?.firstChild) return;
  for (const type of ['pointerdown', 'pointerup'])
    part.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch' }));
  getSelection()?.setBaseAndExtent(part.firstChild, 4, part.firstChild, 40);
  while (!document.querySelector('.nd-selection-bar')) await new Promise(requestAnimationFrame);
}

/** A finger holds these, and their menu opens. */
export const held: Record<string, ReactElement> = {
  'a message of the person': (
    <chat.Conversation label="Talk">
      <chat.Message
        from="user"
        actionsPlace="over"
        actions={
          <chat.MessageActions copy="a" value={null} onAgain={nothing}>
            <ui.IconButton label="Edit" size="small">
              <ui.EditIcon />
            </ui.IconButton>
            <ui.IconButton label="Go back to here" size="small" disabled reason="The answer still grows.">
              <ui.CloseIcon />
            </ui.IconButton>
          </chat.MessageActions>
        }
      >
        Yes
      </chat.Message>
    </chat.Conversation>
  ),
  'a message of the assistant': (
    <chat.Conversation label="Talk">
      <chat.Message
        from="assistant"
        actionsPlace="over"
        actions={
          <chat.MessageActions copy="a" value={null} onAgain={nothing}>
            <ui.IconButton label="Edit" size="small">
              <ui.EditIcon />
            </ui.IconButton>
            <ui.IconButton label="Go back to here" size="small" disabled reason="The answer still grows.">
              <ui.CloseIcon />
            </ui.IconButton>
          </chat.MessageActions>
        }
      >
        The build passed on both computers, and all of its tests are green.
      </chat.Message>
    </chat.Conversation>
  ),
};
