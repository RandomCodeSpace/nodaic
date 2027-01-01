import { Button, Dot, Duration, FileIcon, Link, MenuItem } from '@nodaic/ui';
import type { ReactElement, RefAttributes } from 'react';
import * as chat from '../src/index.ts';

/** One example of each component. The server test fails if a component is not in this list. */
export const parts: Partial<Record<keyof typeof chat, ReactElement<RefAttributes<Element>>>> = {
  Conversation: (
    <chat.Conversation
      start={<Button>Older messages</Button>}
      end={<p>Two people read this.</p>}
      dock={<chat.Composer onSend={() => undefined} />}
      newMessages={2}
      toEndButton
    >
      <chat.Message
        from="user"
        author="You"
        state="sending"
        cut
        actions={<chat.MessageActions copy="a" />}
        actionsPlace="over"
      >
        Why did the build fail?
      </chat.Message>
      <chat.Message from="system">The build log is open.</chat.Message>
      <chat.Message from="other" author="Build service" time={<time>09:14</time>} lines={2}>
        <p>The build is ready.</p>
      </chat.Message>
    </chat.Conversation>
  ),
  ConversationPages: (
    <chat.ConversationPages
      read={() => ({ items: [{ id: 'page' }], older: true, newer: false })}
      dock={<chat.Composer onSend={() => undefined} />}
    >
      {(all) =>
        all.map(({ id }) => (
          <p key={id} id={id}>
            Why did the build fail?
          </p>
        ))
      }
    </chat.ConversationPages>
  ),
  MessageRail: (
    <chat.Conversation
      rail={
        <chat.MessageRail
          messages={['a', 'b', 'c', 'd'].map((id) => ({ id, text: `Question ${id} about the build` }))}
        />
      }
    >
      <chat.Message from="user" id="a">
        Question a about the build
      </chat.Message>
    </chat.Conversation>
  ),
  Message: (
    <chat.Message
      from="assistant"
      author="Assistant"
      avatar={<Dot />}
      time={<time dateTime="2026-03-02T09:14">09:14</time>}
      state="failed"
      onRetry={() => undefined}
      attachments={<chat.FileCard name="log.txt" size={2048} />}
      actions={<chat.MessageActions copy="A test" />}
    >
      A test timed out <chat.SourceMark number={1} href="#source-1" />.
    </chat.Message>
  ),
  MessageActions: (
    <chat.MessageActions copy="The text" defaultValue="good" onAgain={() => undefined}>
      <Button>More</Button>
    </chat.MessageActions>
  ),
  Composer: (
    <chat.Composer
      defaultValue="A long draft"
      maxLength={10}
      onSend={() => undefined}
      placeholder="Ask a question"
      onFiles={() => undefined}
      attachments={<chat.FileCard name="trace.zip" progress={0.4} onRemove={() => undefined} />}
      above={<p>A quoted text</p>}
      live={{
        state: 'Thinking',
        text: 'Check the contrast of the colors',
        since: Date.now() - 18_000,
        detailLabel: 'Steps of the turn',
        detail: <p>The steps</p>,
        defaultOpen: true,
        progress: {
          label: 'Todos',
          text: '1 of 3',
          states: [
            { value: 'done', label: 'done', tone: 'success' },
            { value: 'runs', label: 'running', tone: 'work' },
            { value: 'open', label: 'open', free: true },
          ],
          items: ['done', 'runs', 'open'],
          onOpen: () => undefined,
        },
        counts: '3 agents',
      }}
      marks={() => [{ from: 0, to: 6 }]}
      start={<Button>Tools</Button>}
      tools={[{ id: 'search', button: <Button>Search</Button>, item: <MenuItem>Search</MenuItem> }]}
      end={<Button>Voice</Button>}
      running
      onStop={() => undefined}
      sendWhileRunning
      sendOptions={[{ label: 'Send it later', onSend: () => undefined }]}
    />
  ),
  Suggestions: (
    <chat.Suggestions
      triggers={[{ char: '/', label: 'Commands', options: [{ value: 'deploy', label: 'Deploy' }] }]}
    >
      <chat.Composer running onStop={() => undefined} onSend={() => undefined} ghostText="Try it again." />
    </chat.Suggestions>
  ),
  Prompts: (
    <chat.Prompts
      title="Try one"
      onSelect={() => undefined}
      options={[
        { value: 'failed', label: 'Show the failed runs', detail: 'Of the last night' },
        { value: 'slow', label: 'Find the slowest test' },
      ]}
    />
  ),
  Welcome: (
    <chat.Welcome title="What do you want to know?" description="Ask about a run or a release.">
      <chat.Prompts
        aria-label="Ideas"
        onSelect={() => undefined}
        options={[{ value: 'a', label: 'Show the failed runs' }]}
      />
    </chat.Welcome>
  ),
  ConversationList: (
    <chat.ConversationList
      now={Date.UTC(2026, 2, 2, 12)}
      current="a"
      onSelect={() => undefined}
      onAction={() => undefined}
      items={[
        { id: 'a', title: 'Release build', time: Date.UTC(2026, 2, 2, 9) },
        {
          id: 'b',
          title: 'Slow tests',
          time: Date.UTC(2026, 1, 20),
          href: '/b',
          state: { tone: 'info', label: 'Answer is ready' },
        },
      ]}
      actions={[
        { value: 'rename', label: 'Rename' },
        { value: 'delete', label: 'Delete', danger: true },
      ]}
    />
  ),
  Thoughts: (
    <chat.Thoughts
      steps={[
        { id: 'a', title: 'Read the log', state: 'done', time: '1.2 s', detail: '412 lines', open: true },
        { id: 'b', title: 'Compare the runs', state: 'running' },
        { id: 'c', title: 'Run the test again', state: 'failed' },
        { id: 'd', title: 'Write the answer', state: 'waiting' },
      ]}
    />
  ),
  StepList: (
    <chat.StepList
      clocks
      joined
      scale={{ length: 10_000 }}
      head={{ text: '15 steps', from: '09:14', to: 'now', total: '10s' }}
    >
      <chat.EarlierSteps count={12} onShow={() => undefined} />
      <chat.Step
        clock="09:14"
        icon={<FileIcon />}
        title="Read"
        file="src/components/invoice-table.tsx"
        result="412 lines"
        time={<Duration value={1200} />}
        at={0}
        took={1200}
        detail={<p>The content of the file</p>}
        actions={<Button size="tiny">More</Button>}
      />
      <chat.Step title="Read 2 files" steps={<chat.Step title="Read" file="a.ts" />} defaultOpen />
      <chat.StepPause>2h without work</chat.StepPause>
      <chat.Step
        title="Changed"
        control={<Link href="#a">a.ts</Link>}
        result="+3"
        tone="success"
        detail="Text"
        defaultOpen
      />
      <chat.Step
        title="Run the tests"
        state="running"
        at={7000}
        time={<Duration value={3000} />}
        below="12 of 40"
      />
      <chat.Step title="Publish" state="failed" />
    </chat.StepList>
  ),
  Step: (
    <chat.Step
      subject="Ada"
      title="thought about the numbers"
      result="March"
      strongResult
      time="4s"
      detail="The sum is wrong."
      defaultOpen
    />
  ),
  EarlierSteps: (
    <chat.StepList>
      <chat.EarlierSteps count={1} onShow={() => undefined} />
    </chat.StepList>
  ),
  StepPause: (
    <chat.StepList>
      <chat.StepPause>2h without work</chat.StepPause>
    </chat.StepList>
  ),
  Notice: (
    <chat.Notice
      icon={<FileIcon />}
      tone="attention"
      time="09:20"
      detail="More text"
      defaultOpen
      actions={<Button size="tiny">Try again</Button>}
    >
      The connection was away for 2 minutes.
    </chat.Notice>
  ),
  TurnLine: (
    <chat.TurnLine
      time={<Duration value={1_680_000} short />}
      changes={{ files: 2, added: 52, removed: 3, onOpen: () => undefined }}
      detail="The steps"
      defaultOpen
      actions={<Button size="tiny">Undo</Button>}
    >
      3 checks passed
    </chat.TurnLine>
  ),
  SelectionBar: <chat.SelectionBar within={{ current: null }} actions={[]} />,
  Sources: (
    <chat.Sources
      id="source"
      sources={[
        { title: 'Run 1482', href: 'https://example.com/runs/1482', detail: 'example.com' },
        { title: 'A note without an address' },
      ]}
    />
  ),
  SourceMark: <chat.SourceMark number={2} href="https://example.com/runs/1482" />,
  FileCard: <chat.FileCard name="report.pdf" size={482_133} href="/files/report.pdf" error="Too large" />,
};
