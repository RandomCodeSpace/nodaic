import type { ReactElement } from 'react';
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
import './story.css';

const now = new Date(2026, 2, 12, 15);
const ago = (days: number): Date => new Date(2026, 2, 12 - days, 10);

export const commands = [
  { value: 'runs', label: 'Runs', detail: 'Show the last runs', text: '/runs' },
  { value: 'retry', label: 'Retry', detail: 'Start a run again', text: '/retry' },
  { value: 'release', label: 'Release', detail: 'Make a release', text: '/release' },
] as const;

export const people = [
  { value: 'ada', label: 'Ada Lovelace' },
  { value: 'grace', label: 'Grace Hopper' },
] as const;

function at(time: string): ReactElement {
  return <time dateTime={`2026-03-12T${time}`}>{time}</time>;
}

/** A complete page: earlier conversations, a conversation with each kind of message, and the composer. */
export function Story({ empty = false }: { empty?: boolean }): ReactElement {
  return (
    <div className="story">
      <div className="story-rail">
        <ConversationList
          now={now}
          current="build"
          onSelect={() => undefined}
          onAction={() => undefined}
          items={[
            { id: 'build', title: 'Release build failed', time: ago(0) },
            {
              id: 'slow',
              title: 'Slowest tests of the week',
              time: ago(0),
              state: { tone: 'info', label: 'Answer is ready' },
            },
            { id: 'notes', title: 'Release notes for 2.4', time: ago(1) },
            { id: 'cache', title: 'Why is the cache cold after a deploy', time: ago(3) },
            {
              id: 'flaky',
              title: 'Flaky tests in WebKit',
              time: ago(5),
              state: { tone: 'danger', label: 'Answer failed' },
            },
            { id: 'budget', title: 'Build minutes of February', time: ago(21) },
          ]}
          actions={[
            { value: 'rename', label: 'Rename' },
            { value: 'delete', label: 'Delete', danger: true },
          ]}
        />
      </div>
      <div className="story-main">
        {empty ? (
          <Conversation>
            <Welcome
              level={1}
              title="What do you want to know?"
              description="Ask about a run, a test or a release. The assistant reads the logs for you."
            >
              <Prompts
                title="Ideas"
                onSelect={() => undefined}
                options={[
                  { value: 'failed', label: 'Show the failed runs', detail: 'Of the last night' },
                  { value: 'slow', label: 'Find the slowest tests', detail: 'In the last 30 runs' },
                  { value: 'notes', label: 'Write the release notes', detail: 'From the merged changes' },
                  { value: 'flaky', label: 'List the flaky tests' },
                ]}
              />
            </Welcome>
          </Conversation>
        ) : (
          <Conversation>
            <Message from="user" author="You" time={at('09:14')}>
              Why did the release build fail last night?
            </Message>
            <Message
              from="assistant"
              author="Assistant"
              time={at('09:14')}
              actions={
                <MessageActions copy="The build failed." defaultValue="good" onAgain={() => undefined} />
              }
            >
              <Thoughts
                steps={[
                  { id: 'log', title: 'Read the log of run 1482', state: 'done', time: '1.2 s' },
                  {
                    id: 'compare',
                    title: 'Compare with run 1481',
                    state: 'done',
                    time: '0.8 s',
                    detail:
                      'The two runs have the same commit of the table package. Only the browser version is different.',
                    open: true,
                  },
                  { id: 'trace', title: 'Open the trace of WebKit', state: 'failed', time: '4.0 s' },
                  { id: 'answer', title: 'Write the answer', state: 'done', time: '2.1 s' },
                ]}
              />
              <p>
                The build failed in the step <code>test:browser</code>. Two tests of the table did not end in
                time on WebKit
                <SourceMark number={1} href="#story-1" label="Source 1: Run 1482" />. The same tests passed in
                the run before
                <SourceMark number={2} href="#story-2" label="Source 2: Run 1481" />, so the cause is not the
                last change of the code.
              </p>
              <p>
                I could not open the trace, because it is not in the run. Send it to me and I look for the
                slow call.
              </p>
              <Sources
                id="story"
                sources={[
                  { title: 'Run 1482', href: 'https://example.com/runs/1482', detail: 'failed' },
                  { title: 'Run 1481', href: 'https://example.com/runs/1481', detail: 'passed' },
                  { title: 'Release notes of WebKit', href: 'https://example.com/webkit' },
                ]}
              />
            </Message>
            <Message
              from="user"
              author="You"
              time={at('09:16')}
              attachments={
                <FileCard name="webkit-trace.zip" size={4_812_330} href="/files/webkit-trace.zip" />
              }
            >
              Here is the trace.
            </Message>
            <Message from="system">The assistant can read webkit-trace.zip from here.</Message>
            <Message
              from="assistant"
              author="Assistant"
              time={at('09:16')}
              state="failed"
              onRetry={() => undefined}
            >
              The trace has 2,140 calls.
            </Message>
            <Message from="user" author="You" time={at('09:17')}>
              Which call is the slowest?
            </Message>
            <Message from="assistant" author="Assistant" time={at('09:17')} state="growing">
              <p>
                The slowest call is the layout of the table after the sort. It takes 1.9 seconds, because each
                row
              </p>
            </Message>
          </Conversation>
        )}
        <div className="story-composer">
          <Suggestions
            triggers={[
              { char: '/', label: 'Commands', options: commands },
              { char: '@', label: 'People', options: people },
            ]}
          >
            <Composer
              placeholder="Ask about a run"
              running={!empty}
              onStop={() => undefined}
              onSend={() => undefined}
              onFiles={() => undefined}
              attachments={
                empty ? undefined : (
                  <FileCard name="run-1482.log" size={18_204} progress={0.6} onRemove={() => undefined} />
                )
              }
            />
          </Suggestions>
        </div>
      </div>
    </div>
  );
}
