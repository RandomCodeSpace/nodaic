// A conversation as people have it: short and long questions, steps, answers, files, and what stands around them. The tests
// make pictures of it in the four palettes.
import {
  Button,
  DiffCount,
  Duration,
  EditIcon,
  EyeIcon,
  FileIcon,
  IconButton,
  MoreIcon,
  SearchIcon,
  SystemIcon,
} from '@nodaic/ui';
import type { ReactElement } from 'react';
import {
  Composer,
  Conversation,
  FileCard,
  Message,
  MessageActions,
  Notice,
  Prompts,
  Sources,
  Step,
  StepList,
  StepPause,
  TurnLine,
} from '../src/index.ts';

const nothing = (): void => undefined;
const facts = { files: 2, added: 52, removed: 3 };
const more = (
  <IconButton label="Actions for the step" size="tiny">
    <MoreIcon />
  </IconButton>
);

function Work(): ReactElement {
  return (
    <StepList clocks="long" label="Work">
      <Step
        clock="9:05 AM"
        icon={<EyeIcon />}
        title="Thought about the totals"
        time={<Duration value={12_000} />}
        detail="…"
      />
      <Step
        clock="9:05 AM"
        icon={<SearchIcon />}
        title="Searched for the total"
        result="3 matches"
        time="0.4s"
        detail="…"
        actions={more}
      />
      <Step
        clock="9:06 AM"
        icon={<FileIcon />}
        title="Read 3 files"
        time="2.1s"
        defaultOpen
        steps={
          <>
            <Step
              icon={<FileIcon />}
              title="Read"
              file="src/reports/invoice.ts"
              result="412 lines"
              time="0.6s"
            />
            <Step
              icon={<FileIcon />}
              title="Read"
              file="src/reports/total.ts"
              result="96 lines"
              time="0.4s"
            />
            <Step
              icon={<FileIcon />}
              title="Read"
              file="src/reports/very-long-folder/monthly-credit-note-report.test.tsx"
              result="1,204 lines"
              time="1.1s"
            />
          </>
        }
      />
      <StepPause>54m without work</StepPause>
      <Step
        clock="10:00 AM"
        icon={<SystemIcon />}
        title="Compared the invoices of January with the invoices of February and with the credit notes of March"
        state="failed"
        result="2 of 118 tests failed because the server was away"
        tone="danger"
        time="1m 12s"
        defaultOpen
        detail={<p>The two tests did not end in time. The server gave no answer for 60 seconds.</p>}
      />
      <Step
        clock="10:02 AM"
        icon={<EditIcon />}
        title="Changes the total"
        state="running"
        time={<Duration value={9000} />}
        detail="…"
      />
    </StepList>
  );
}

export function Talk(): ReactElement {
  return (
    <div className="story-main shot-page">
      <Conversation
        toEndButton
        dock={
          <Composer
            raised
            onSend={nothing}
            onFiles={nothing}
            placeholder="Ask for a change"
            textArea={{ autoFocus: true }}
          />
        }
      >
        <Message
          from="user"
          actions={<MessageActions copy="a" onAgain={nothing} />}
          actionsPlace="over"
          attachments={
            <>
              <FileCard name="invoices.csv" size={48_210} variant="line" href="/a" />
              <FileCard name="march.pdf" size={4_812_330} variant="line" href="/a" />
            </>
          }
        >
          The total of March is wrong.
        </Message>
        <Message from="assistant">
          <TurnLine time="28m" changes={facts} defaultOpen detail={<Work />} pressLabel="Show the details" />
          <p>
            The report counted the credit notes two times. I changed the sum in <code>total.ts</code> and
            added a test for it. The totals of all months are correct now, and the report of March has
            1,204.00 in place of 1,151.90.
          </p>
          <Sources
            sources={[
              { title: 'Run 1482', href: 'https://example.com/1482', detail: 'failed' },
              { title: 'Rules for credit notes', href: 'https://example.com/rules' },
            ]}
          />
        </Message>
        <Message from="user">
          Can you also write the months into the report, with the name of the person who is responsible for
          each of them, so that nobody must ask for it?
        </Message>
        <Message from="assistant">
          <TurnLine time="41s" detail="…" />
          <Notice>The connection was away for 2 minutes.</Notice>
          <Notice icon={<SystemIcon />} tone="attention" actions={<Button size="tiny">Try again</Button>}>
            One test did not run.
          </Notice>
          <p>Each month has its name now.</p>
        </Message>
        <Message from="other" author="Release service" time={<time>14:20</time>} lines={2}>
          <p>The version is ready.</p>
        </Message>
        <Message from="user">Thanks. Ship it.</Message>
        <Message from="assistant">
          <TurnLine state="running" doing="Runs the tests" time={<Duration value={72_000} />} detail="…" />
        </Message>
      </Conversation>
    </div>
  );
}

/** The parts in each of their states. */
export function Kinds(): ReactElement {
  return (
    <div className="shots">
      <div className="nd-message">
        <TurnLine state="running" doing="Reads total.ts" time="4s" detail="…" />
        <TurnLine time="4s" detail="…" />
        <TurnLine time="28m" changes={facts} detail="…" />
        <TurnLine time="28m" changes={facts} detail="…" actions={<Button size="tiny">Undo</Button>} />
        <TurnLine time="28m" changes={{ ...facts, onOpen: nothing }} detail="…" />
        <TurnLine state="waiting" time="2m" detail="…" />
        <TurnLine state="stopped" time="2m" changes={facts} />
        <TurnLine state="failed" time="41s" detail="…" />
        <StepList joined label="Joined">
          <Step subject="Ada" title="reads the invoices" result="12 files" time="4s" detail="…" />
          <Step subject="Ben" title="asks" file="total.ts" state="waiting" time="9s" detail="…" />
          <Step title="Which month is first?" result="March" strongResult time="12s" detail="…" />
          <Step
            title="Changed"
            file="src/total.ts"
            result={<DiffCount added={12} removed={3} />}
            state="running"
          />
        </StepList>
        <Notice>The connection was away for 2 minutes.</Notice>
        <Notice time="11:25" detail="…">
          The conversation was long, so the assistant made it shorter.
        </Notice>
        <Notice icon={<SystemIcon />} tone="danger" actions={<Button size="tiny">Try again</Button>}>
          The server did not answer.
        </Notice>
      </div>
      <Composer raised onSend={nothing} placeholder="Ask for a change" onFiles={nothing} />
      <Composer
        raised
        running
        onStop={nothing}
        onSend={nothing}
        defaultValue="Change the total of March, and run the tests again."
        attachments={
          <>
            <FileCard name="invoices.csv" size={48_210} onRemove={nothing} />
            <FileCard name="march.pdf" progress={0.4} onRemove={nothing} />
            <FileCard name="notes" onRemove={nothing} />
          </>
        }
      />
      <Composer onSend={nothing} placeholder="Ask a question" />
      <div className="nd-sources-list">
        <FileCard name="invoices.csv" size={48_210} href="/a" />
        <FileCard
          name="march-with-a-very-long-name.pdf"
          size={4_812_330}
          onOpen={nothing}
          onRemove={nothing}
        />
        <FileCard name="trace.zip" size={4_812_330} progress={0.6} />
        <FileCard name="photo.heic" error="The file is too large" onRemove={nothing} />
      </div>
      <Prompts
        title="Ideas"
        onSelect={nothing}
        options={[
          { value: 'a', label: 'Show the failed runs', detail: 'Of the last night' },
          { value: 'b', label: 'Find the slowest tests', detail: 'In the last 30 runs' },
          { value: 'c', label: 'List the flaky tests' },
        ]}
      />
    </div>
  );
}
